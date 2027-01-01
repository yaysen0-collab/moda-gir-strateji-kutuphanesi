// The week's tape: #/kaset (this week), #/kaset/<weeks ago>, #/kaset/<the week's Monday, YYYY-MM-DD> (the Sunday
// notice) and #/kaset/ornek (an example, also shown while this week is still blank).
// The same layout as the end of a focus session (views/focus.js resultView).
import { html, raw } from "../html.js";
import { lang, t } from "../i18n.js";
import { askNotifications, haptic } from "../device.js";
import { back } from "../nav.js";
import { connectShare } from "../share-card.js";
import { getState, setSetting } from "../store.js";
import { bestDay, drawWeekCard, duration, oldestWeek, sampleWeek, syncWeekNotice, weekFacts, weekOf, weekRange, weeksSince } from "../week.js";

const NOTICE = {
  on: () => t("✓ On · Sunday at 19:00, in weeks you focused."),
  off: () => "",
  denied: () => t("Notifications are off. You can turn them on in Settings › Taped In › Notifications."),
  error: () => t("Couldn't turn it on. Check your connection and try again."),
  web: () => t("Reminders work in the Taped In iPhone app."),
};

export function weekView(asked = "0") {
  const oldest = oldestWeek();
  const ago = Math.min(asked === "ornek" ? 0 : asked.includes("-") ? weeksSince(asked) : Number(asked), oldest);
  const own = weekOf(ago);
  const sample = asked === "ornek" || (!own.minutes && ago === 0);
  const week = sample ? sampleWeek() : own;
  const before = weekOf(ago + 1);
  const more = !sample && ago + 1 <= oldest && before.minutes ? week.minutes - before.minutes : 0;
  const name = sample ? t("Example") : ago === 0 ? t("This week") : ago === 1 ? t("Last week") : weekRange(week);
  const step = (to, text, on) => (on ? html`<a class="done-link" href="#/kaset${to ? `/${to}` : ""}" data-replace>${text}</a>` : html`<span class="done-link is-off" aria-hidden="true">${text}</span>`);
  const notice = getState().settings.weekNotice;

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="focus-screen focus-done week-screen">
        <header class="week-head">
          <button type="button" class="mag-icon" data-close aria-label="${t("Close")}">${raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>')}</button>
          <h1 class="week-title" tabindex="-1" data-autofocus>${t("The week's tape")} <small>${name}</small></h1>
        </header>
        ${week.minutes ? html`
          <canvas class="done-card" data-card aria-hidden="true"></canvas>
          <p class="visually-hidden">${weekRange(week)}. ${duration(week.minutes)}. ${bestDay(week)}. ${weekFacts(week)}</p>` : html`
          <div class="week-empty"><p>${t("Nothing was recorded this week.")}</p></div>`}
        ${sample ? html`<p class="done-line">${own.minutes ? t("This is an example of a full week.") : t("This is an example. Your first focus session starts your own tape.")}</p>`
          : more > 0 ? html`<p class="done-line">${t("{time} more than the week before.", { time: duration(more) })}</p>` : ""}
        <div class="done-actions">
          ${sample ? (own.minutes ? html`<a class="button primary big" href="#/kaset" data-replace>${t("Back to my tape")}</a>` : html`<a class="button primary big" href="#/stratejiler">${t("Explore strategies")}</a>`)
            : week.minutes ? html`<button type="button" class="button primary big" data-share disabled>${t("Share")}</button>` : ""}
          <label class="week-notice"><span>${t("Tell me on Sunday evening")}</span>
            <input type="checkbox" role="switch" data-notice ${notice ? html`checked` : ""}></label>
          <p class="week-notice-status" role="status" data-notice-status>${NOTICE[notice ? "on" : "off"]()}</p>
          <div class="done-links">
            ${step(ago + 1, t("← Earlier"), ago < oldest)}
            ${!sample && week.activeDays < 3 ? html`<a class="done-link" href="#/kaset/ornek" data-replace>${t("See an example")}</a>` : ""}
            ${step(ago - 1, t("Later →"), ago > 0)}
          </div>
          <p class="done-error" role="status" data-share-status></p>
        </div>
      </div>`,
    mount(root) {
      root.querySelector("[data-close]").addEventListener("click", () => back("/"));

      const box = root.querySelector("[data-notice]");
      const status = root.querySelector("[data-notice-status]");
      box.addEventListener("change", async () => {
        box.disabled = true;
        const answer = box.checked ? await askNotifications() : "off";
        const on = answer === "granted";
        setSetting("weekNotice", on);
        await syncWeekNotice();
        box.disabled = false;
        box.checked = on;
        status.textContent = NOTICE[on ? "on" : answer]();
        if (on) haptic("success");
      });

      const canvas = root.querySelector("[data-card]");
      if (!canvas) return;
      const ready = drawWeekCard(canvas, week);
      const button = root.querySelector("[data-share]");
      if (button) connectShare({
        button, status: root.querySelector("[data-share-status]"), canvas, ready,
        name: lang === "tr" ? "moda-gir-haftanin-kaseti.png" : "taped-in-week.png",
      });
    },
  };
}
