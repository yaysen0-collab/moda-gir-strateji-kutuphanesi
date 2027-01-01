# App content · `strategies.json` (schema 1)

This folder is the single data source for the app and the website. The files are edited directly in the repo.

```text
python check-content.py --check  # validates strategies.json + articles.json without changing them
python -B build-web-pages.py     # regenerates the web pages from these files
```

To remove a strategy, delete its record from this file; `slug` values must be unique.

**Never change the `id` or `slug` of a published strategy or original.** A person's progress is tied to the `id`,
worksheet notes to the `slug`, and the app updates its content remotely: if a slug changes, the web address
breaks and the person's notes disappear. Titles, texts and the other fields can be edited freely.

## Strategy

| Field | Type | Note |
|---|---|---|
| `id` | text | Permanent id. A person's progress and notes are tied to it. |
| `slug` | text | `lowercase-with-hyphens`, the same as the web page's address |
| `title`, `summary` | text | |
| `category` | text | `odaklanma`, `karar-verme`, `ogrenme`, `zaman-yonetimi`, `disiplin`, `yaraticilik` |
| `theme` | text, optional | The motif on the cover: `dikkat`, `baslama`, `hazirlik`, `zihin`, `planlama`. Derived from the category when missing. |
| `accentColor` | text, optional | The cover's signature colour, `#RRGGBB`. Derived from the theme when missing. |
| `minutes` | integer | Estimated reading time |
| `person` | text | Can be empty |
| `source` | `{note, url}` or `null` | `url` is `https://` only, or `null`. The research's DOI (`https://doi.org/…`), PubMed or Google Scholar link. In the app and on the web the link reads “Araştırmayı İncele ↗” (DOI, Scholar, journal) or “Kaynağı İncele ↗” (biography, essay, interview), depending on the address. |
| `intents` | list of text | Search phrases |
| `cover` | `{src, alt}` or `null` | `src` → `kapaklar/…` |
| `photo` | `{src, alt}`, optional | The app's cover photo, `src` → `stratejiler/<name>.webp` under `app/assets/`. A photo the installed app does not ship is loaded from the site (`https://modagir.app/assets/images/stratejiler/`). |
| `sample` | true/false | Marks sample content |
| `steps` | object | `discover` (01 Keşfet), `understand` (02 Anla), `adapt` (03 Kendine Uyarla), `try` (04 Dene). Each is `{title, body}`. Every line in `body` is a paragraph. |

`steps.try.actions` holds at most 3 actions. The app shows them as buttons in the Try step.

## Try actions

```json
{"type": "focus", "label": "25 dakikalık odak başlat", "minutes": 25, "silence": true, "keepAwake": true}
```
Focus timer. `silence`: suggests the Focus shortcut on iOS. `keepAwake`: keeps the screen on during the session. Length 1–180 min.

```json
{"type": "calendar", "label": "Takvime ekle", "title": "Zaman kaydını gözden geçir", "minutes": 15, "dayOffset": 1, "time": "18:00"}
```
Calendar reminder. Suggests an event starting `dayOffset` days later at `time`. The person can change the date.

```json
{"type": "reflect", "label": "Çalışma kartını doldur", "prompts": ["Vermek istediğim karar ne?"]}
```
Shown on the Try card as "Kendine sor" questions (1–5 questions). Each question has an optional note field; the notes are stored on the device by the strategy's `slug` and deleted with "Temizle · yeni oturum".

```json
{"type": "silence", "label": "Rahatsız Etme Modunu Aç ve Telefonu Bırak"}
```
Do Not Disturb without a timer. Starts no timer; on iOS it runs the "Moda Gir Odak" shortcut, then shows a "Do Not Disturb is on" notice. It turns itself off after 3 hours so it is never forgotten.

```json
{"type": "ambient", "label": "Yağmur Sesini Başlat", "sound": "rain"}
```
Open-ended background sound player (play/stop, volume, a choice of four sounds, Tape Lock Mode). `sound` is the strategy's default sound: `rain`, `fire` (crackling fire), `library` (library ambience: a distant quiet room, the odd page turn) or `lofi` (deep lo-fi: a wordless, low beat over brown noise). The person can switch to the other three with the chips in the player. `rain` / `fire`: the recording in `app/public/audio/` (`rain.bin`, `fire.bin`) plays in a seamless loop. The recordings are public domain (Wikimedia Commons; sources at the top of `app/src/ambient.js`). Without the file a deep hum below 180 Hz plays. `library` / `lofi` use no file: `app/src/synth-sounds.js` makes a short seamless loop on the device. No internet needed; it stops when the strategy is left. If the person leaves the app while the sound is on, it pauses; on return a “Tape paused” card asks whether to continue.

