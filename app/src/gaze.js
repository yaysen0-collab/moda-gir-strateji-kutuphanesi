// Full-screen focus point (the "gaze" action): a calm dawn lake fills the screen and a small,
// still point sits on the far horizon, exactly in the centre. Nothing moves; no text, no numbers.
// A faint "× Çık" in the corner, ESC or the Android back button closes it.
// The scene is inline SVG (no image download), drawn so the horizon stays centred on any screen.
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
    <svg class="gaze-scene" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="gz-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#7f97c4" /><stop offset=".55" stop-color="#c9b6d3" /><stop offset=".9" stop-color="#f3d2bb" /><stop offset="1" stop-color="#f8dfc4" />
        </linearGradient>
        <linearGradient id="gz-lake" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#e9cfc4" /><stop offset=".25" stop-color="#a9a6c6" /><stop offset=".7" stop-color="#5d6a96" /><stop offset="1" stop-color="#2f3a5e" />
        </linearGradient>
        <radialGradient id="gz-sun" cx="500" cy="500" r="260" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#fff4e0" stop-opacity=".95" /><stop offset=".35" stop-color="#ffe6c7" stop-opacity=".45" /><stop offset="1" stop-color="#ffe6c7" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="gz-glint" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff4e0" stop-opacity=".75" /><stop offset="1" stop-color="#fff4e0" stop-opacity="0" />
        </linearGradient>
      </defs>
      <rect width="1000" height="500" fill="url(#gz-sky)" />
      <circle cx="500" cy="500" r="260" fill="url(#gz-sun)" />
      <path fill="#a7a9cc" opacity=".75" d="M-200 500 L-60 455 L40 470 L150 420 L250 460 L330 438 L420 478 L470 470 L530 470 L600 480 L690 432 L780 462 L880 418 L990 465 L1080 440 L1200 500 Z" />
      <path fill="#7e86b1" d="M-200 500 L-120 470 L-20 486 L80 455 L190 488 L300 470 L400 496 L600 496 L700 474 L800 490 L910 458 L1020 484 L1200 466 L1200 500 Z" />
      <path fill="#3d4870" d="M-200 500 V452 l14 -26 14 26 12 -40 12 40 16 -30 14 30 12 -48 13 48 15 -24 14 24 12 -34 12 34 14 -18 16 18 20 -14 30 26 40 10 70 4 H300 L330 496 H670 L700 500 H760 l40 -4 60 -10 50 -14 10 -22 14 22 12 -36 13 36 15 -26 13 26 12 -44 12 44 14 -28 14 28 12 -38 14 38 V500 Z" />
      <rect y="500" width="1000" height="500" fill="url(#gz-lake)" />
      <g opacity=".22" transform="matrix(1 0 0 -1 0 1000)">
        <path fill="#7e86b1" d="M-200 500 L-120 470 L-20 486 L80 455 L190 488 L300 470 L400 496 L600 496 L700 474 L800 490 L910 458 L1020 484 L1200 466 L1200 500 Z" />
      </g>
      <path fill="url(#gz-glint)" d="M484 502 H516 Q 532 640 548 780 H452 Q 468 640 484 502 Z" opacity=".38" />
      <g stroke="#fff6ea" stroke-linecap="round" fill="none" opacity=".35">
        <path d="M380 560 H460 M545 548 H620 M300 620 H400 M600 640 H720 M200 720 H330 M660 760 H820" stroke-width="2" />
      </g>
    </svg>
    <svg class="gaze-point" viewBox="0 0 200 200" aria-hidden="true">
      <defs><radialGradient id="gaze-glow"><stop offset="0" stop-color="#ffffff" stop-opacity=".8" /><stop offset="1" stop-color="#ffffff" stop-opacity="0" /></radialGradient></defs>
      <circle cx="100" cy="100" r="26" fill="url(#gaze-glow)" />
      <circle cx="100" cy="100" r="11" fill="none" stroke="#ffffff" stroke-opacity=".85" stroke-width="1.4" />
      <circle cx="100" cy="100" r="4" fill="#2a2350" />
    </svg>`);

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
