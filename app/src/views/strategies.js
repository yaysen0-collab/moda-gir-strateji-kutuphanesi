// "All strategies": search + topic filter (each topic with its own colour dot) + the strategies as
// a two-column card grid or a compact list (the user's choice, remembered). Scales to any count.
import { html } from "../html.js";
import { t } from "../i18n.js";
import { CATEGORIES, newestFirst, randomStrategy, search, strategies } from "../content.js";
import { getState } from "../store.js";
import { strategyTile } from "../cards.js";
import { categoryColor, icon } from "../art.js";
import { haptic } from "../device.js";
import { barButton, largeTitle, tabBar } from "../navbar.js";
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
        ${tabBar({ title: t("Strategies"), actions: barButton({ href: "#/kaydettiklerim", label: t("Saved"), iconSvg: icon("heart") }) })}
        <header class="list-head">
          ${largeTitle(t("Strategies"))}
          <p class="hint">${t("Research-based focus techniques, each with its source. Once you've read one, start it in a single tap with Try.")}</p>
        </header>
        <div class="search">
          <label class="visually-hidden" for="arama">${t("Search strategies")}</label>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input id="arama" type="search" placeholder="${t("What do you need? e.g. focus")}" value="${query}"
            enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false">
        </div>
        <div class="chips" role="group" aria-label="${t("Filter by topic")}">
          <button type="button" class="chip chip-random" data-random aria-label="${t("Open a random strategy")}">
            ${icon("shuffle", "chip-random-icon")}
          </button>
          ${chip("", t("All"))}
          ${topics.map(key => chip(key, CATEGORIES[key]))}
        </div>
        ${shouldAskNews() ? html`
          <aside class="news-ask" data-news-ask>
            ${icon("bell", "news-ask-icon")}
            <p data-news-text role="status">${t("Want to know when a new strategy is added?")}</p>
            <button type="button" class="button primary" data-news-yes>${t("Notify me")}</button>
            <button type="button" class="news-ask-x" data-news-no aria-label="${t("Don't show again")}">×</button>
          </aside>` : ""}
        <div class="results-head">
          <p class="results" data-results role="status"></p>
          <div class="view-switch" role="group" aria-label="${t("View")}">
            <button type="button" data-layout="grid" aria-pressed="${String(layout === "grid")}" aria-label="${t("Grid view")}">${icon("view-grid", "view-switch-icon")}</button>
            <button type="button" data-layout="line" aria-pressed="${String(layout === "line")}" aria-label="${t("List view")}">${icon("view-list", "view-switch-icon")}</button>
          </div>
        </div>
        <div class="grid is-${layout}" data-grid></div>
      </div>`,

    mount(root, app) {
      const input = root.querySelector("#arama");
      const grid = root.querySelector("[data-grid]");
      const results = root.querySelector("[data-results]");

      const renderGrid = () => {
        const found = newestFirst(search(query, category));
        grid.className = `grid is-${layout}`;
        grid.innerHTML = found.map(item => strategyTile(item, state, layout).toString()).join("");
        results.textContent = found.length ? t("{n} strategies", { n: found.length }) : t("No strategies match this search.");
        root.querySelectorAll(".chip[data-category]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.category === category)));
      };

      const ask = root.querySelector("[data-news-ask]");
      ask?.querySelector("[data-news-no]").addEventListener("click", () => { dontAskNews(); ask.remove(); });
      ask?.querySelector("[data-news-yes]").addEventListener("click", async event => {
        event.target.disabled = true;
        const result = await turnNewsOn();
        dontAskNews();
        ask.querySelector("[data-news-yes]").remove();
        ask.querySelector("[data-news-text]").textContent = result === "on" ? t("✓ On · we'll let you know when a new strategy arrives.")
          : result === "denied" ? t("Notifications are off. You can turn them on in Settings › Taped In › Notifications.")
          : t("Couldn't turn it on. Check your connection and try again.");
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
