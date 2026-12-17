# Moda Gir · Release Preparation Report (v1.0, 20 November 2026)

An end-to-end audit before the first launch to 405 people and the App Store / web release.

---

## 1. Technical audit: findings and fixes

**How it was tested:** every route (home, Strategies + each category, 27 strategy pages, the Try deep link, Originals + 5 originals, Do Not Disturb setup, the movement tape, focus, About, Feedback, a non-existent address; 46 in total) was opened automatically in a real browser engine (Chromium/Edge, DevTools protocol) at 360px and 430px wide. On every page JS errors, console errors/warnings, failed network requests, HTTP 4xx/5xx and elements running past the screen edge were collected. `npm run content` validated both JSON files against the schema.

**Result:** at both widths, no JS errors, broken links, missing image/sound files, failed requests or horizontal overflow. The sound files (`audio/rain|fire.bin`) are in the build and load by relative path.

| Finding | Impact | Fix |
|---|---|---|
| Opening the movement tape directly called `navigator.vibrate` without a tap | Console warning | Removed the haptic when the scene opens (the tap that opens it already gives one) |
| `localStorage.getItem` was unguarded | With storage/cookies blocked in Safari the app would not open | `loadState` try/catch; without storage it starts clean in memory |
| `display` rules such as `.button`, `.fb-done` overrode `[hidden]` | Elements meant to be hidden could show | A global `[hidden] { display: none !important }` |
| Full-screen layers (focus point, Do Not Disturb guide) let the background scroll | iOS rubber band / the page behind scrolling | `touch-action: none; overscroll-behavior: contain` |
| `Info.plist`: `UIRequiredDeviceCapabilities = armv7` | Wrong for a 64-bit app targeting iOS 15 | `arm64` |
| `Info.plist`: no `ITSAppUsesNonExemptEncryption` | The export compliance question on every upload | Added `false` (the app uses only HTTPS/OS encryption) |
| No app-level privacy manifest (`PrivacyInfo.xcprivacy`) | Since 2024, an ITMS warning/rejection for apps using "required reason APIs" | File created (UserDefaults CA92.1, FileTimestamp C617.1, no data collection/tracking). **It must be added to the target in Xcode (below)** |
| `package.json` version 0.1.0, Xcode 1.0 | Inconsistent version | 1.0.0 |

**Handled earlier in this release (checked again):** the iOS `datetime-local` overflow (calendar card), safe areas (`--safe-*`, SystemBars `insetsHandling: css`), modal focus management (`inert`, ESC), reduced motion support, 16px+ form fields (so iOS does not zoom).

**Known limits (outside the code):**
- There is no public API on iPhone to turn on Do Not Disturb; the solution is the Shortcuts integration + a guide for turning it on by hand. This is not a problem in App Store review; private `App-prefs:` links were deliberately not used (a rejection reason).
- Adding to the calendar on iOS works through the `.ics` share sheet (the native EventKit screen was not added without building and testing it on a Mac).
- Scrolling/animation smoothness on a real iPhone could not be measured here; check it in TestFlight.

---

## 2. Market and competitor comparison

| | Moda Gir | Forest | Opal | Endel | Headspace |
|---|---|---|---|---|---|
| Main promise | Breaking the moment of starting: why + how + try it in one tap | A game of not touching the phone (grow a tree) | App/site blocking, screen time | AI-personalised soundscapes | Meditation, sleep, focus music |
| Scientific content | 27 sourced strategies, a 4-step flow | None | Little | Sound science claims | Guided sessions |
| Action | Focus timer, Do Not Disturb, calendar, movement, worksheet | Timer | Blocking | Sound | Sound/sessions |
| Account / data | None, everything on the device | Account | Account | Account | Account |
| Language / market | Native Turkish | Multilingual | Mostly English | Multilingual | Multilingual |
| Model | Free (v1) | One-time / Pro | Subscription | Subscription | Subscription |

