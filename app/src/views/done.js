// A strategy marked as tried (#/tamam/<slug>): its card, "Share", then back to where the user was.
// The same layout as the end of a focus session (views/focus.js resultView).
import { html } from "../html.js";
import { lang, t } from "../i18n.js";
import { bySlug } from "../content.js";
import { getState } from "../store.js";
import { connectShare } from "../share-card.js";
import { drawStrategyCard } from "../strategy-card.js";
import { notFoundView } from "./not-found.js";

export function doneView(slug) {
  const item = bySlug.get(slug);
  if (!item) return notFoundView();
  const progress = getState().progress[item.id];
  const back = `#/strateji/${item.slug}/4`;
  if (!progress?.done) return { html: "", mount: (root, app) => { app.navigate(back.slice(1), { replace: true }); } };
  const moved = item.steps.try.actions.some(a => a.type === "move");

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="focus-screen focus-done">
        <h1 class="visually-hidden" tabindex="-1" data-autofocus>${t("{title}: tried", { title: item.title })}</h1>
        <canvas class="done-card" data-card aria-hidden="true"></canvas>
        <p class="done-line">${moved ? t("Your blood is pumping and your mind is awake. Now head back to your desk and start one task.") : t("You didn't just read it. You tried it.")}</p>
        <div class="done-actions">
          <button type="button" class="button primary big" data-share disabled>${t("Share")}</button>
          <div class="done-links">
            <a class="done-link" href="#/">${t("Home")}</a>
            <a class="done-link" data-nav-back href="${back}">${t("Back to Strategy")}</a>
          </div>
          <p class="done-error" role="status" data-share-status></p>
        </div>
      </div>`,
    mount(root) {
      const canvas = root.querySelector("[data-card]");
      connectShare({
        button: root.querySelector("[data-share]"), status: root.querySelector("[data-share-status]"), canvas,
        ready: drawStrategyCard(canvas, item, progress.updatedAt ?? Date.now()),
        name: lang === "tr" ? "moda-gir-strateji.png" : "taped-in-strategy.png",
      });
    },
  };
}
