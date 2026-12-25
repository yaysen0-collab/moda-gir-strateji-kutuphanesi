// Filming mode: lets a TestFlight build record several days of "Pushing my limits" in one go.
// Only builds made with VITE_FILMING=1 have it (the "filming" box of the iOS workflow); App Store builds don't.
// Hold the "Day 1 / 21" title of the road, once the day is closed, to move to the next day. "End filming"
// on the calendar screen brings back the series as it was before the first jump (store.js keeps the copy).
import { getState, update } from "./store.js";

export const FILMING = import.meta.env.VITE_FILMING === "1";
const HOLD_MS = 600;

export const isFilming = () => FILMING && Boolean(getState().filming);

/** The series' clock: the real time, plus the days skipped while filming. */
export function seriesNow() {
  const now = new Date();
  if (isFilming()) now.setDate(now.getDate() + getState().filming.shift);
  return now.getTime();
}

export function nextFilmingDay() {
  update(s => {
    s.filming ??= { shift: 0, series: structuredClone(s.series), seriesPast: structuredClone(s.seriesPast) };
    s.filming.shift += 1;
  });
}

export function endFilming() {
  update(s => {
    if (!s.filming) return;
    s.series = s.filming.series;
    s.seriesPast = s.filming.seriesPast;
    s.filming = null;
  });
}

/** Calls `fn` when `el` is held down. */
export function onHold(el, fn) {
  let timer = 0;
  const stop = () => clearTimeout(timer);
  el.style.cssText += "pointer-events:auto;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:none";
  el.addEventListener("pointerdown", () => { stop(); timer = setTimeout(fn, HOLD_MS); });
  for (const type of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(type, stop);
}