**Strongest points of difference**
1. **"Why + how + now" in one flow.** Competitors give either a tool (timer, blocker, sound) or content (meditation); Moda Gir explains each strategy with its scientific reasoning and has you apply it on the same screen (Discover → Understand → Adapt → Try).
2. **Turkish, local and sourced content.** In Turkey there is hardly any original Turkish library in the focus category that cites its sources.
3. **Original interviews (Originals).** The focus habits of real people; a local, sincere answer to Headspace's celebrity narrators, and shareable content.
4. **Privacy.** No account, ads or tracking. (Since 1.4 the App Store label is no longer "Data Not Collected": the notification token is declared.)
5. **A memorable identity.** The 3D cassette metaphor (insert / eject the tape), the fire and rain sounds; a ritual that gives brand ownership, like Forest's tree.

**Weak spots / risks:** no blocking (Opal's strength), no social features/gamification (Forest's retention engine), Do Not Disturb on iPhone is not one tap (it needs a shortcut set up).

### Metrics to watch for the first 405 users

Since the app collects no data, these must be measured in **anonymous and opt-in** ways: TestFlight / App Store Connect "App Analytics" (only those who agree to share), the feedback form and a short survey. If an analytics SDK is ever added, the privacy text and the App Store label must be updated.

| Metric | Why it matters | Target (first month) |
|---|---|---|
| **"Try" rate in the first session** (downloads that start at least one Try action on day one) | Whether the product's promise (starting) is met right away | 50%+ |
| **D1 / D7 / D30 retention** (App Analytics) | Is a habit forming | D1 35%, D7 15%, D30 8%+ |
| **Completed focus sessions per active user per week** | The core moment of value | 3+ |
| **The 5 most tried strategies** (survey/feedback) | Content investment and choosing the Pro packs | — |
| **Feedback volume and type** (bug / suggestion / opinion) | Bug priority and roadmap | 1 in every 10 users |
| **App Store rating and number of reviews** | Organic growth | 4.6+ |

### What could be sold as Pro (paid) in V2

- **Focus Packs:** curated strategy programmes by context such as exam season, thesis/writing, coding, home office (e.g. a 7-day "Start Camp").
- **An extended sound library** and cassette collection (new ambient sounds, cassette designs): the most natural way to turn the identity into revenue.
- **Progress and insights:** a weekly focus summary, streaks, "the hour you work best" (still computed on the device, so the privacy promise holds).
- **The Originals archive + audio interviews** (podcast style); early access to new interviews.
- **Advanced Try tools:** custom lengths, back-to-back blocks (90/20 plans), a ready-made iOS shortcut setup, a home screen widget / Live Activity timer.
- The free tier should keep the current 27 strategies, the basic timer and two sounds; the value must be proven first.

---

## 3. Added to the app (this release)

- Top left of the home screen: the **"Odaklanma & Başlama İstasyonu"** tagline under "MODA GİR" (one line at 360–430px, never colliding with the icon on the right).
- An info icon top right → **About & Support** (`#/hakkinda`): the feedback entry, the support email, the full **Privacy Policy**, the version.
- **Send Feedback & Requests** (`#/geri-bildirim`): type (Report a Bug / Suggest a Strategy · Content / Opinion & Complaint), a required message, an optional email. Sending: the mail app opens with the message ready (`mailto:`), the message is also copied to the clipboard, and a thank-you screen shows at once. If a Formspree/webhook address is put in `FEEDBACK_ENDPOINT` in `src/app-info.js`, the message is sent directly and the screen says "Feedback received" (then update the privacy text and the App Store privacy label).
- Home screen footer: links to "the full privacy policy", "Send Feedback & Requests" and "About & Support".
- `public/gizlilik.html`: the public privacy policy page to give App Store Connect (published with the web app at `/gizlilik.html`). The text is the same as in `src/app-info.js`; when you change one, update the other.
- Support address: `src/app-info.js` → `SUPPORT_EMAIL`.

---

## 4. Checklist before sending to Apple (your part)

