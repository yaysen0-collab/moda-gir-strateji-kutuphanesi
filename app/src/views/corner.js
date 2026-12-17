// "Choose your corner" (#/kose/<article slug>): four places fill the screen; a tap on one starts the article's
// timer there (views/focus.js shows the photo behind the clock).
import { html } from "../html.js";
import { t } from "../i18n.js";
import { articleBySlug } from "../content.js";
import { PLACES, hasPlaces } from "../places.js";
import { startSession } from "../timer.js";
import { endRunningSession } from "../ask.js";
import { haptic } from "../device.js";
import { notFoundView } from "./not-found.js";

export function cornerView(slug) {
  const item = articleBySlug.get(slug);
  const focus = item && hasPlaces(item) ? item.try?.actions.find(a => a.type === "focus") : null;
  if (!focus) return notFoundView();

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="corner">
        <header class="corner-top">
          <a class="icon-button" data-nav-back href="#/icerik/${item.slug}" aria-label="${t("Back")}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
          </a>
          <h1 tabindex="-1" data-autofocus>${t("Choose your corner")}</h1>
        </header>
        <div class="corner-grid">${PLACES.map(place => html`
          <button type="button" class="corner-tile" data-place="${place.id}">
            <img src="${place.photo}" alt="" decoding="async">
            <span>${place.name}</span>
          </button>`)}
        </div>
      </div>`,
    mount(root, app) {
      root.querySelectorAll("[data-place]").forEach(tile => tile.addEventListener("click", async () => {
        if (!await endRunningSession()) return;
        haptic();
        startSession({ minutes: focus.minutes, articleSlug: item.slug, silence: focus.silence, keepAwake: focus.keepAwake, place: tile.dataset.place });
        app.navigate("/odak", { replace: true });
      }));
    },
  };
}
