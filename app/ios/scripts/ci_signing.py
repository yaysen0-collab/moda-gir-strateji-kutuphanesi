#!/usr/bin/env python3
"""CI only (.github/workflows/ios-build.yml): prepares App.xcodeproj for manual distribution signing.

  python3 ci_signing.py <project.pbxproj> <team id> <app profile name> [<widget profile name>] [<watch profile name>]

* With a widget profile: the App target signs with the app's profile, the ModaGirWidgetExtension
  target with the widget's (both carry the App Group group.com.modagir.app).
* Without one (the secret IOS_WIDGET_PROVISION_PROFILE_BASE64 isn't set yet): the widget is taken
  out of the project for this build (every widget object id starts with E1D6E7) together with the
  app's App Group entitlement, so the app builds and signs exactly as before.

* The Apple Watch app (ModaGirWatch, ids start with C7A1C4) works the same way: without its profile
  (IOS_WATCH_PROVISION_PROFILE_BASE64) it is taken out of this build.

On a developer's Mac nothing changes: Xcode signs both targets automatically.
Only build configurations that carry a PRODUCT_BUNDLE_IDENTIFIER are touched, never the Swift
package targets (which can't take a profile).
"""
import re
import sys

WIDGET_PREFIX = "E1D6E7"
WATCH_PREFIX = "C7A1C4"
APP_ID = "com.modagir.app"
WIDGET_ID = "com.modagir.app.widget"
WATCH_ID = "com.modagir.app.watchkitapp"


def strip_target(text, prefix):
    """Takes out every object whose id starts with `prefix`, and every mention of one."""
    lines = text.split("\n")
    out = []
    skip_until = None
    obj_start = re.compile(r"^(\s*)" + prefix + r"[0-9A-F]{18}(?: /\*.*?\*/)? = \{$")
    for line in lines:
        if skip_until is not None:
            if line == skip_until:
                skip_until = None
            continue
        m = obj_start.match(line)
        if m:  # a multi-line object of the target: drop through its closing "};" at the same indent
            skip_until = m.group(1) + "};"
            continue
        if prefix in line:  # one-line objects and list entries that name one
            continue
        out.append(line)
    text = "\n".join(out)
    # Sections left empty (container proxy, copy files, target dependency).
    return re.sub(r"/\* Begin (\w+) section \*/\n/\* End \1 section \*/\n\n?", "", text)


def manual_signing(text, team, profiles):
    block = re.compile(r"(\t\t[0-9A-F]{24} /\* \w+ \*/ = \{\n\t\t\tisa = XCBuildConfiguration;\n.*?\n\t\t\};)", re.S)

    def sign(match):
        body = match.group(1)
        bundle = re.search(r"PRODUCT_BUNDLE_IDENTIFIER = ([\w.]+);", body)
        if not bundle or "CODE_SIGN_STYLE = Automatic;" not in body:
            return body
        profile = profiles.get(bundle.group(1))
        if profile is None:
            raise SystemExit(f"No provisioning profile for {bundle.group(1)}")
        return body.replace(
            "CODE_SIGN_STYLE = Automatic;",
            "CODE_SIGN_STYLE = Manual;\n"
            f"\t\t\t\tDEVELOPMENT_TEAM = {team};\n"
            '\t\t\t\tCODE_SIGN_IDENTITY = "Apple Distribution";\n'
            f'\t\t\t\tPROVISIONING_PROFILE_SPECIFIER = "{profile}";',
        )

    return block.sub(sign, text)


def main():
    path, team, app_profile = sys.argv[1:4]
    widget_profile = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4] else None
    watch_profile = sys.argv[5] if len(sys.argv) > 5 and sys.argv[5] else None
    text = open(path, encoding="utf-8").read().replace("\r\n", "\n")
    profiles = {APP_ID: app_profile}
    if widget_profile:
        profiles[WIDGET_ID] = widget_profile
        print("Widget: included (ModaGirWidgetExtension signs with its own profile).")
    else:
        text = strip_target(text, WIDGET_PREFIX).replace("\t\t\t\tCODE_SIGN_ENTITLEMENTS = App/App.entitlements;\n", "")
        print("Widget: left out of this build (IOS_WIDGET_PROVISION_PROFILE_BASE64 is not set).")
    if watch_profile:
        profiles[WATCH_ID] = watch_profile
        print("Apple Watch: included (ModaGirWatch signs with its own profile).")
    else:
        text = strip_target(text, WATCH_PREFIX)
        print("Apple Watch: left out of this build (IOS_WATCH_PROVISION_PROFILE_BASE64 is not set).")
    text = manual_signing(text, team, profiles)
    open(path, "w", encoding="utf-8", newline="\n").write(text)
    print("Manual signing:", text.count("CODE_SIGN_STYLE = Manual;"), "build configurations")


if __name__ == "__main__":
    main()
