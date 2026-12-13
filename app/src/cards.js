// Visual cards shared by the home screen and the full lists. Text is kept to a title and
// one short meta line; colour, a line icon and an analogue pattern carry the rest.
import { html } from "./html.js";
import { t } from "./i18n.js";
import { CATEGORIES, STEPS } from "./content.js";
import { accentStyle, categoryColor, cover, coverMedia, icon, themeOf } from "./art.js";

export function progressDots(progress) {
  const reached = progress?.done ? 4 : progress?.step ?? 0;
  if (!reached) return "";
  return html`<span class="dots" role="img" aria-label="${progress?.done ? t("Denendi") : t("4 adımdan {n}. adımda", { n: reached })}">
    ${STEPS.map((_, i) => html`<i class="${i < reached ? "on" : ""}"></i>`)}
  </span>`;
}


const focusMinutes = item => item.steps.try.actions.find(a => a.type === "focus")?.minutes;

/** A category badge: the topic's own colour as a small dot, then its name. */
export const categoryBadge = key =>
  html`<span class="cat-badge" style="--cat-c:${categoryColor(key)}"><i aria-hidden="true"></i>${CATEGORIES[key]}</span>`;

/**
 * Strategy card. `variant`: "grid" (two-column cards) or "line" (compact row). The cover is the
 * strategy's photo under a dark wash (without one: its colour, tape rules and motif) ; the body
 * holds the category badge, the title, the time and the reading progress, evenly spaced.
 */
export function strategyTile(item, state, variant = "grid") {
  const minutes = focusMinutes(item);
  return html`
    <a class="tile tile-${variant}" data-category="${item.category}" data-theme="${themeOf(item)}" href="#/strateji/${item.slug}">
      <span class="tile-art accent-cover strategy-cover${item.photoUrl ? " has-photo" : ""}" style="${accentStyle(item)}">
        ${item.photoUrl ? html`<img class="tile-photo" src="${item.photoUrl}" alt="" loading="lazy" decoding="async">`
          : item.coverUrl ? html`<img class="tile-cover" src="${item.coverUrl}" alt="" loading="lazy">` : cover(themeOf(item))}
      </span>
      <span class="tile-body">
        ${categoryBadge(item.category)}
        <strong class="tile-title">${item.title}</strong>
        <span class="tile-foot">
          <span class="tile-meta">${minutes ? html`${icon("play", "meta-icon")} ${t("{n} dk odak", { n: minutes })}` : t("{n} dk okuma", { n: item.minutes })}</span>
          ${progressDots(state.progress[item.id])}
        </span>
      </span>
    </a>`;
}

const minutesBadge = item => html`<span class="read-badge">${icon("clock", "read-badge-icon")}${t("{n} dk okuma", { n: item.minutes })}</span>`;

/**
 * Original-content cards for the "Özgün İçerikler" list, editorial-magazine style:
 *   "lead" — the showcase: the whole card is the person's illustrated cover, big title on it.
 *   "line" — a compact magazine row: a square cover on the left; person, title and time.
 *   "tile" — a large-cover card for the two-column grid.
 *   "spot" — the showcase in small, for the home screen's carousel.
 */
export function readCard(item, variant = "line") {
  if (variant === "lead" || variant === "spot") {
    return html`
      <a class="read-card read-lead${variant === "spot" ? " read-spot" : ""}${item.coverUrl ? " has-photo" : ""}" href="#/icerik/${item.slug}" style="${accentStyle(item)}">
        ${coverMedia(item, "lead")}
        <span class="read-lead-top">
          ${minutesBadge(item)}
        </span>
        <span class="read-lead-body">
          <strong class="read-lead-title">${item.title}</strong>
          ${item.person ? html`
            <span class="read-person on-dark"><b>${item.person}</b>${item.role ? html`<small>${item.role}</small>` : ""}</span>` : ""}
        </span>
      </a>`;
  }
  return html`
    <a class="read-card read-${variant}" href="#/icerik/${item.slug}" style="${accentStyle(item)}">
      <span class="read-cover">${coverMedia(item, variant)}</span>
      <span class="read-body">
        ${item.person ? html`<span class="read-byline">${item.person}</span>` : ""}
        <strong class="tile-title">${item.title}</strong>
        <span class="read-meta">${t("{n} dk okuma", { n: item.minutes })}</span>
      </span>
    </a>`;
}
