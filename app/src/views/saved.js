// Saved (#/kaydettiklerim): strategies, originals and magazine pages marked with the heart.
// An item taken off stays on the screen with an empty heart until the screen is left, so a slip can be undone.
import { html } from "../html.js";
import { t } from "../i18n.js";
import { getState } from "../store.js";
import { readCard, strategyTile } from "../cards.js";
import { detailBar } from "../navbar.js";
import { saveButton, savedItems } from "../saved.js";
import { pageUrl } from "../downloads.js";

const group = (title, rows, className = "") => (rows.length ? html`
  <section class="saved-group"><h2>${title}</h2><div class="saved-list ${className}">${rows}</div></section>` : "");

export function savedView() {
  const { strategy, article, page } = savedItems();
  const state = getState();
  const empty = !strategy.length && !article.length && !page.length;
  return {
    html: html`
      <div class="screen saved-screen" data-scroll>
        ${detailBar({ fallback: "/", title: t("Saved") })}
        <h1 class="large-title" tabindex="-1" data-autofocus>${t("Saved")}</h1>
        ${empty ? html`
          <div class="saved-empty">
            <p>${t("Tap the heart on a strategy, a story or a magazine page and it waits for you here.")}</p>
            <a class="button primary" href="#/stratejiler">${t("Explore strategies")}</a>
          </div>` : ""}
        ${group(t("Strategies"), strategy.map(item => html`<div class="saved-row">${strategyTile(item, state, "line")}${saveButton("strategy", item.id)}</div>`))}
        ${group(t("Originals (title)"), article.map(item => html`<div class="saved-row">${readCard(item, "line")}${saveButton("article", item.id)}</div>`))}
        ${group(t("Magazine pages"), page.map(({ id, issue, number, page: sheet, title }) => html`
          <div class="saved-row saved-page">
            <a href="#/dergi/${id}"><img src="${pageUrl(sheet.src)}" data-remote="${sheet.src}" alt="${sheet.alt}" loading="lazy" decoding="async"><span><b>${t("Page {n}", { n: number })}</b><small>${title ? `${title} · ` : ""}${issue.label}</small></span></a>
            ${saveButton("page", id)}
          </div>`), "is-pages")}
      </div>`,
  };
}
