// "Originals" tab, editorial-magazine style: a hero, a showcase card for the newest read, then
// every other read as compact magazine rows or a two-column grid of large covers (the user's choice,
// remembered).
import { html } from "../html.js";
import { t } from "../i18n.js";
import { articles, newestFirst } from "../content.js";
import { readCard } from "../cards.js";
import { icon } from "../art.js";
import { ARTICLES_INTRO } from "./station.js";
import { barButton, largeTitle, tabBar } from "../navbar.js";

const LAYOUT_KEY = "modagir.readsLayout";

function savedLayout() {
  try { return localStorage.getItem(LAYOUT_KEY) === "grid" ? "grid" : "list"; } catch { return "list"; }
}

function readsMarkup(layout) {
  const [lead, ...rest] = newestFirst(articles);
  if (!lead) return html`<p class="empty home-section">${t("The first original story is coming here soon.")}</p>`;
  return html`
    <section class="home-section lead-story">
      <div class="section-head"><h2>${t("Newest")}</h2></div>
      ${readCard(lead, "lead")}
    </section>
    ${rest.length ? html`
      <section class="home-section">
        <div class="section-head">
          <h2>${t("All reads")}</h2>
          <div class="view-switch" role="group" aria-label="${t("View")}">
            <button type="button" data-layout="list" aria-pressed="${String(layout === "list")}" aria-label="${t("List view")}">${icon("view-list", "view-switch-icon")}</button>
            <button type="button" data-layout="grid" aria-pressed="${String(layout === "grid")}" aria-label="${t("Grid view")}">${icon("view-grid", "view-switch-icon")}</button>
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
        ${tabBar({ title: t("Originals (title)"), overlay: true, actions: barButton({ href: "#/kaydettiklerim", label: t("Saved"), iconSvg: icon("heart") }) })}
        <section class="articles-hero">
          ${largeTitle(t("Originals (title)"))}
          <p class="large-title-sub">${t("Real people,")} <em>${t("real stories.")}</em></p>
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
