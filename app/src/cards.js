// Visual cards shared by the home screen and the full lists. Text is kept to a title and
// one short meta line; colour, a line icon and an analogue pattern carry the rest.
import { html } from "./html.js";
import { ARTICLE_KINDS, CATEGORIES, STEPS } from "./content.js";
import { icon, pattern, patternFor } from "./art.js";

export function progressDots(progress) {
  const reached = progress?.done ? 4 : progress?.step ?? 0;
  if (!reached) return "";
  return html`<span class="dots" role="img" aria-label="${progress?.done ? "Denendi" : `4 adımdan ${reached}. adımda`}">
    ${STEPS.map((_, i) => html`<i class="${i < reached ? "on" : ""}"></i>`)}
  </span>`;
}

export const stepFor = (item, state) => {
  const progress = state.progress[item.id];
  return progress && !progress.done ? progress.step : 1;
};

const focusMinutes = item => item.steps.try.actions.find(a => a.type === "focus")?.minutes;

/** Strategy card. `variant`: "feature" (carousel) or "grid" (two-column list). */
export function strategyTile(item, state, variant = "grid") {
  const minutes = focusMinutes(item);
  return html`
    <a class="tile tile-${variant}" data-category="${item.category}" href="#/strateji/${item.slug}/${stepFor(item, state)}">
      <span class="tile-art">
        ${item.coverUrl ? html`<img class="tile-cover" src="${item.coverUrl}" alt="" loading="lazy">` : pattern(patternFor(item.slug))}
        <span class="tile-icon">${icon(item.category)}</span>
        ${variant === "feature" ? html`<span class="tile-tag">${CATEGORIES[item.category]}</span>` : ""}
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
      <span class="story-art">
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


