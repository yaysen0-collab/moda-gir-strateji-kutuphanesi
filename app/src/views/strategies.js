// "Tüm stratejiler": search + topic filter + two-column visual grid. Scales to any count.
import { html } from "../html.js";
import { t } from "../i18n.js";
import { CATEGORIES, randomStrategy, search, strategies } from "../content.js";
import { getState } from "../store.js";
import { strategyTile } from "../cards.js";
import { icon } from "../art.js";
import { haptic } from "../device.js";

let query = ""; // kept for the launch so coming back restores the search

// Worked out per visit: downloaded content may add or remove a topic.
const presentCategories = () => Object.keys(CATEGORIES).filter(key => strategies.some(s => s.category === key));

export function strategiesView(params) {
  const state = getState();
  const topics = presentCategories();
  let category = topics.includes(params.get("kategori")) ? params.get("kategori") : "";
  const chip = (value, label) => html`
    <button type="button" class="chip" data-category="${value}" aria-pressed="${value === category}">
      ${value ? icon(value, "chip-icon") : ""}${label}
    </button>`;

  return {
    tab: "stratejiler",
    html: html`
      <div class="screen list-screen" data-scroll>
        <header class="list-head">
          <p class="label">${t("Stratejiler")}</p>
          <h1 tabindex="-1" data-autofocus>${t("Stratejileri keşfet")}</h1>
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
        <p class="results" data-results role="status"></p>
        <div class="grid" data-grid></div>
      </div>`,

    mount(root, app) {
      const input = root.querySelector("#arama");
      const grid = root.querySelector("[data-grid]");
      const results = root.querySelector("[data-results]");

      const renderGrid = () => {
        const found = search(query, category);
        grid.innerHTML = found.map(item => strategyTile(item, state, "grid").toString()).join("");
        results.textContent = found.length ? t("{n} strateji", { n: found.length }) : t("Bu aramayla eşleşen bir strateji yok.");
        root.querySelectorAll(".chip[data-category]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.category === category)));
      };

      input.addEventListener("input", () => { query = input.value; renderGrid(); });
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
