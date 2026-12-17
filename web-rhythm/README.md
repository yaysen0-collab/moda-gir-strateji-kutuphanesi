# The rhythm exercise on the website

The page opened by the "Start the Rhythm Exercise" button under Prof. Dr. Sultan Tarlacı's article: `https://modagir.app/ritim-egzersizi` (English: `?lang=en`). The screen comes from the same file as the app's (`app/src/views/beat.js`).

- When the exercise changes: `npm run rhythm` (output: `ritim-egzersizi.html` and `assets/ritim/`), then `npm run deploy`.
- Temporary: on 1 January 2027 the button hides itself and this address redirects to the article. The files leave the site with the first deploy after that date.
- The date lives in two places: `web_templates.py` (`RHYTHM_END`) and `web-rhythm/main.js`.
