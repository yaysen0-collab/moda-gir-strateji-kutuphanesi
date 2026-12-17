// Full-screen focus point (the "gaze" action): a still lake with one lone tree on the far horizon, and a
// small point in the exact centre to rest the eyes on for five minutes. Nothing moves; besides the point
// there is only a small countdown and a × (or ESC). The countdown waits while the app is in the background.
// The photo is cropped so the tree stays in the centre on any screen (source: assets/places/SOURCES.md).
// The screen is kept awake while it is open and allowed to sleep again when it closes.
import { html } from "./html.js";
import { t } from "./i18n.js";
import { haptic, keepAwake } from "./device.js";
import { formatClock } from "./timer.js";
import { showSegments } from "./segments.js";
import lake from "../assets/places/lake-lone-tree.webp";

const GAZE_MS = 5 * 60_000;

let open = null; // { layer, returnFocus, onKey, stop }

export const isGazeOpen = () => Boolean(open);

/** `onDone`: called after the full five minutes, once the scene has closed. */
export function openGaze({ onDone } = {}) {
  if (open) return;
  const layer = document.createElement("div");
  layer.className = "gaze";
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-modal", "true");
  layer.setAttribute("aria-label", t("Focal point. Look only at the point in the middle."));
  layer.innerHTML = String(html`
    <img class="gaze-scene" src="${lake}" alt="">
    <button type="button" class="gaze-exit" data-gaze-exit aria-label="${t("Exit the focal point")}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
    <p class="visually-hidden" role="timer" aria-label="${t("Time left")}" data-gaze-time></p>
    <div class="gaze-clock" data-gaze-clock></div>
    <svg class="gaze-point" viewBox="0 0 200 200" aria-hidden="true">
      <defs><radialGradient id="gaze-glow"><stop offset="0" stop-color="#ffffff" stop-opacity=".8" /><stop offset="1" stop-color="#ffffff" stop-opacity="0" /></radialGradient></defs>
      <circle cx="100" cy="100" r="26" fill="url(#gaze-glow)" />
      <circle cx="100" cy="100" r="11" fill="none" stroke="#ffffff" stroke-opacity=".85" stroke-width="1.4" />
      <circle cx="100" cy="100" r="4" fill="#2a2350" />
    </svg>`);

  const onKey = event => { if (event.key === "Escape") closeGaze(); };

  // Only time spent with the scene on screen counts.
  let left = GAZE_MS, last = Date.now();
  const time = layer.querySelector("[data-gaze-time]");
  const paint = () => {
    const text = formatClock(left);
    if (time.textContent === text) return;
    time.textContent = text;
    showSegments(layer.querySelector("[data-gaze-clock]"), text);
  };
  const count = () => { const now = Date.now(); left = Math.max(0, left - (now - last)); last = now; };
  const tick = () => {
    if (document.visibilityState !== "visible") return;
    count();
    paint();
    if (left) return;
    closeGaze();
    haptic("success");
    onDone?.();
  };
  const onVisibility = () => { if (document.visibilityState === "visible") last = Date.now(); else count(); };
  paint();
  const interval = setInterval(tick, 250);
  document.addEventListener("visibilitychange", onVisibility);
  const stop = () => { clearInterval(interval); document.removeEventListener("visibilitychange", onVisibility); };

  open = { layer, returnFocus: document.activeElement, onKey, stop };
  document.body.append(layer);
  document.body.classList.add("gaze-open");
  document.querySelector(".app")?.setAttribute("inert", ""); // the page underneath is out of reach
  layer.querySelector("[data-gaze-exit]").addEventListener("click", closeGaze);
  document.addEventListener("keydown", onKey);
  keepAwake(true);
  layer.querySelector("[data-gaze-exit]").focus({ preventScroll: true });
}

export function closeGaze() {
  if (!open) return;
  const { layer, returnFocus, onKey, stop } = open;
  open = null;
  stop();
  document.removeEventListener("keydown", onKey);
  keepAwake(false);
  layer.remove();
  document.body.classList.remove("gaze-open");
  document.querySelector(".app")?.removeAttribute("inert");
  // Back to whatever opened it; a tap does not always focus the button, so fall back to the "Dene" button.
  const target = returnFocus?.isConnected && returnFocus !== document.body ? returnFocus : document.querySelector("[data-gaze-open]");
  target?.focus({ preventScroll: true });
}
