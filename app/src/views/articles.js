// "Özgün İçerikler" tab: a large lead card, then a compact list. Scales to any count.
import { html } from "../html.js";
import { t } from "../i18n.js";
import { ARTICLE_KINDS, articles } from "../content.js";
import { articleCard } from "../cards.js";
import { icon } from "../art.js";
import { ARTICLES_INTRO } from "./station.js";

export function articlesView() {
  const [lead, ...rest] = articles;
  const kinds = Object.keys(ARTICLE_KINDS).filter(kind => articles.some(a => a.kind === kind));

  return {
    tab: "icerikler",
    dark: true,
    html: html`
      <div class="screen home" data-scroll>
        <section class="articles-hero">
          <p class="issue">${t("Özgün içerikler")}</p>
          <h1 tabindex="-1" data-autofocus>${t("Gerçek isimler,")} <em>${t("gerçek hikâyeler.")}</em></h1>
          <p class="home-lead">${ARTICLES_INTRO}</p>
          <div class="kind-legend" aria-hidden="true">
            ${kinds.map(kind => html`<span class="kind-pill" data-kind="${kind}">${icon(kind, "chip-icon")}${ARTICLE_KINDS[kind]}</span>`)}
          </div>
        </section>
        ${lead ? html`<div class="home-section lead-story">${articleCard(lead, "feature")}</div>` : html`
          <p class="empty home-section">${t("Yakında burada ilk özgün içerik olacak.")}</p>`}
        ${rest.length ? html`
          <section class="home-section">
            <div class="section-head"><h2>${t("Tüm okumalar")}</h2></div>
            <div class="story-list">${rest.map(item => articleCard(item, "row"))}</div>
          </section>` : ""}
      </div>`,
  };
}
