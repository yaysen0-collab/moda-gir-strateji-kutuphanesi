# Building the web content

## File boundaries
- `app/`: the current mobile app (reference only).
- `arsiv/ModaGir-iOS-SwiftUI/`: the old mobile app (reference only).
- `content/`: the mobile app's source for strategies and originals (read only).
- The HTML pages in the root, `stratejiler/`, `icerikler/`, `calisma-kartlari/` and `assets/`: the website.

## Build
`python -B build-web-pages.py`

This command reads the mobile sources and writes only the web HTML pages and `web-content-manifest.json`. Hand edits in generated pages are overwritten by the next build. Source texts, source person, duration, category, search intents, steps, questions and calendar defaults are kept. No new cover images were added; the cover fields of existing records are empty.

Web showcase: strategy pages have no interactive "Try" tools (timer, notes, calendar file). At the end of the "Bugün ne yapabilirsin?" section there is the same cassette-style "Bu Stratejiyi Moda Gir Uygulamasında Dene" card as in the app's browser version (`app/src/web-funnel.js`). The button link is chosen in this order: `APP_STORE_URL` → `APP_WAITLIST_URL` → support email, all in `app/src/app-info.js`; change the address there and run the build again. `calisma-kartlari/` pages show the questions read-only and end with the same card. `hakkinda.html` redirects to the About & Support page `hakkimizda.html`.

The shared top menu, footer and page shell are in `web_templates.py`. Content is edited only in the `content/` files, in the repo; the web pages are regenerated from them. The build never changes the mobile content files.

The content was imported as given; the source claims were not independently verified. Nothing is published by this step.
