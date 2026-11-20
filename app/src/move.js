// The "move" action: an inline SVG figure doing a slow squat (about 3 s per rep) inside a
// pulse ring, plus a countdown. No image files; the motion is CSS transforms only
// (see .move-* in styles/app.css) and stands still when reduced motion is on.
import { html, raw } from "./html.js";
import { haptic } from "./device.js";

// The figure is drawn standing, side view facing right. Joints are nested groups so each
// rotation is relative to its parent: ankle → shin → knee → thigh → hip → torso → shoulder → arm.
const SQUAT_FIGURE = raw(`
<svg class="move-figure" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
  <circle class="move-ring" cx="60" cy="62" r="46"/>
  <circle class="move-ring move-ring-late" cx="60" cy="62" r="46"/>
  <line class="move-ground" x1="30" y1="106" x2="90" y2="106"/>
  <g class="move-body">
    <line x1="60" y1="104" x2="70" y2="104"/>
    <g class="move-shin">
      <line x1="60" y1="104" x2="60" y2="80"/>
      <g class="move-thigh">
        <line x1="60" y1="80" x2="60" y2="56"/>
        <g class="move-torso">
          <line x1="60" y1="56" x2="60" y2="31"/>
          <circle class="move-head" cx="60" cy="21" r="7"/>
          <g class="move-arm"><line x1="60" y1="33" x2="60" y2="54"/></g>
        </g>
      </g>
    </g>
  </g>
</svg>`);

const SECONDS_TEXT = seconds => (seconds % 60 ? `${seconds} sn` : `${seconds / 60} dk`);
const clock = ms => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

// One countdown at a time, kept outside the view so an in-place re-render doesn't reset it.
let run = null; // { slug, endAt }

export function moveCard(action, slug) {
  const ms = run?.slug === slug ? run.endAt - Date.now() : action.seconds * 1000;
  const state = run?.slug === slug ? (ms > 0 ? "running" : "done") : "idle";
  return html`
    <div class="try-option try-move" data-move data-state="${state}">
      <div class="move-stage">${SQUAT_FIGURE}</div>
      <p class="move-clock" role="timer" aria-label="Hareket ritminin kalan süresi" data-move-clock>${clock(state === "idle" ? action.seconds * 1000 : ms)}</p>
      <button type="button" class="move-toggle" data-move-toggle aria-pressed="${String(state === "running")}">
        <span class="try-focus-play" aria-hidden="true" data-move-icon>${state === "running" ? "❚❚" : "▶"}</span>
        <span><strong data-move-label>${moveLabel(action, state)}</strong><small data-move-status>${moveStatus(action, state)}</small></span>
      </button>
    </div>`;
}

function moveLabel(action, state) {
  if (state === "running") return "Ritmi durdur";
  if (state === "done") return "Yeniden başlat";
  return action.label;
}

function moveStatus(action, state) {
  if (state === "running") return "Figürle aynı tempoda çömel ve kalk";
  if (state === "done") return "Süre doldu · şimdi kartları doldur";
  return `${SECONDS_TEXT(action.seconds)} · figürün temposunu takip et`;
}

export const moveMeta = action => `${SECONDS_TEXT(action.seconds)} · sakin squat ritmi`;

/** Wires the card; `onDone` runs once when the countdown reaches zero. Returns a cleanup. */
export function mountMove(root, slug, action, { onDone } = {}) {
  const box = root.querySelector("[data-move]");
  if (!box) return { start() {}, cleanup() {} };
  const clockEl = box.querySelector("[data-move-clock]");
  const toggle = box.querySelector("[data-move-toggle]");
  let timer = null;

  const show = state => {
    box.dataset.state = state;
    toggle.setAttribute("aria-pressed", String(state === "running"));
    box.querySelector("[data-move-icon]").textContent = state === "running" ? "❚❚" : "▶";
    box.querySelector("[data-move-label]").textContent = moveLabel(action, state);
    box.querySelector("[data-move-status]").textContent = moveStatus(action, state);
  };
  const tick = () => {
    const left = run.endAt - Date.now();
    clockEl.textContent = clock(left);
    if (left > 0) return;
    clearInterval(timer);
    timer = null;
    show("done");
    haptic("success");
    onDone?.();
  };
  const start = () => {
    run = { slug, endAt: Date.now() + action.seconds * 1000 };
    show("running");
    clockEl.textContent = clock(action.seconds * 1000);
    clearInterval(timer);
    timer = setInterval(tick, 250);
    haptic();
  };
  const stop = () => {
    run = null;
    clearInterval(timer);
    timer = null;
    clockEl.textContent = clock(action.seconds * 1000);
    show("idle");
    haptic();
  };
  toggle.addEventListener("click", () => (box.dataset.state === "running" ? stop() : start()));
  if (box.dataset.state === "running") timer = setInterval(tick, 250);

  return {
    /** For the bottom "Dene" button: starts unless already running. */
    start() { if (box.dataset.state !== "running") start(); },
    cleanup() { clearInterval(timer); },
    box,
  };
}

// Leaving the strategy ends its countdown, so coming back starts fresh; an in-place
// re-render (cleanup, then mount again in the same tick) keeps it running.
let pendingReset = null;

export function holdMove(slug) {
  if (run?.slug === slug) clearTimeout(pendingReset);
}

export function releaseMove(slug) {
  if (run?.slug !== slug) return;
  clearTimeout(pendingReset);
  pendingReset = setTimeout(() => { if (run?.slug === slug) run = null; }, 0);
}
