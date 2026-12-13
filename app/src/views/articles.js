// "Özgün İçerikler" tab, editorial-magazine style: a hero, a showcase card for the first read, then
// every other read as compact magazine rows or a two-column grid of large covers (the user's choice,
// remembered).
import { html } from "../html.js";
import { t } from "../i18n.js";
import { articles } from "../content.js";
import { readCard } from "../cards.js";
import { icon } from "../art.js";
import { ARTICLES_INTRO } from "./station.js";
import { largeTitle, tabBar } from "../navbar.js";

const LAYOUT_KEY = "modagir.readsLayout";

function savedLayout() {
  try { return localStorage.getItem(LAYOUT_KEY) === "grid" ? "grid" : "list"; } catch { return "list"; }
}

function readsMarkup(layout) {
  const [lead, ...rest] = articles;
  if (!lead) return html`<p class="empty home-section">${t("Yakında burada ilk özgün içerik olacak.")}</p>`;
  return html`
    <section class="home-section lead-story">
      <div class="section-head"><h2>${t("Öne çıkan")}</h2></div>
      ${readCard(lead, "lead")}
    </section>
    ${rest.length ? html`
      <section class="home-section">
        <div class="section-head">
          <h2>${t("Tüm okumalar")}</h2>
          <div class="view-switch" role="group" aria-label="${t("Görünüm")}">
            <button type="button" data-layout="list" aria-pressed="${String(layout === "list")}" aria-label="${t("Liste görünümü")}">${icon("view-list", "view-switch-icon")}</button>
            <button type="button" data-layout="grid" aria-pressed="${String(layout === "grid")}" aria-label="${t("Izgara görünümü")}">${icon("view-grid", "view-switch-icon")}</button>
          </div>
        </div>
        <div class="read-list is-${layout}">${rest.map(item => readCard(item, layout === "grid" ? "tile" : "line"))}</div>
      </section>` : ""}`;
}

export function articlesView() {
  let layout = savedLayout();

  return {
    tab: "icerikler",
    dark: true,
    html: html`
      <div class="screen home" data-scroll>
        ${tabBar({ title: t("Özgün İçerikler"), overlay: true })}
        <section class="articles-hero">
          ${largeTitle(t("Özgün İçerikler"))}
          <p class="large-title-sub">${t("Gerçek isimler,")} <em>${t("gerçek hikâyeler.")}</em></p>
          <p class="home-lead">${ARTICLES_INTRO}</p>
        </section>
        <div class="reads" data-reads>${readsMarkup(layout)}</div>
      </div>`,

    mount(root) {
      const reads = root.querySelector("[data-reads]");
      reads.addEventListener("click", event => {
        const button = event.target.closest("[data-layout]");
        if (!button || button.dataset.layout === layout) return;
        layout = button.dataset.layout;
        try { localStorage.setItem(LAYOUT_KEY, layout); } catch { /* this visit only */ }
        reads.innerHTML = readsMarkup(layout).toString();
      });
    },
  };
}