```json
{"type": "gaze", "label": "Tam Ekran Odak Noktasını Aç"}
```
Full-screen visual focus mode. A calm lake at dawn fills the screen (inline SVG, downloads nothing, still). A small fixed focus point sits right in the middle of the horizon. No text and no timer. The screen does not dim while it is open; "× Çık" or ESC closes it.

```json
{"type": "move", "label": "3 Dakikalık Hareket Ritmini Başlat", "exercise": "squat", "seconds": 180}
```
Movement tape. Shown as a single button in the Try area. Tapping it opens a full-screen cassette scene (`#/hareket/<slug>`). In the scene an inline SVG human silhouette does squats on a loop of about 3 seconds, with a pulse ring around it. Below it is a countdown of `seconds` (30–600 s) and a tape bar; the countdown starts when the scene opens. Pause / Resume, and "Kasedi çıkar" returns to the strategy. A haptic fires when time is up. The screen does not dim while it is open. Downloads no image; uses only CSS `transform` / `opacity` animation. With "Reduce Motion" on, the figure stays still. `exercise`: only `squat` for now.

Unknown or misspelled fields fail validation. To add a new field, first update the schema in `check-content.py` and raise `schemaVersion`.

# Originals · `articles.json` (schema 1)

The app's **Originals** tab is fed by this file. It is edited by hand. `python check-content.py --check` validates both files.

| Field | Type | Note |
|---|---|---|
| `id`, `slug` | text | `slug`: `lowercase-with-hyphens` |
| `kind` | text | `hikaye` or `makale`. Sets the card's icon and colour. |
| `title`, `summary` | text | Cards show only the title and the person. The summary opens the reading screen. |
| `person` | text | Can be empty |
| `role` | text, optional | The person's short title (at most 60 characters). Shown under the name on the card cover. |
| `minutes` | integer | Reading time |
| `accentColor` | text, optional | Signature colour of the card and the reading screen title, `#RRGGBB`. The kind's colour is used when missing. |
| `sections` | `[{heading, body}]` | 1–12 sections. Every line in `body` is a paragraph. |
| `source` | `{note, url}` or `null` | |
| `relatedStrategy` | a strategy `slug` or `null` | The "04 Dene" button under the reading screen leads to this strategy |
| `try` | `{title, body, actions}`, optional | A lime "Try" area at the end of the reading screen. `actions` is a single action: `focus` (`label`, `minutes`, `silence`, `keepAwake` as in strategies) or `tactile-beat` (below). When present, the button at the bottom starts the session directly and replaces the `relatedStrategy` link. |
| `cover` | `{src, alt}`, optional | `src` → `kapaklar/<name>.webp`, a local image under `app/assets/kapaklar/` |
| `hidden` | true/false, optional | Temporarily unpublished: not shown on the site or in the app |
| `sample` | true/false | |

### Rhythm exercise (only in the `try` field of originals)

```json
{"type": "tactile-beat", "label": "Ritim Egzersizini Başlat"}
```
Auditory-tactile rhythm exercise. A full-screen scene opens (`#/ritim/<slug>`): "tick tock" plays for 45 seconds and the person taps the big circle in the middle the moment they hear a sound. The first 15 seconds have one beat per second, the next 30 seconds intervals that vary between 0.55 and 1.65 s (`app/src/tactile-beat.js`). The sound is made on the device; nothing is downloaded. A tap within 450 ms after a sound always counts as a match and enters the reaction time; the early allowance is 250 ms in the steady part and 120 ms in the irregular part. Under the circle each tap's result is written (caught, early, late); on the timeline each sound is marked separately. Earlier or empty taps are counted separately. At the end the match rate, caught and missed beats and the average reaction time are shown; the result is saved nowhere. "×", ESC and back close it; leaving the screen or the app stops the sound and the timers completely. Length and intervals are fixed and take no settings. App versions older than 1.3 do not know this type and do not show the content.

