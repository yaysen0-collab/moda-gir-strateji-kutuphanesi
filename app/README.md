# Moda Gir · iOS app

A plain JS app built with Vite and packaged for iOS with Capacitor 8; the same build opens in a browser as the web showcase (an app card instead of the 04 Try tools, `src/web-funnel.js`). Content comes from `../content/strategies.json` (strategies) and `../content/articles.json` (originals) and is bundled into the build, so the app works offline. No account or login.

```text
npm install
npm run dev       # http://localhost:5173 · open it from a phone on the same network by IP address
npm run build     # the dist/ folder → Capacitor packages this folder
npm run content   # validates content/strategies.json and content/articles.json
npm run ios       # builds, updates the ios/ project and opens it in Xcode (Mac only)
npm run sync      # builds and updates the ios/ project (after content or code changes)
npm run icons     # makes the icon and splash screen from assets/icon-only.png and splash.png
```

## Native app

- **Id:** `com.modagir.app`. You can change it to your own domain before uploading to the store (`capacitor.config.json` + `npx cap sync`).
- **Orientation:** portrait only (`Info.plist`). The iOS version is for iPhone only. On iPad it opens as an iPhone app.
- **Plugins:** Preferences (user data), Local Notifications (focus end notice), Keep Awake (keeps the screen on), Haptics, App (returning to the app, shortcut callback addresses), Filesystem + Share (calendar file). Capacitor's own `SystemBars` handles the status bar and safe area.
- **To build for iOS:** you need a Mac with Xcode. Copy the project to the Mac, run `npm install` and `npm run ios`. Pick the Apple team under **Signing & Capabilities**. Release builds normally go through GitHub Actions (`.github/workflows/ios-build.yml`), which needs no Mac.
- The `ios/` folder is kept in git. The web files copied into it and the build output are not.

To try the phone layout in a browser, turn on device mode in the developer tools (e.g. 390×844).

## Android app

The same web code in `android/` (Capacitor, Java, Android 8+), in Turkish and English only for now (`LANGS` in `src/i18n.js`); on a phone in another language it opens in English. Wording that differs from the iPhone is in `src/locales/android.js`.

- **Own plugins** (`android/app/src/main/java/com/modagir/app/`): `FocusMode*` (Do Not Disturb during a session), `NativeCalendarPlugin`, `OrientationPlugin`, `WidgetPlugin` + `ModaGirWidget` (home screen widget).
- **Build:** JDK 21 and the Android SDK. `npm run android` builds, syncs and opens Android Studio; or `npx vite build && npx cap sync android`, then in `android/`: `./gradlew assembleDebug` (to try it) or `./gradlew bundleRelease -PbuildNumber=2` (the `.aab` for Google Play; the number must grow with every upload, the version name comes from `package.json`).
- **Signing:** the upload key never goes into git. Make it once, keep a copy in a safe place, and describe it in `android/keystore.properties` (git-ignored):

  ```text
  keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
  ```

  ```text
  storeFile=C:/path/outside/the/repo/upload.jks
  storePassword=…
  keyAlias=upload
  keyPassword=…
  ```

  Without that file `bundleRelease` still builds, unsigned.
- **Push notifications** need `android/app/google-services.json` (Firebase console → project `modagir-69ff6` → add an Android app `com.modagir.app`; git-ignored). Without it the app works and the switches for new strategies and issues stay hidden.
- **Google Play texts and form answers:** `store-assets/google-play-metinleri.md`.

## Structure

