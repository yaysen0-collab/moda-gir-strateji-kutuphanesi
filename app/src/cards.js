// Visual cards shared by the home screen and the full lists. Text is kept to a title and
// one short meta line; colour, a line icon and an analogue pattern carry the rest.
import { html } from "./html.js";
import { t } from "./i18n.js";
import { ARTICLE_KINDS, CATEGORIES, STEPS } from "./content.js";
import { accentStyle, cover, icon, pattern, themeOf } from "./art.js";

export function progressDots(progress) {
  const reached = progress?.done ? 4 : progress?.step ?? 0;
  if (!reached) return "";
  return html`<span class="dots" role="img" aria-label="${progress?.done ? t("Denendi") : t("4 adımdan {n}. adımda", { n: reached })}">
    ${STEPS.map((_, i) => html`<i class="${i < reached ? "on" : ""}"></i>`)}
  </span>`;
}


const focusMinutes = item => item.steps.try.actions.find(a => a.type === "focus")?.minutes;

/** Strategy card. `variant`: "feature" (carousel) or "grid" (two-column list). */
export function strategyTile(item, state, variant = "grid") {
  const minutes = focusMinutes(item);
  return html`
    <a class="tile tile-${variant}" data-category="${item.category}" data-theme="${themeOf(item)}" href="#/strateji/${item.slug}">
      <span class="tile-art accent-cover" style="${accentStyle(item)}">
        ${item.coverUrl ? html`<img class="tile-cover" src="${item.coverUrl}" alt="" loading="lazy">` : cover(themeOf(item))}
        <span class="cover-cat">${CATEGORIES[item.category]}</span>
      </span>
      <span class="tile-body">
        <strong class="tile-title">${item.title}</strong>
        <span class="tile-meta">${minutes ? html`${icon("play", "meta-icon")} ${t("{n} dk odak", { n: minutes })}` : t("{n} dk okuma", { n: item.minutes })}</span>
        ${progressDots(state.progress[item.id])}
      </span>
    </a>`;
}

const STORY_BADGE = { hikaye: t("Özgün Söyleşi") };

/**
 * Original-content card: an editorial cover in the person's own colour. Layered deep gradient,
 * a large faint quotation mark and analogue tape lines behind, an "Özgün Söyleşi" badge
 * top left, the person's name and title at the bottom. `variant`: "feature" or "row" (list).
 */
export function articleCard(item, variant = "feature") {
  const row = variant === "row";
  return html`
    <a class="story story-${variant}" data-kind="${item.kind}" href="#/icerik/${item.slug}">
      <span class="story-art story-cover" style="${accentStyle(item)}">
        ${pattern("wave", "pattern story-lines")}
        <span class="story-quote" aria-hidden="true">“</span>
        ${row ? "" : html`
          <span class="story-badge"><i aria-hidden="true"></i>${STORY_BADGE[item.kind] ?? ARTICLE_KINDS[item.kind]}</span>
          ${item.person ? html`
            <span class="story-byline">
              <strong>${item.person}</strong>
              ${item.role ? html`<small>${item.role}</small>` : ""}
            </span>` : ""}`}
      </span>
      <span class="story-body">
        <strong class="tile-title">${item.title}</strong>
        <span class="tile-meta">${row && item.person ? `${item.person} · ` : ""}${t("{n} dk okuma", { n: item.minutes })}</span>
      </span>
    </a>`;
}