### Xcode
- [ ] `npm run build && npx cap sync ios`, then `npx cap open ios`.
- [ ] **Add `App/App/PrivacyInfo.xcprivacy` to the target:** right-click the `App` folder in the project navigator → *Add Files to "App"…* → pick the file, *Copy items* off, *Targets: App* ticked. Check that it appears under Build Phases › Copy Bundle Resources.
- [ ] Signing & Capabilities: pick the Team, Bundle ID `com.modagir.app`, *Automatically manage signing*.
- [ ] Version: Version `1.0`, Build `1` (raise the Build on every new upload).
- [ ] Deployment target iOS 15.0; device family iPhone only (iPad not selected — no iPad screenshots needed in the store).
- [ ] Check the app icon (1024×1024, no alpha — checked ✓) and that the LaunchScreen looks right on a real device.
- [ ] Try the shortcut flow (Shortcuts app → the `modagir://` return) and the Focus Filter on an iPhone.
- [ ] Product › Archive → Distribute App → App Store Connect → Upload. Check that no warning appears (especially about the privacy manifest).

### App Store Connect
- [ ] New app: name "Moda Gir", primary language Turkish, category **Productivity** (secondary: Education or Health & Fitness).
- [ ] **Privacy Policy URL:** `https://modagir.app/gizlilik` (includes the KVKK disclosure; live, checked that it opens).
- [ ] **Support URL** (required): `https://modagir.app/iletisim`; email: `iletisim@modagir.app`.
- [ ] **Terms of use:** Apple's standard EULA is enough; in addition `https://modagir.app/kullanim-kosullari` (in the app: About › Legal).
- [ ] **App Privacy (privacy label), since 1.4:** Identifiers › **Device ID** (the notification token, Firebase Cloud Messaging); purpose App Functionality, not linked to identity, no tracking › **Publish**. It must match `PrivacyInfo.xcprivacy`. (Up to 1.3 it was "Data Not Collected".)
- [ ] **App Privacy, other data:** feedback goes from the person's own mail app, so it does not count as collected data. If you turn on `FEEDBACK_ENDPOINT`, you must add "User Content › Customer Support" and "Email Address".
- [ ] Age rating questionnaire (expected: 4+).
- [ ] Export compliance: with `ITSAppUsesNonExemptEncryption = NO` in Info.plist the question should not appear.
- [ ] Screenshots: 6.9" (1320×2868) and 6.5" (1284×2778) iPhone; suggested order: home screen (cassette), a strategy (title + Discover), Try (focus timer), the movement tape, Originals, the lake focus point.
- [ ] Description, subtitle (e.g. "Odaklanma & Başlama İstasyonu"), keywords (odak, odaklanma, verimlilik, pomodoro, erteleme, çalışma, ders, rahatsız etme).
- [ ] **Review Notes:** no account/login. Do Not Disturb: iOS offers no API for it, so the person sets up an optional Shortcut or turns it on from Control Center; the app only guides. The notification permission is for saying when a focus session ends, the daily reminder and (if the person turns them on) new strategy notifications.
- [ ] TestFlight: internal testing first, then the 405-person external test group (external testing goes through a short Beta review on the first build). Put the feedback email in TestFlight's "Test Information".

### Status against the review guidelines
- 2.1 App completeness: no crashes/broken links found ✓ · no placeholder content ✓ (`npm run content` gives no sample content warning)
- 4.2 Minimum functionality: not a copy of the website; native features such as local notifications, Do Not Disturb through Shortcut/Focus Filter (iOS), haptics, keeping the screen on ✓
- 5.1.1 Privacy: a privacy policy reachable inside the app ✓, no account (so no account deletion requirement) ✓, support contact ✓
- 5.1.2 Data use: no tracking, no ads ✓
- External links (Google Calendar, `mailto:`): Capacitor hands external addresses to the system app (Safari / Mail); this could not be tried on an iPhone here → **try the Google Calendar link and the feedback form once in TestFlight.**