| File | Role |
|---|---|
| `src/main.js` | Hash-based routing and the three-tab bottom bar (**Home**, **Strategies**, **Originals**). Screens: `#/`, `#/stratejiler[?kategori=…]`, `#/strateji/<slug>`, `#/icerikler`, `#/icerik/<slug>`, `#/odak` (only from 04 Try), `#/odak/sessiz`, `#/kose/<slug>` (“Pick your corner”: four place photos before the timer, `src/places.js`), `#/tamam/<slug>` (the share card of the strategy just tried), `#/hatirlatici` (daily reminder + Siri / Lock Screen shortcut), `#/gunun-stratejisi` (leads to the Try step of the strategy of the day; the reminder notification and `modagir://basla` open here), `#/seri` (the 21-day series). The routes stay Turkish: notifications, shortcuts and widgets already on people's phones open them |
| `src/content.js` | Strategy and original data, categories, the 4 steps, search |
| `src/i18n.js`, `src/locales/` | Languages: Turkish, English, Spanish. Opens in the device's language and can be changed from About & Support. Code uses English text keys, `t("Start")`; the Turkish and Spanish texts are in `locales/tr.js` and `locales/es.js`, and `locales/en.js` holds only the few English overrides (context keys and plurals). Content: `content/en` and `content/es`. The site is not published until a new strategy is complete in all three languages (`prepare-hosting.py`) |
| `src/store.js` | User data on the device: reading progress, focus session and history, settings. Preferences in the app, localStorage in a browser |
| `src/timer.js` | The focus session. Stores the end time, so the length stays right even when the app goes to the background. Also the stopwatch sessions of the series |
| `src/device.js` | Device features. Capacitor plugins in the app, web APIs in a browser |
| `src/focus-shield.js` | **Tape Lock Mode** (a full-screen, text-free black focus shield: cassette + digital numbers, can turn sideways; opens with a 2.5 s press, while the reels rewind) and the gentle notice shown on return after leaving the app. It does not lock other apps (iOS does not allow it); since a WebView cannot tell the screen lock from switching apps, it never stops the focus timer, it only pauses the background sound |
| `src/orientation.js` | Turning the **Emergency** lock screen sideways (iPhone). The app is portrait; only this screen rotates while open (`ios/App/App/OrientationPlugin.swift`). Emergency: the red button on the home screen or the widget (`modagir://focus`) → a session that counts up without asking for a length (`timer.js` `startEmergency`, at most 8 hours) → the digital clock lock in `focus-shield.js` |
| `src/scenes.js` | The silent videos behind the fire and rain sounds (`assets/scenes/`): on the card while the sound plays, full screen in Tape Lock Mode |
| `src/segments.js` | Digital clock digits (7 segments): SVG on the lock screen, canvas on the share card. `segments.js` and `card-art.js` are also copied to the website's focus timer (`build-web-pages.py`) |
| `src/card-art.js`, `src/share-card.js` | The end-of-session card (1080×1920) and sharing it; drawn on the device, uploaded nowhere |
| `src/synth-sounds.js` | Two focus sounds with no file: library ambience and deep lo-fi / brown noise. Each start makes a short 24 kHz mono loop (~70 ms) that `ambient.js` plays as seamlessly as the recordings |
| `src/cassette.js` | The cassette player on the focus screen and the tape mode sound. The 1.5-second opening transition is in `index.html` |
| `src/cards.js`, `src/art.js` | Visual cards (strategy, original, topic) plus inline SVG icons and analogue patterns (reel, wave, ring, line, dot) |
| `src/views/` | `station` (Home · Welcome Station), `reminders` (Reminder & Shortcuts; opened from About & Support), `strategies` (Strategies tab), `strategy` (flowing reading + 04 Try), `articles` / `article` (originals), `focus` (timer), `corner` (picking a corner), `done` (strategy card), `series` (21-day series), `silence-setup` |
| `scripts/deck-images.mjs` | Makes the mobile WebP versions of the website's cassette images: `node scripts/deck-images.mjs` |
| `src/html.js` | The template helper that makes every value written to the screen safe against HTML |

## Do Not Disturb (silencing during a focus session)

`src/silence.js` decides by platform. The setup screen for the person: **Focus › Do Not Disturb** (`#/odak/sessiz`).

| | How it works | Native code |
|---|---|---|
| iOS | Apple does not let apps turn on a Focus mode. (1) The **“Moda Gir Odak”** shortcut the person sets up runs at the start of a session through `shortcuts://x-callback-url`. When the shortcut ends, `modagir://odak` brings them back to the app. (2) **Focus Filter** (iOS 16+): when the person turns on a Focus and opens the app within the next 15 minutes, a session starts by itself. | `ios/App/App/FocusModePlugin.swift`, `ModaGirFocusFilter.swift`, `MainViewController.swift` |
| Web | Not offered; an app card replaces the Do Not Disturb and focus screens. | — |

## Performance rules

To keep the WebView light, `src/styles/app.css` follows these rules: no `backdrop-filter`, no full-screen patterns or masks, no 3D transforms, small shadows. Animations use only `transform` and `opacity`. Images are WebP (~69 KB). The cassette clicks are synthesised with Web Audio (no noise source, so no hiss and no delay on tap).
