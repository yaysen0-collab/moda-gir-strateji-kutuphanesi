// "Özgün İçerikler" tab, editorial-magazine style: a hero with three folder-tab kind cards
// (tap = filter by that kind, tap again = all), a showcase card for the first read, then every
// other read as compact magazine rows or a two-column grid of large covers (the user's choice,
// remembered). The filter lives in the address (?tur=…) so Back returns to the same list.
import { html } from "../html.js";
import { t } from "../i18n.js";
import { ARTICLE_KINDS, articles } from "../content.js";
import { readCard } from "../cards.js";
import { icon } from "../art.js";
import { ARTICLES_INTRO } from "./station.js";
import { largeTitle, tabBar } from "../navbar.js";

const LAYOUT_KEY = "modagir.readsLayout";
const KINDS = Object.keys(ARTICLE_KINDS);

const countOf = kind => articles.filter(a => a.kind === kind).length;

function savedLayout() {
  try { return localStorage.getItem(LAYOUT_KEY) === "grid" ? "grid" : "list"; } catch { return "list"; }
}

function folder(kind, active) {
  const n = countOf(kind);
  return html`
    <button type="button" class="folder" data-kind="${kind}" aria-pressed="${String(kind === active)}" ${n ? "" : "disabled"}>
      <span class="folder-icon">${icon(kind, "folder-svg")}</span>
      <strong>${ARTICLE_KINDS[kind]}</strong>
      <small>${n ? html`+ ${t("{n} okuma", { n })}` : t("Yakında")}</small>
    </button>`;
}

function readsMarkup(kind, layout) {
  const items = kind ? articles.filter(a => a.kind === kind) : articles;
  const [lead, ...rest] = items;
  if (!lead) return html`<p class="empty home-section">${t("Yakında burada ilk özgün içerik olacak.")}</p>`;
  return html`
    <section class="home-section lead-story">
      <div class="section-head"><h2>${t("Öne çıkan")}</h2></div>
      ${readCard(lead, "lead")}
    </section>
    ${rest.length ? html`
      <section class="home-section">
        <div class="section-head">
          <h2>${kind ? ARTICLE_KINDS[kind] : t("Tüm okumalar")}</h2>
          <div class="view-switch" role="group" aria-label="${t("Görünüm")}">
            <button type="button" data-layout="list" aria-pressed="${String(layout === "list")}" aria-label="${t("Liste görünümü")}">${icon("view-list", "view-switch-icon")}</button>
            <button type="button" data-layout="grid" aria-pressed="${String(layout === "grid")}" aria-label="${t("Izgara görünümü")}">${icon("view-grid", "view-switch-icon")}</button>
          </div>
        </div>
        <div class="read-list is-${layout}">${rest.map(item => readCard(item, layout === "grid" ? "tile" : "line"))}</div>
      </section>` : ""}`;
}

export function articlesView(params = new URLSearchParams()) {
  const wanted = params.get("tur");
  let kind = KINDS.includes(wanted) && countOf(wanted) ? wanted : "";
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
          <div class="folders" role="group" aria-label="${t("Türe göre süz")}">${KINDS.map(k => folder(k, kind))}</div>
        </section>
        <div class="reads" data-reads>${readsMarkup(kind, layout)}</div>
      </div>`,

    mount(root) {
      const reads = root.querySelector("[data-reads]");
      const draw = () => {
        reads.innerHTML = readsMarkup(kind, layout).toString();
        root.querySelectorAll(".folder").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.kind === kind)));
      };
      root.querySelector(".folders").addEventListener("click", event => {
        const button = event.target.closest(".folder");
        if (!button || button.disabled) return;
        kind = kind === button.dataset.kind ? "" : button.dataset.kind;
        // Keep the filter in the address (without a re-render) so Back returns to it.
        history.replaceState(null, "", kind ? `#/icerikler?tur=${kind}` : "#/icerikler");
        draw();
      });
      reads.addEventListener("click", event => {
        const button = event.target.closest("[data-layout]");
        if (!button || button.dataset.layout === layout) return;
        layout = button.dataset.layout;
        try { localStorage.setItem(LAYOUT_KEY, layout); } catch { /* this visit only */ }
        draw();
      });
    },
  };
}
