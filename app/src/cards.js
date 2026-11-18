// Visual cards shared by the home screen and the full lists. Text is kept to a title and
// one short meta line; colour, a line icon and an analogue pattern carry the rest.
import { html } from "./html.js";
import { ARTICLE_KINDS, CATEGORIES, STEPS, strategies } from "./content.js";
import { accentStyle, cover, icon, pattern, themeOf } from "./art.js";

export function progressDots(progress) {
  const reached = progress?.done ? 4 : progress?.step ?? 0;
  if (!reached) return "";
  return html`<span class="dots" role="img" aria-label="${progress?.done ? "Denendi" : `4 adımdan ${reached}. adımda`}">
    ${STEPS.map((_, i) => html`<i class="${i < reached ? "on" : ""}"></i>`)}
  </span>`;
}


const focusMinutes = item => item.steps.try.actions.find(a => a.type === "focus")?.minutes;

/** Library number of a strategy, e.g. "03". */
export const strategyNumber = item => String(strategies.indexOf(item) + 1).padStart(2, "0");

/** Strategy card. `variant`: "feature" (carousel) or "grid" (two-column list). */
export function strategyTile(item, state, variant = "grid") {
  const minutes = focusMinutes(item);
  return html`
    <a class="tile tile-${variant}" data-category="${item.category}" data-theme="${themeOf(item)}" href="#/strateji/${item.slug}">
      <span class="tile-art accent-cover" style="${accentStyle(item)}">
        ${item.coverUrl ? html`<img class="tile-cover" src="${item.coverUrl}" alt="" loading="lazy">` : cover(themeOf(item))}
        <span class="cover-cat">${CATEGORIES[item.category]}</span>
        <span class="cover-no">${strategyNumber(item)}</span>
      </span>
      <span class="tile-body">
        <strong class="tile-title">${item.title}</strong>
        <span class="tile-meta">${minutes ? html`${icon("play", "meta-icon")} ${minutes} dk odak` : `${item.minutes} dk okuma`}</span>
        ${progressDots(state.progress[item.id])}
      </span>
    </a>`;
}

/** Original-content card. `variant`: "feature" (carousel / hero) or "row" (list). */
export function articleCard(item, variant = "feature") {
  return html`
    <a class="story story-${variant}" data-kind="${item.kind}" href="#/icerik/${item.slug}">
      <span class="story-art ${item.accentColor ? "accent-cover" : ""}" style="${item.accentColor ? accentStyle(item) : ""}">
        ${pattern(item.kind === "kitap" ? "stripes" : item.kind === "makale" ? "dots" : "wave")}
        <span class="tile-icon">${icon(item.kind)}</span>
        <span class="tile-tag">${ARTICLE_KINDS[item.kind]}</span>
      </span>
      <span class="story-body">
        <strong class="tile-title">${item.title}</strong>
        <span class="tile-meta">${item.person ? `${item.person} · ` : ""}${item.minutes} dk</span>
      </span>
    </a>`;
}


