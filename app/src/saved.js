// "Saved": strategies, originals and magazine pages marked with the heart. Kept on the device only
// (store.js `saved`, newest first). A magazine page's id is "<issue>/<page>".
import { html, raw } from "./html.js";
import { t } from "./i18n.js";
import { articles, strategies } from "./content.js";
import { haptic } from "./device.js";
import { issueById } from "./magazine.js";
import { getState, update } from "./store.js";

const LIMIT = 300;
const HEART = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3 4.4 12.9a4.9 4.9 0 0 1 0-7 4.9 4.9 0 0 1 7 0l.6.7.6-.7a4.9 4.9 0 0 1 7 0 4.9 4.9 0 0 1 0 7z"/></svg>');

export const isSaved = (kind, id) => getState().saved.some(entry => entry.kind === kind && entry.id === id);

function toggle(kind, id) {
  const on = !isSaved(kind, id);
  update(s => {
    s.saved = s.saved.filter(entry => entry.kind !== kind || entry.id !== id);
    if (on) s.saved = [{ kind, id, at: Date.now() }, ...s.saved].slice(0, LIMIT);
  });
  return on;
}

const label = on => (on ? t("Remove from saved") : t("Save"));

/** The heart. `kind`: "strategy" | "article" | "page". */
export const saveButton = (kind, id, className = "") => {
  const on = isSaved(kind, id);
  return html`<button type="button" class="save-heart ${className}" data-save="${kind}" data-save-id="${id}" aria-pressed="${String(on)}" aria-label="${label(on)}">${HEART}</button>`;
};

/** Points a heart already on the screen at another item (the magazine reader, as pages turn). */
export function pointSaveButton(button, id) {
  const on = isSaved(button.dataset.save, id);
  button.dataset.saveId = id;
  button.setAttribute("aria-pressed", String(on));
  button.setAttribute("aria-label", label(on));
}

/** A short note at the bottom of the screen, e.g. what was saved. */
let note = null;
let noteTimer = 0;
export function tell(text, ms = 1800) {
  if (!note?.isConnected) {
    note = Object.assign(document.createElement("p"), { className: "save-note" });
    note.setAttribute("role", "status");
    document.body.append(note);
  }
  note.textContent = text;
  note.classList.add("is-on");
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => note.classList.remove("is-on"), ms);
}

/** Takes the note away early, when something else needs its place. */
export const hush = () => note?.classList.remove("is-on");

/** One listener for every heart in the app (main.js). */
export function connectSaved() {
  document.addEventListener("click", event => {
    const button = event.target.closest?.("[data-save]");
    if (!button) return;
    event.preventDefault();
    const on = toggle(button.dataset.save, button.dataset.saveId);
    haptic(on ? "success" : "light");
    const page = button.dataset.save === "page" ? button.dataset.saveId.split("/")[1] : null;
    tell(!on ? t("Removed from saved") : page ? t("Page {n} saved", { n: page }) : t("Saved ✓"));
    pointSaveButton(button, button.dataset.saveId);
  });
}

/** What is saved and still exists, in three lists, newest first. */
export function savedItems() {
  const byId = { strategy: new Map(strategies.map(item => [item.id, item])), article: new Map(articles.map(item => [item.id, item])) };
  const lists = { strategy: [], article: [], page: [] };
  for (const { kind, id } of getState().saved) {
    if (kind === "page") {
      const [issueId, number] = id.split("/");
      const issue = issueById.get(issueId);
      const page = issue?.pages[Number(number) - 1];
      if (page) lists.page.push({ id, issue, number: Number(number), page, title: issue.contents.find(row => row.page === Number(number))?.title ?? "" });
    } else {
      const item = byId[kind]?.get(id);
      if (item) lists[kind].push(item);
    }
  }
  return lists;
}

export const savedCount = () => Object.values(savedItems()).reduce((sum, list) => sum + list.length, 0);
