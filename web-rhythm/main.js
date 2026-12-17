// One screen only: the app's tapping exercise, opened from Prof. Tarlacı's article on the website.
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/dm-sans";
import "../app/src/styles/app.css";
import { articles } from "../app/src/content.js";
import { lang } from "../app/src/i18n.js";
import { beatView } from "../app/src/views/beat.js";

const { slug, try: { actions: [{ label }] } } = articles[0];
const article = lang === "en" ? `/en/stories/${slug}` : `/icerikler/${slug}`;

// The same date as RHYTHM_END in web_templates.py: from then on this address only leads to the article.
if (Date.now() >= Date.parse("2027-01-01T00:00:00+03:00")) {
  location.replace(article);
} else {
  document.title = `${label} · ${lang === "en" ? "Taped In" : "Moda Gir"}`;
  document.body.classList.add("immersive");
  const root = document.getElementById("view");
  const view = beatView(slug);
  root.classList.add("is-dark");
  root.innerHTML = view.html.toString();
  root.querySelector("[data-close]").href = article;
  let cleanup = view.mount(root);
  // Back to the same place in the article when we came from it, otherwise open it.
  document.addEventListener("rhythm:back", () => {
    cleanup?.();
    cleanup = null;
    const from = document.referrer && new URL(document.referrer);
    if (from && from.origin === location.origin && from.pathname.replace(/\.html$/, "") === article && history.length > 1) history.back();
    else location.href = article;
  });
  // Restored from the browser's page cache after leaving: start over.
  addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
}
