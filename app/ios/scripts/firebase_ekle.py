#!/usr/bin/env python3
"""CI only: adds App/GoogleService-Info.plist (written from the secret FIREBASE_IOS_PLIST_BASE64) to the App target.
It is not listed in the project itself, so the app still builds where the file doesn't exist.

  python3 firebase_ekle.py <project.pbxproj>
"""
import sys

path = sys.argv[1]
text = open(path, encoding="utf-8").read()
NAME = "GoogleService-Info.plist"
FILE, BUILD = "F1BA5E000000000000000001", "F1BA5E000000000000000002"

BUILD_END = "/* End PBXBuildFile section */"
FILE_END = "/* End PBXFileReference section */"
IN_GROUP = "\t\t\t\t504EC3131FED79650016851F /* Info.plist */,\n"
IN_RESOURCES = "\t\t\t\t5A1D0C0E2F7B4E6A9C3D8B10 /* PrivacyInfo.xcprivacy in Resources */,\n"

for old, new in [
    (BUILD_END, f"\t\t{BUILD} /* {NAME} in Resources */ = {{isa = PBXBuildFile; fileRef = {FILE} /* {NAME} */; }};\n{BUILD_END}"),
    (FILE_END, f'\t\t{FILE} /* {NAME} */ = {{isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = "{NAME}"; sourceTree = "<group>"; }};\n{FILE_END}'),
    (IN_GROUP, f"{IN_GROUP}\t\t\t\t{FILE} /* {NAME} */,\n"),
    (IN_RESOURCES, f"{IN_RESOURCES}\t\t\t\t{BUILD} /* {NAME} in Resources */,\n"),
]:
    if text.count(old) != 1:
        raise SystemExit(f"Not found exactly once in the project: {old.strip()}")
    text = text.replace(old, new)
open(path, "w", encoding="utf-8", newline="\n").write(text)
print("Firebase: GoogleService-Info.plist added to the App target.")
