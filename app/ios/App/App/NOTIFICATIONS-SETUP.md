# New strategy notifications — setup

Code: `src/news.js` (turning on/off, opening the strategy on tap), `send-notification.mjs` (sending),
`.github/workflows/new-strategy-notification.yml` (runs by itself when a new strategy reaches main). No accounts and no contact list:
the phone subscribes to the `yeni-tr` / `yeni-en` / `yeni-es` topic (strategies) and, with its own switch,
`dergi-tr` / `dergi-en` / `dergi-es` (a new magazine issue, sent when it is added to `content/magazine.json`).

1. **Apple › Keys › +**: name "Moda Gir Bildirim", **Apple Push Notifications service (APNs)** › Configure:
   Sandbox & Production, Team Scoped › Register › download the `.p8` file (it downloads only once), note the Key ID.
2. **Apple › Identifiers › com.modagir.app**: tick **Push Notifications** › Save.
3. **Apple › Profiles**: renew the `com.modagir.app` profile with Edit › Save, download it; put its base64 in the
   `IOS_PROVISION_PROFILE_BASE64` secret on GitHub (replacing the old one).
4. **Firebase › modagir project › Add app › iOS**: Bundle ID `com.modagir.app` › the base64 of `GoogleService-Info.plist`
   becomes the `FIREBASE_IOS_PLIST_BASE64` secret on GitHub (never in the repo; the build adds it with `ios/scripts/add_firebase.py`).
5. **Firebase › Project settings › Cloud Messaging › APNs Authentication Key › Upload**: the `.p8` from step 1, Key ID, Team ID.
6. **Firebase › Project settings › Service accounts › Generate new private key**: the file's contents become the
   `FIREBASE_SERVICE_ACCOUNT` secret on GitHub. Never put this file in the repo or share it with anyone.

Until these are done the build does not break; notifications just cannot be turned on ("couldn't turn on right now").
App Store Connect › App Privacy: Identifiers › Device ID, "App Functionality", not linked to identity, no tracking.
