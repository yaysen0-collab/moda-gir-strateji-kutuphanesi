// "We ask people how they focus, one by one": how many people were written to, as on the site's home page.
// The numbers below are bundled; the live ones come from the tracking sheet's Apps Script (tools/outreach-totals.gs),
// which returns { sent, yes, no } and nothing else. Google sees the request: the privacy text says so
// (app-info.js, build-web-pages.py, public/gizlilik.html); change them together. Same address as OUTREACH_URL
// in assets/js/settings.js, and index.html's connect-src allows it.
import { html } from "./html.js";
import { LOCALE, t } from "./i18n.js";
import { readCache, remoteEnabled, writeCache } from "./remote-content.js";

const URL_TOTALS = "https://script.google.com/macros/s/AKfycby6kFs7oLtJ0JhM1ATV3h3Bw_xbNjm8vrrfqxKxvy9Hoa7umUlBsxxhOSvlh2m9mJWW/exec";
const BUNDLED = { sent: 279, yes: 14, no: 68 };
const KEYS = Object.keys(BUNDLED);
const NAME = "outreach";
const RECHECK_MS = 30 * 60_000;
const COUNT_MS = 1100;

const usable = data => Boolean(data) && KEYS.every(key => Number.isInteger(data[key]) && data[key] >= 0);
const show = value => value.toLocaleString(LOCALE);

let totals = readCache(NAME, BUNDLED, usable) ?? BUNDLED;
let checkedAt = -Infinity;
let counted = false; // the numbers run up once per launch, not on every return to the home screen

/** The latest totals, or null when there is nothing newer. Never rejects. */
async function refresh() {
  if (!remoteEnabled || Date.now() - checkedAt < RECHECK_MS) return null;
  checkedAt = Date.now();
  try {
    const answer = await fetch(URL_TOTALS, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout?.(10_000) });
    const live = await answer.json();
    if (!usable(live)) return null;
    totals = Object.fromEntries(KEYS.map(key => [key, live[key]]));
    writeCache(NAME, BUNDLED, totals);
    return totals;
  } catch {
    return null; // offline: the last known numbers stay
  }
}

export function outreachBlock() {
  const label = { sent: t("people emailed"), yes: t("positive"), no: t("declined or no result") };
  return html`
    <section class="station-section outreach" data-outreach>
      <h2>${t("We ask people how they focus, one by one")}</h2>
      <ul>${KEYS.map(key => html`<li><strong data-total="${key}">${show(totals[key])}</strong><span>${label[key]}</span></li>`)}</ul>
    </section>`;
}

/** Counts up when the block is first seen and puts in newer numbers when they arrive. Returns a cleanup. */
export function mountOutreach(root) {
  const block = root.querySelector("[data-outreach]");
  if (!block) return () => {};
  const figures = [...block.querySelectorAll("[data-total]")];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let frame = 0;
  let gone = false;

  const run = from => {
    cancelAnimationFrame(frame);
    const begin = performance.now();
    const step = now => {
      const part = still ? 1 : Math.min(1, Math.max(0, now - begin) / COUNT_MS);
      const eased = 1 - (1 - part) ** 3;
      for (const figure of figures) {
        const key = figure.dataset.total;
        figure.textContent = show(Math.round(from[key] + (totals[key] - from[key]) * eased));
      }
      if (part < 1) frame = requestAnimationFrame(step);
    };
    step(begin);
  };

  const seen = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    if (!counted && !document.querySelector(".welcome")) run({ sent: 0, yes: 0, no: 0 });
    counted = true;
  }, { threshold: .5 });
  seen.observe(block);

  const before = totals;
  refresh().then(live => {
    if (live && !gone && KEYS.some(key => live[key] !== before[key])) run(before);
  });
  return () => { gone = true; cancelAnimationFrame(frame); seen.disconnect(); };
}