**`added`** (both files, required): the day the piece was added, `"2027-01-15"`. The app's Strategies and Originals
lists show the newest first by it; the order in the file does not matter there.

**Order:** the home screen shows the first 6 records of both files as "featured". Move the content you want to feature to the top of the file.

## English (`en/`)

`en/strategies.json` and `en/articles.json` are the app's English texts. Records match by `id` and
hold only the text fields (`title`, `summary`, `source.note`, `intents`, `steps.*.title/body`,
the actions' `label` / `title` / `prompts`; for originals `role`, `sections`, `try`). Colour, duration, category,
action type and settings always come from the Turkish file; lists (actions, questions, sections) match by order.
When you change a Turkish text or add a new strategy, add the English and the Spanish
(`content/es/`, same format) too: if either is missing, publishing the site stops (`prepare-hosting.py`). Interface texts
are in `app/src/locales/` (`tr.js`, `es.js`, and `en.js` for the few English overrides; the English text is the key itself). To try a language add `?lang=en`, `?lang=es` or `?lang=tr` to the address; in the app it is changed under About › Language.

## Sending content to the app without an App Store update

`firebase deploy --only hosting` also publishes the content in this folder to the addresses the app reads
(`prepare-hosting.py` → `hosting/content/`):

```text
https://modagir.app/content/tr/strategies.json   ← content/strategies.json
https://modagir.app/content/tr/articles.json     ← content/articles.json
https://modagir.app/content/en/strategies.json   ← content/en/strategies.json
https://modagir.app/content/en/articles.json     ← content/en/articles.json
https://modagir.app/content/es/strategies.json   ← content/es/strategies.json (app only)
https://modagir.app/content/es/articles.json     ← content/es/articles.json (app only)
https://modagir.app/content/magazine.json        ← content/magazine.json (site and app)
```

On launch the app (`app/src/content.js`, `app/src/remote-content.js`) first shows the bundled or last downloaded
content, then checks these addresses in the background (at most every 30 minutes) and stores new content
on the device. On a network error, a timeout or a broken file it quietly keeps what it has.
A strategy with an action type the app does not know (e.g. a new `type` missing in older versions) is not
shown in that version; the others are unaffected. A schema change (`schemaVersion`) breaks older versions: adding
a field is fine, changing the meaning of an existing one is not. Content with `"hidden": true` is not published.
During `npm run dev` remote content is off (you see your local edits); add `?remote=1` to the address to try it.

# Magazine · `magazine.json` (schema 1)

One file for the site and the app: the site's magazine section and `dergi.html` / `en/magazine.html`
are built from the first issue (`build-web-pages.py`), and the app lists every issue (`#/dergi`) and
opens it in a page reader (`#/dergi/<id>/<page>`). The highest `number` is the newest: it comes first in the
list and is the one on the home screen. Each issue has an `id`
(lower case, digits, `-`; never change it after publishing), a `number`, and a `tr` and an `en` part
(Spanish readers see the English issue): `label`, `title`, `date`, `summary`, `pdf`, `contents`
(`page`, `title`, `about`) and `pages` (`src`, `alt`; A4 page images, the first is the cover).
Paths are relative to the site root; `check-content.py` stops the build if a file is missing.
`"hidden": true` keeps an issue off the site and out of the app.

**Publishing a new issue (no app update):**
1. Put the page images in `assets/images/dergi/<folder>/` (webp, A4 ratio) and the PDFs in `assets/dergi/`.
2. Add the issue at the top of `issues` in `content/magazine.json`, in Turkish and English.
3. `npm run build`, then `firebase deploy --only hosting`.

The app checks `https://modagir.app/content/magazine.json` on launch and every 30 minutes, and the
new issue appears on its own. Page images load from modagir.app, so the reader needs a connection;
without one it says so on each page.

Adding an issue also tells the people who asked for it: when a new issue `id` reaches `main`, the workflow
`new-strategy-notification.yml` waits until the issue is on modagir.app and sends one notification
(`node send-notification.mjs sayi-1` shows the text without sending). In the app an issue can be downloaded for
reading offline; a page image that gets a new file name counts as not downloaded yet.
