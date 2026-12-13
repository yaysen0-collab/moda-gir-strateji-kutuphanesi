// "Tüm stratejiler": search + topic filter (each topic with its own colour dot) + the strategies as
// a two-column card grid or a compact list (the user's choice, remembered). Scales to any count.
import { html } from "../html.js";
import { t } from "../i18n.js";
import { CATEGORIES, randomStrategy, search, strategies } from "../content.js";
import { getState } from "../store.js";
import { strategyTile } from "../cards.js";
import { categoryColor, icon } from "../art.js";
import { haptic } from "../device.js";
import { largeTitle, tabBar } from "../navbar.js";
import { dontAskNews, shouldAskNews, turnNewsOn } from "../news.js";

let query = ""; // kept for the launch so coming back restores the search
const LAYOUT_KEY = "modagir.strategiesLayout";
const savedLayout = () => { try { return localStorage.getItem(LAYOUT_KEY) === "line" ? "line" : "grid"; } catch { return "grid"; } };

// Worked out per visit: downloaded content may add or remove a topic.
const presentCategories = () => Object.keys(CATEGORIES).filter(key => strategies.some(s => s.category === key));

export function strategiesView(params) {
  const state = getState();
  const topics = presentCategories();
  let category = topics.includes(params.get("kategori")) ? params.get("kategori") : "";
  let layout = savedLayout();
  const chip = (value, label) => html`
    <button type="button" class="chip" data-category="${value}" aria-pressed="${value === category}" ${value ? html`style="--cat-c:${categoryColor(value)}"` : ""}>
      ${value ? html`<i class="chip-dot" aria-hidden="true"></i>` : ""}${label}
    </button>`;

  return {
    tab: "stratejiler",
    html: html`
      <div class="screen list-screen has-nav-bar" data-scroll>
        ${tabBar({ title: t("Stratejiler") })}
        <header class="list-head">
          ${largeTitle(t("Stratejiler"))}
          <p class="hint">${t("Adım adım uygulanabilir odaklanma teknikleri. Okuduktan sonra Dene ile tek dokunuşla başla.")}</p>
        </header>
        <div class="search">
          <label class="visually-hidden" for="arama">${t("Strateji ara")}</label>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input id="arama" type="search" placeholder="${t("Ne istiyorsun? Örn. odaklanmak")}" value="${query}"
            enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false">
        </div>
        <div class="chips" role="group" aria-label="${t("Konuya göre süz")}">
          <button type="button" class="chip chip-random" data-random aria-label="${t("Rastgele strateji aç")}">
            ${icon("shuffle", "chip-random-icon")}
          </button>
          ${chip("", t("Tümü"))}
          ${topics.map(key => chip(key, CATEGORIES[key]))}
        </div>
        ${shouldAskNews() ? html`
          <aside class="news-ask" data-news-ask>
            ${icon("bell", "news-ask-icon")}
            <p data-news-text role="status">${t("Yeni strateji eklenince haber verelim mi?")}</p>
            <button type="button" class="button primary" data-news-yes>${t("Haber ver")}</button>
            <button type="button" class="news-ask-x" data-news-no aria-label="${t("Bir daha gösterme")}">×</button>
          </aside>` : ""}
        <div class="results-head">
          <p class="results" data-results role="status"></p>
          <div class="view-switch" role="group" aria-label="${t("Görünüm")}">
            <button type="button" data-layout="grid" aria-pressed="${String(layout === "grid")}" aria-label="${t("Izgara görünümü")}">${icon("view-grid", "view-switch-icon")}</button>
            <button type="button" data-layout="line" aria-pressed="${String(layout === "line")}" aria-label="${t("Liste görünümü")}">${icon("view-list", "view-switch-icon")}</button>
          </div>
        </div>
        <div class="grid is-${layout}" data-grid></div>
      </div>`,

    mount(root, app) {
      const input = root.querySelector("#arama");
      const grid = root.querySelector("[data-grid]");
      const results = root.querySelector("[data-results]");

      const renderGrid = () => {
        const found = search(query, category);
        grid.className = `grid is-${layout}`;
        grid.innerHTML = found.map(item => strategyTile(item, state, layout).toString()).join("");
        results.textContent = found.length ? t("{n} strateji", { n: found.length }) : t("Bu aramayla eşleşen bir strateji yok.");
        root.querySelectorAll(".chip[data-category]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.category === category)));
      };

      const ask = root.querySelector("[data-news-ask]");
      ask?.querySelector("[data-news-no]").addEventListener("click", () => { dontAskNews(); ask.remove(); });
      ask?.querySelector("[data-news-yes]").addEventListener("click", async event => {
        event.target.disabled = true;
        const result = await turnNewsOn();
        dontAskNews();
        ask.querySelector("[data-news-yes]").remove();
        ask.querySelector("[data-news-text]").textContent = result === "on" ? t("✓ Açık · yeni bir strateji eklenince haber vereceğiz.")
          : result === "denied" ? t("Bildirim izni kapalı. Ayarlar › Moda Gir › Bildirimler'den açabilirsin.")
          : t("Şu an açılamadı. İnternet bağlantını kontrol edip yeniden dene.");
        if (result === "on") haptic("success");
      });

      input.addEventListener("input", () => { query = input.value; renderGrid(); });
      root.querySelector(".view-switch").addEventListener("click", event => {
        const button = event.target.closest("[data-layout]");
        if (!button || button.dataset.layout === layout) return;
        layout = button.dataset.layout;
        try { localStorage.setItem(LAYOUT_KEY, layout); } catch { /* this visit only */ }
        root.querySelectorAll("[data-layout]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.layout === layout)));
        renderGrid();
      });
      input.addEventListener("keydown", event => { if (event.key === "Enter") input.blur(); });
      root.querySelector(".chips").addEventListener("click", event => {
        const button = event.target.closest(".chip");
        if (!button) return;
        if (button.hasAttribute("data-random")) {
          const pick = randomStrategy();
          if (!pick) return;
          haptic();
          app.navigate(`/strateji/${pick.slug}`);
          return;
        }
        category = button.dataset.category;
        // Keep the filter in the address (without a re-render) so "back" returns to it.
        history.replaceState(null, "", category ? `#/stratejiler?kategori=${category}` : "#/stratejiler");
        renderGrid();
      });
      renderGrid();
    },
  };
}
