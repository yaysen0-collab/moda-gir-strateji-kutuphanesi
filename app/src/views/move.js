// Full-screen movement tape (the "move" action): the same calm cassette scene as a focus
// session, with the squat figure in place of the deck and a countdown underneath.
// Reached from a strategy's "Dene"; the countdown starts on arrival. Leaving ejects the tape;
// finishing it marks the strategy as tried and shows its card (views/done.js).
import { html } from "../html.js";
import { t } from "../i18n.js";
import { bySlug } from "../content.js";
import { formatClock } from "../timer.js";
import { markDone } from "../store.js";
import { showSegments } from "../segments.js";
import { haptic, keepAwake } from "../device.js";
import { SQUAT_FIGURE, currentMove, ejectMove, moveLength, moveRemaining, pauseMove, resumeMove, startMove } from "../move.js";
import { notFoundView } from "./not-found.js";

const RUNNING_LINE = t("Squat down and stand up at the figure's calm pace. Don't hold your breath; just move with the rhythm.");
const PAUSED_LINE = t("Tape paused. Continue when you're ready.");

export function moveView(slug) {
  const item = bySlug.get(slug);
  const action = item?.steps.try.actions.find(a => a.type === "move");
  if (!action) return notFoundView();
  const run = currentMove(slug) ?? startMove(slug, action.seconds);
  const back = `#/strateji/${item.slug}/4`;

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="focus-screen move-screen" data-state="running">
        <header class="focus-top">
          <p class="label">${item.title}</p>
          <p class="focus-length">${moveLength(action)}</p>
          <a class="icon-button focus-close" href="${back}" aria-label="${t("Eject the tape and return to the strategy")}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
          </a>
        </header>

        <div class="move-scene">${SQUAT_FIGURE}</div>

        <div class="timer" role="timer" aria-label="${t("Time left on the movement tape")}">
          <p class="visually-hidden" data-clock tabindex="-1" data-autofocus></p>
          <div class="run-digits" data-digits></div>
          <div class="tape-progress" aria-hidden="true"><i data-bar></i></div>
          <p class="ritual-line" data-line>${RUNNING_LINE}</p>
        </div>

        <div class="focus-controls single">
          <button type="button" class="button primary big" data-toggle>${t("Pause")}</button>
        </div>
      </div>`,

    mount(root, app) {
      const screen = root.querySelector(".move-screen");
      const clock = root.querySelector("[data-clock]");
      const digits = root.querySelector("[data-digits]");
      const bar = root.querySelector("[data-bar]");
      const line = root.querySelector("[data-line]");
      const toggle = root.querySelector("[data-toggle]");
      const total = action.seconds * 1000;

      const show = state => {
        screen.dataset.state = state;
        toggle.textContent = state === "running" ? t("Pause") : t("Resume");
        line.textContent = state === "running" ? RUNNING_LINE : PAUSED_LINE;
        keepAwake(state === "running");
      };
      const paint = () => {
        const left = moveRemaining(currentMove(slug));
        const text = formatClock(left);
        if (clock.textContent !== text) {
          clock.textContent = text;
          showSegments(digits, text);
        }
        bar.style.transform = `scaleX(${1 - left / total})`;
        return left;
      };
      const tick = () => {
        const live = currentMove(slug);
        if (!live || live.pausedRemaining != null) return;
        if (paint() > 0) return;
        clearInterval(interval);
        markDone(item.id, true);
        haptic("success");
        app.navigate(`/tamam/${item.slug}`, { replace: true });
      };

      show(run.pausedRemaining != null ? "paused" : "running");
      paint(); // no haptic here: the tap that opened the scene already gave one
      const interval = setInterval(tick, 250);
      const onVisible = () => { if (document.visibilityState === "visible") tick(); };
      document.addEventListener("visibilitychange", onVisible);

      toggle.addEventListener("click", () => {
        if (screen.dataset.state === "running") { pauseMove(); show("paused"); }
        else { resumeMove(); show("running"); }
        paint();
        haptic();
      });

      return () => {
        clearInterval(interval);
        document.removeEventListener("visibilitychange", onVisible);
        keepAwake(false);
        ejectMove(slug);
      };
    },
  };
}
