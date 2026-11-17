import { html } from "../html.js";
import { CATEGORIES, STEPS, byId, search, strategies } from "../content.js";
import { getState } from "../store.js";

// Kept for the whole launch so returning from a strategy restores the list.
let query = "";
let category = "";

const presentCategories = Object.keys(CATEGORIES).filter(key => strategies.some(s => s.category === key));

export function progressDots(progress) {
  const reached = progress?.done ? 4 : progress?.step ?? 0;
  return html`<span class="dots" role="img" aria-label="${progress?.done ? "Denendi" : `4 adımdan ${reached}. adımda`}">
    ${STEPS.map((_, i) => html`<i class="${i < reached ? "on" : ""}"></i>`)}
  </span>`;
}

export function strategyCard(item, state = getState()) {
  const progress = state.progress[item.id];
  const step = progress && !progress.done ? progress.step : 1;
  return html`
    <li>
      <a class="card" data-category="${item.category}" href="#/strateji/${item.slug}/${step}">
        ${item.coverUrl ? html`<img class="card-cover" src="${item.coverUrl}" alt="" loading="lazy">` : ""}
        <span class="card-body">
          <span class="label">${CATEGORIES[item.category]} · ${item.minutes} dk</span>
          <strong class="card-title">${item.title}</strong>
          <span class="card-summary">${item.summary}</span>
          <span class="card-foot">
            ${progressDots(progress)}
            ${state.favorites.includes(item.id) ? html`<span class="fav-mark" aria-label="Kaydedildi">★</span>` : ""}
          </span>
        </span>
      </a>
    </li>`;
}

function continueCard(state) {
  const [id] = Object.entries(state.progress)
    .filter(([key, p]) => !p.done && byId.has(key))
    .sort(([, a], [, b]) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))[0] ?? [];
  if (!id) return "";
  const item = byId.get(id);
  const number = state.progress[id].step;
  const step = STEPS[number - 1];
  return html`
    <a class="continue" href="#/strateji/${item.slug}/${number}">
      <span class="label">Kaldığın yerden devam et</span>
      <strong>${item.title}</strong>
      <span class="continue-step">${step.num} · ${step.name} <span aria-hidden="true">→</span></span>
    </a>`;
}

export function libraryView() {
  const state = getState();
  const chip = (value, label) => html`
    <button type="button" class="chip" data-category="${value}" aria-pressed="${value === category}">${label}</button>`;

  return {
    tab: "kesfet",
    html: html`
      <div class="screen" data-scroll>
        <header class="app-header">
          <span class="brand"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>MODA GİR</span>
        </header>
        <section class="intro">
          <h1 tabindex="-1" data-autofocus>Bugün hangi yöntemi <em>deneyeceksin?</em></h1>
          <p>Bir strateji seç. Keşfet, anla, kendine uyarla ve hemen dene.</p>
        </section>
        ${continueCard(state)}
        <div class="search">
          <label class="visually-hidden" for="arama">Strateji ara</label>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input id="arama" type="search" placeholder="Ne istiyorsun? Örn. odaklanmak" value="${query}"
            enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false">
        </div>
        <div class="chips" role="group" aria-label="Kategoriye göre süz">
          ${chip("", "Tümü")}
          ${presentCategories.map(key => chip(key, CATEGORIES[key]))}
        </div>
        <p class="results" data-results role="status"></p>
        <ul class="card-list" data-list></ul>
      </div>`,

    mount(root) {
      const input = root.querySelector("#arama");
      const list = root.querySelector("[data-list]");
      const results = root.querySelector("[data-results]");

      const renderList = () => {
        const found = search(query, category);
        list.innerHTML = found.map(item => strategyCard(item, state).toString()).join("");
        results.textContent = found.length ? `${found.length} strateji` : "Bu aramayla eşleşen bir strateji yok.";
        root.querySelectorAll(".chip").forEach(button =>
          button.setAttribute("aria-pressed", String(button.dataset.category === category)));
      };

      input.addEventListener("input", () => { query = input.value; renderList(); });
      input.addEventListener("keydown", event => { if (event.key === "Enter") input.blur(); });
      root.querySelector(".chips").addEventListener("click", event => {
        const button = event.target.closest(".chip");
        if (!button) return;
        category = button.dataset.category;
        renderList();
      });
      renderList();
    },
  };
}
