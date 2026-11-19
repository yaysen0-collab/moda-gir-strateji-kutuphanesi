// Full-screen focus point (the "gaze" action): the whole screen goes deep purple, with only a
// lime ring breathing slowly around a still point of light in the centre. No text, no numbers;
// a faint "× Çık" in the corner, ESC or the Android back button closes it.
// The screen is kept awake while it is open and allowed to sleep again when it closes.
import { html } from "./html.js";
import { keepAwake, setBackHandler } from "./device.js";

let open = null; // { layer, returnFocus, onKey }

export const isGazeOpen = () => Boolean(open);

export function openGaze() {
  if (open) return;
  const layer = document.createElement("div");
  layer.className = "gaze";
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-modal", "true");
  layer.setAttribute("aria-label", "Odak noktası. Yalnızca ortadaki noktaya bak.");
  layer.innerHTML = String(html`
    <button type="button" class="gaze-exit" data-gaze-exit aria-label="Odak noktasından çık">× Çık</button>
    <div class="gaze-stage" aria-hidden="true">
      <!-- The ring is its own layer: only transform/opacity animate, no repaint per frame. -->
      <svg class="gaze-ring" viewBox="0 0 200 200"><circle cx="100" cy="100" r="96" /></svg>
      <svg class="gaze-point" viewBox="0 0 200 200">
        <defs><radialGradient id="gaze-glow"><stop offset="0" stop-color="#bef264" stop-opacity=".55" /><stop offset="1" stop-color="#bef264" stop-opacity="0" /></radialGradient></defs>
        <circle cx="100" cy="100" r="22" fill="url(#gaze-glow)" />
        <circle cx="100" cy="100" r="4.5" fill="#f7fee7" />
      </svg>
    </div>`);

  const onKey = event => { if (event.key === "Escape") closeGaze(); };
  open = { layer, returnFocus: document.activeElement, onKey };
  document.body.append(layer);
  document.body.classList.add("gaze-open");
  document.querySelector(".app")?.setAttribute("inert", ""); // the page underneath is out of reach
  layer.querySelector("[data-gaze-exit]").addEventListener("click", closeGaze);
  document.addEventListener("keydown", onKey);
  setBackHandler(() => { closeGaze(); return true; });
  keepAwake(true);
  layer.querySelector("[data-gaze-exit]").focus({ preventScroll: true });
}

export function closeGaze() {
  if (!open) return;
  const { layer, returnFocus, onKey } = open;
  open = null;
  document.removeEventListener("keydown", onKey);
  setBackHandler(null);
  keepAwake(false);
  layer.remove();
  document.body.classList.remove("gaze-open");
  document.querySelector(".app")?.removeAttribute("inert");
  // Back to whatever opened it; a tap does not always focus the button, so fall back to the "Dene" button.
  const target = returnFocus?.isConnected && returnFocus !== document.body ? returnFocus : document.querySelector("[data-gaze-open]");
  target?.focus({ preventScroll: true });
}
