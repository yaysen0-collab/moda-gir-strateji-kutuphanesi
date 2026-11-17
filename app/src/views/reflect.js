import { html } from "../html.js";
import { bySlug, reflectAction } from "../content.js";
import { getState, saveNote } from "../store.js";
import { notFoundView } from "./not-found.js";

export function reflectView(slug) {
  const item = bySlug.get(slug);
  const action = item && reflectAction(item);
  if (!action) return notFoundView();
  const notes = getState().notes[item.id] ?? {};

  return {
    immersive: true,
    html: html`
      <header class="topbar">
        <a class="icon-button" href="#/strateji/${slug}/4" data-replace aria-label="Dene adımına dön">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
        </a>
        <p class="topbar-title">Çalışma kartı</p>
        <span class="icon-button" aria-hidden="true"></span>
      </header>
      <form class="screen reflect" data-scroll>
        <p class="label">${item.title}</p>
        <h1 tabindex="-1" data-autofocus>${action.label}</h1>
        <p class="hint">Yanıtların yalnızca bu cihazda saklanır.</p>
        ${action.prompts.map((prompt, i) => html`
          <label class="field" for="soru-${i}">
            <span>${i + 1}. ${prompt}</span>
            <textarea id="soru-${i}" rows="4" data-prompt="${prompt}">${notes[prompt] ?? ""}</textarea>
          </label>`)}
        <p class="save-status" data-status role="status"></p>
        <a class="button primary" href="#/strateji/${slug}/4" data-replace>Tamam</a>
      </form>`,

    mount(root) {
      const status = root.querySelector("[data-status]");
      const timers = new Map();
      const flush = field => {
        clearTimeout(timers.get(field));
        timers.delete(field);
        saveNote(item.id, field.dataset.prompt, field.value);
        status.textContent = "Kaydedildi";
      };
      root.querySelectorAll("textarea").forEach(field => {
        field.addEventListener("input", () => {
          status.textContent = "";
          clearTimeout(timers.get(field));
          timers.set(field, setTimeout(() => flush(field), 400));
        });
        field.addEventListener("blur", () => flush(field));
      });
      // Save anything still pending when leaving the screen.
      return () => [...timers.keys()].forEach(flush);
    },
  };
}
