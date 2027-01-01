// iOS-style bars (Apple HIG):
//   tabBar + largeTitle — main tabs: a large, left-aligned title; once it scrolls away a thin,
//                         translucent bar (blur) shows the title small in the middle.
//   detailBar           — pushed screens: "‹ Previous" on the left, a small title in the middle
//                         (shown once the page's own heading scrolls away, or always).
// connectBars(root) wires the scroll behaviour; main.js calls it after every render.
import { html, raw } from "./html.js";
import { t } from "./i18n.js";
import { backLabel } from "./nav.js";

const CHEVRON = raw('<svg class="nav-back-chevron" viewBox="0 0 12 20" aria-hidden="true"><path d="M10 2 2 10l8 8"/></svg>');

/** The sticky bar of a main tab. `overlay`: it floats over a coloured band that runs up to the top edge. */
export function tabBar({ title, actions = "", overlay = false }) {
  return html`
    <header class="nav-bar${overlay ? " nav-bar--overlay" : ""}" data-nav-bar>
      <span class="nav-bar-title" aria-hidden="true">${title}</span>
      <div class="nav-bar-actions">${actions}</div>
    </header>`;
}

/** The tab's large title; it is also the screen's main heading (focused on arrival). */
export const largeTitle = title => html`<h1 class="large-title" tabindex="-1" data-autofocus data-large-title>${title}</h1>`;

/** A compact round icon button for the bar's right side. */
export const barButton = ({ href, label, iconSvg }) =>
  html`<a class="nav-bar-button" href="${href}" aria-label="${label}">${iconSvg}</a>`;

/**
 * The bar of a pushed screen. `fallback`: where Back goes when there is no history (deep link).
 * `always`: show the title from the start (settings-like screens) instead of after the heading scrolls away.
 * `dark`: light text on the dark reading screens. `overlay`: floats transparent over a full-bleed cover until
 * the page heading scrolls under it. `extra`: markup appended inside (e.g. reading progress).
 * `side`: a button at the right end (the heart).
 */
export function detailBar({ fallback = "/", title = "", always = false, dark = false, overlay = false, extra = "", side = "" }) {
  const label = backLabel(fallback);
  return html`
    <header class="topbar detail-bar${dark ? " detail-bar--dark" : ""}${overlay ? " detail-bar--overlay" : ""}${always ? " has-title" : ""}" data-detail-bar>
      <a class="nav-back" href="#${fallback}" data-nav-back aria-label="${t("Back: {label}", { label })}">${CHEVRON}<span class="nav-back-label" data-label="${label}">${label}</span></a>
      <p class="detail-title" ${always ? "" : html`aria-hidden="true"`}>${title}</p>
      <span class="detail-side">${side}</span>
      ${extra}
    </header>`;
}

/** Scroll behaviour of every bar on the screen. Returns a cleanup function. */
export function connectBars(root) {
  const offs = [];
  const watch = (scroller, update) => {
    if (!scroller) return;
    scroller.addEventListener("scroll", update, { passive: true });
    offs.push(() => scroller.removeEventListener("scroll", update));
    requestAnimationFrame(update);
  };
  for (const bar of root.querySelectorAll("[data-nav-bar]")) {
    const scroller = bar.closest("[data-scroll]");
    const title = scroller?.querySelector("[data-large-title]");
    if (!title) continue;
    watch(scroller, () => {
      // Never at the very top: a short title (phones up to 375 px wide) already ends inside the bar's height.
      bar.classList.toggle("is-collapsed", scroller.scrollTop > 2 && title.getBoundingClientRect().bottom <= bar.getBoundingClientRect().bottom + 2);
    });
  }
  for (const bar of root.querySelectorAll("[data-detail-bar]")) {
    const scroller = root.querySelector("[data-scroll]");
    const heading = scroller?.querySelector("h1");
    const fixedTitle = bar.classList.contains("has-title");
    const label = bar.querySelector(".nav-back-label");
    let fitted = null;
    // iOS: a back label that doesn't fit beside the title becomes "Back".
    const fit = () => {
      const titled = bar.classList.contains("has-title");
      if (titled === fitted) return;
      fitted = titled;
      label.textContent = label.dataset.label;
      if (label.scrollWidth > label.clientWidth + 1) label.textContent = t("Back");
    };
    watch(scroller, () => {
      bar.classList.toggle("is-scrolled", scroller.scrollTop > 2);
      if (!fixedTitle && heading) {
        bar.classList.toggle("has-title", heading.getBoundingClientRect().bottom <= bar.getBoundingClientRect().bottom);
      }
      fit();
    });
    if (!scroller) fit();
  }
  return () => offs.forEach(off => off());
}
