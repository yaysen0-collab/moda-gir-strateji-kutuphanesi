// The month calendar of the "Pushing my limits" series (#/seri/takvim): the days that were closed, by date.
// Tapping one shows what was done that day. Days without an entry stay plain: a missed day is no failure.
import { ask } from "./ask.js";
import { haptic } from "./device.js";
import { seriesNow } from "./filming.js";
import { html, raw } from "./html.js";
import { LOCALE, lang } from "./i18n.js";
import { L, askOf, closedDays, pushOf } from "./series.js";

const FIRST_WEEKDAY = lang === "en" ? 0 : 1; // Sunday or Monday
const FEEL = {
  easy: L({ tr: "Rahat geçti", en: "Felt easy", es: "Fue fácil" }),
  hard: L({ tr: "Zorladı ama yaptım", en: "Hard, but I did it", es: "Costó, pero lo hice" }),
  done: L({ tr: "Yaptım", en: "I did it", es: "Lo hice" }),
  rest: L({ tr: "Dinlenme günü", en: "Rest day", es: "Día de descanso" }),
};

const format = (date, options) => date.toLocaleDateString(LOCALE, options);
const monthOf = (time, shift = 0) => { const d = new Date(time); return new Date(d.getFullYear(), d.getMonth() + shift, 1); };
const entriesOn = date => closedDays().filter(e => new Date(e.at).toDateString() === date.toDateString());

const arrow = (step, label, path, off) => html`
  <button type="button" class="scal-arrow" data-month="${step}" aria-label="${label}" ${off ? raw("disabled") : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;

/** One month. `month`: its first day. */
function monthHtml(month) {
  const now = new Date(seriesNow());
  const first = Math.min(now.getTime(), ...closedDays().map(e => e.at));
  const cells = [];
  for (let i = 0; i < 7; i++) {
    // 4 January 1970 was a Sunday.
    cells.push(html`<small aria-hidden="true">${format(new Date(1970, 0, 4 + FIRST_WEEKDAY + i), { weekday: "narrow" })}</small>`);
  }
  for (let i = (month.getDay() - FIRST_WEEKDAY + 7) % 7; i > 0; i--) cells.push(html`<i></i>`);
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= length; d++) {
    const date = new Date(month.getFullYear(), month.getMonth(), d);
    const entries = entriesOn(date);
    const state = `${entries.length ? (entries.some(e => e.feel !== "rest") ? " is-done" : " is-rest") : ""}${date.toDateString() === now.toDateString() ? " is-today" : ""}`;
    cells.push(entries.length
      ? html`<button type="button" class="scal-day${state}" data-date="${d}" aria-label="${format(date, { day: "numeric", month: "long" })}"><span>${d}</span></button>`
      : html`<span class="scal-day${state}"><span>${d}</span></span>`);
  }
  return html`
    <div class="scal-head">
      ${arrow(-1, L({ tr: "Önceki ay", en: "Previous month", es: "Mes anterior" }), "M15 5l-7 7 7 7", month <= monthOf(first))}
      <strong aria-live="polite">${format(month, { month: "long", year: "numeric" })}</strong>
      ${arrow(1, L({ tr: "Sonraki ay", en: "Next month", es: "Mes siguiente" }), "M9 5l7 7-7 7", month >= monthOf(now))}
    </div>
    <div class="scal-grid">${cells}</div>`;
}

/** What was done on one day. */
const entryHtml = entry => html`
  <div class="scal-entry">
    <p class="scal-entry-day">${L({ tr: "Gün {d}", en: "Day {d}", es: "Día {d}" }).replace("{d}", entry.day)}</p>
    ${entry.feel === "rest" ? "" : html`<p class="scal-entry-goal">${entry.goal || pushOf(entry.day, entry)}</p>`}
    <p class="scal-entry-feel">${entry.minutes ? `${entry.minutes} ${L({ tr: "dk", en: "min", es: "min" })} · ` : ""}${FEEL[entry.feel] ?? ""}</p>
    ${entry.answer ? html`<p class="scal-entry-answer"><small>${askOf(entry.day, entry)}</small>${entry.answer}</p>` : ""}
  </div>`;

export const calendar = () => html`<section class="scal" data-calendar>${monthHtml(monthOf(seriesNow()))}</section>`;

export function mountCalendar(root) {
  const box = root.querySelector("[data-calendar]");
  let month = monthOf(seriesNow());
  box?.addEventListener("click", event => {
    const step = event.target.closest("[data-month]")?.dataset.month;
    const day = event.target.closest("[data-date]")?.dataset.date;
    if (step) {
      month = monthOf(month, Number(step));
      box.innerHTML = String(monthHtml(month));
      box.querySelector(`[data-month="${step}"]:not(:disabled)`)?.focus({ preventScroll: true });
      haptic();
    } else if (day) {
      const date = new Date(month.getFullYear(), month.getMonth(), Number(day));
      haptic();
      ask({
        title: format(date, { day: "numeric", month: "long" }),
        body: entriesOn(date).map(entryHtml),
        no: L({ tr: "Kapat", en: "Close", es: "Cerrar" }),
      });
    }
  });
}
