// The Moda Gir cassette deck, the insert/eject interaction and the "Moda Gir" ambience.
// Kept deliberately light for mobile WebViews: one photo, flat 2D layers, and only the
// two reels animate (transform on their own GPU layer).
//   data-state="open"     door open, cassette waiting in front of the slot (ejected)
//   data-state="loaded"   cassette in, reels still
//   data-state="playing"  LED on, reels turning
import { html } from "./html.js";
import { getState, setSetting } from "./store.js";
import { haptic } from "./device.js";
import tapeSoundUrl from "./assets/kaset/kaset.mp3";

export function deck({ state = "loaded", label = "Kaset çalar" } = {}) {
  return html`
    <div class="deck" data-state="${state}" role="img" aria-label="${label}">
      <span class="cassette">
        <span class="reel reel-left"></span>
        <span class="reel reel-right"></span>
      </span>
      <span class="deck-trim"></span>
      <span class="deck-lid"></span>
      <span class="deck-led"></span>
    </div>`;
}

let sound = null;

/** Plays the short cassette click unless the user turned sounds off. */
export function playTapeSound() {
  if (getState().settings.sound === false) return;
  sound ??= Object.assign(new Audio(tapeSoundUrl), { preload: "auto" });
  sound.currentTime = 0;
  sound.play().catch(() => {});
}

export function stopTapeSound() {
  sound?.pause();
}

// ---------------------------------------------------------------- ambiyans (kaset takılı / çıkık)

export const isAmbience = () => Boolean(getState().settings.tapeMode);

/** Applies the saved ambience without animation (on launch). */
export function applyAmbience() {
  document.body.classList.toggle("ambience", isAmbience());
}

/**
 * Inserts (on) or ejects (off) the cassette: click sound + haptic, every deck on screen
 * slides, and the whole app switches between the paper look and the dark "Moda Gir" ambience.
 * @param {(dark: boolean) => void} [onChange] e.g. to restyle the system status bar
 */
let switching = false; // ignore taps while a switch is still animating

export function setAmbience(on, onChange) {
  if (switching) return;
  switching = true;
  setTimeout(() => { switching = false; }, 650);
  setSetting("tapeMode", on);
  playTapeSound();
  haptic(on ? "success" : "light");
  document.querySelectorAll("[data-ambience-deck] .deck").forEach(el => { el.dataset.state = on ? "playing" : "open"; });
  document.querySelectorAll("[data-ambience-label]").forEach(el => { el.textContent = on ? el.dataset.on : el.dataset.off; });

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const veil = document.getElementById("veil");
  // Let the cassette reach the slot first, then flash the veil and swap the colours under it.
  setTimeout(() => {
    if (veil && !reduce) {
      veil.dataset.to = on ? "dark" : "light";
      veil.classList.remove("flash");
      void veil.offsetWidth; // restart the animation
      veil.classList.add("flash");
    }
    setTimeout(() => {
      document.body.classList.toggle("ambience", on);
      onChange?.(on);
    }, reduce ? 0 : 190);
  }, reduce ? 0 : (on ? 380 : 0));
}

export function toggleAmbience(onChange) {
  setAmbience(!isAmbience(), onChange);
}
