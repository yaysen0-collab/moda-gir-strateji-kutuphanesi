# Home screen widget — setup

The code is ready: `ModaGirWidget/` (the widget), `App/WidgetBridgePlugin.swift` (the app → widget data bridge),
`src/widget.js` (calls the bridge when the session changes), `src/silence.js` (`modagir://focus`: the timer starts
right away; `modagir://random`: a different strategy every time). In the Xcode project the `ModaGirWidgetExtension` target is embedded in the main app.

The widget and the app share data through an **App Group**: `group.com.modagir.app`.
The App Group and the widget's App ID can only be created in the Apple Developer account. Until they exist,
the GitHub Actions build **leaves the widget out automatically** and the app builds as before
(`app/ios/scripts/ci_signing.py`). So the TestFlight build does not break without the steps below.

## Apple Developer (developer.apple.com › Certificates, Identifiers & Profiles)

1. **Create the App Group:** Identifiers › + › App Groups › description "Moda Gir", identifier `group.com.modagir.app`.
2. **The main app's App ID** (`com.modagir.app`) › Capabilities › tick **App Groups** ›
   Configure › `group.com.modagir.app` › Save.
3. **Create the widget App ID:** Identifiers › + › App IDs › App › description "Moda Gir Widget",
   Bundle ID (Explicit) `com.modagir.app.widget` › Capabilities › **App Groups** › `group.com.modagir.app`.
4. **Profiles** (Profiles › +, type: App Store Connect / Distribution, the existing Apple Distribution certificate):
   - **Regenerate** the main app's profile (the old one is no longer valid once the App Group is added): `com.modagir.app`.
   - A new profile for the widget: `com.modagir.app.widget`.
   Download both (.mobileprovision).

## GitHub (repo › Settings › Secrets and variables › Actions)

- `IOS_PROVISION_PROFILE_BASE64`: the base64 of the regenerated main app profile (replacing the old one).
- `IOS_WIDGET_PROVISION_PROFILE_BASE64` (new): the base64 of the widget profile.

Getting the base64 (Mac): `base64 -i Profile.mobileprovision | pbcopy` · (Windows PowerShell):
`[Convert]::ToBase64String([IO.File]::ReadAllBytes("Profile.mobileprovision")) | Set-Clipboard`

The next build logs "Widget: included"; the widget can then be added to the home screen in the TestFlight version
(long-press the home screen › + › Moda Gir). It shows on iOS 17 and later; the app itself keeps running on iOS 15.

## Version number

The widget's version must match the app's (the App Store requires it). When the app's `MARKETING_VERSION`
changes, set the widget target's to the same value (the `MARKETING_VERSION` next to the `com.modagir.app.widget`
lines in project.pbxproj). CI gives the build number to both.

## Developing on a Mac

Xcode signs automatically: pick the team under Signing & Capabilities for both the App and ModaGirWidgetExtension
targets; App Groups shows `group.com.modagir.app` in both.
