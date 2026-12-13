// The Moda Gir cassette deck, the insert/eject interaction and the "Moda Gir" ambience.
// Kept deliberately light for mobile WebViews: one photo, flat layers, and only the cassette
// (transform) and the two reels (transform) ever move.
//   data-state="open"     ejected: the door is open, the cassette lies flat on the floor in front
//   data-state="loaded"   cassette in, reels still
//   data-state="playing"  LED on, reels turning
import { clickSound, deckArt, deckHits, muteButton, wireDecks } from "./deck-controls.js";
import { html, raw } from "./html.js";
import { t } from "./i18n.js";
import { musicTransport, syncMusic, toggleSound } from "./music.js";
import { getState, setSetting } from "./store.js";
import { haptic } from "./device.js";

export const MUTE_WORDS = { mute: t("Sesi kapat"), unmute: t("Sesi aç") };

/** `controls`: the keys and knobs can be used (home and strategy screens); without it the deck is a picture. */
export function deck({ state = "loaded", label = t("Kaset çalar"), controls = false } = {}) {
  return html`
    <div class="deck" data-deck data-state="${state}" role="${controls ? "group" : "img"}" aria-label="${label}">
      ${raw(deckArt())}
      <span class="deck-floor-shadow"></span>
      <span class="cassette">
        <span class="reel reel-left"></span>
        <span class="reel reel-right"></span>
      </span>
      <span class="deck-trim"></span>
      <span class="deck-lid"></span>
      <span class="deck-led"></span>
      ${controls ? raw(deckHits({ back: t("Başa sar"), stop: t("Durdur"), play: t("Çal"), forward: t("İleri sar"), pause: t("Duraklat"), left: t("Sol ses seviyesi"), right: t("Sağ ses seviyesi") }) + muteButton(MUTE_WORDS, getState().settings.sound === false)) : ""}
    </div>`;
}

/** Keys, knobs and needles of every deck, once at launch. ▶ puts the tape in, ■ twice takes it out. */
export function startDecks() {
  wireDecks({
    onInsert: () => setAmbience(true),
    onEject: () => setAmbience(false),
    onTransport: action => {
      if (action === "back" || action === "forward") { musicTransport[action === "back" ? "back" : "next"](); return; }
      paused = action !== "play";
      if (action === "stop") musicTransport.stop();
      syncMusic();
    },
    onLevel: musicTransport.levels,
    onMute: () => { haptic(); toggleSound(); },
    meter: musicTransport.meter,
    onClick: deep => {
      haptic();
      if (getState().settings.sound !== false) clickSound(context(), deep);
    },
  });
}

// ---------------------------------------------------------------- kaset sesi (Web Audio sentezi)
// The recorded sound carried tape hiss, which compression and gain only made more audible.
// So the clicks are synthesised: short tonal transients and a low "seat" thump, shaped with
// envelopes and a gentle low-pass. No noise source anywhere, hence no crackle, and no file.

let audio = null;

function context() {
  const Context = window.AudioContext || window.webkitAudioContext;
  audio ??= Context ? new Context() : null;
  return audio;
}

/** Creates the audio context ahead of time so the first tap plays without delay. */
export function preloadTapeSound() {
  context();
}

/** A bright mechanical click: a triangle wave falling in pitch over a few milliseconds. */
function click(ctx, out, at, { freq, length, level }) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(freq, at);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.55, at + length);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(level, at + 0.0015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

/** A soft low thump: a sine sweeping down, like plastic seating in a slot. */
function thump(ctx, out, at, { from, to, length, level }) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(level, at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

/**
 * Plays the cassette sound unless the user turned sounds off. Call from a tap handler.
 * "insert": the cassette slides in (click), seats (thump), the door shuts (click + thump),
 *           timed to the CSS animation. "eject": the latch releases, the spring pushes it out.
 */
export function playTapeSound(kind = "insert") {
  if (getState().settings.sound === false) return;
  const ctx = context();
  if (!ctx) return;
  // Resume synchronously inside the tap: mobile browsers only allow audio after a gesture.
  if (ctx.state !== "running") ctx.resume().catch(() => {});

  const out = ctx.createBiquadFilter();
  out.type = "lowpass";
  out.frequency.value = 5200;
  const master = ctx.createGain();
  master.gain.value = 0.9;
  out.connect(master).connect(ctx.destination);

  const t = ctx.currentTime + 0.01;
  if (kind === "eject") {
    click(ctx, out, t, { freq: 1700, length: 0.014, level: 0.32 });
    thump(ctx, out, t + 0.004, { from: 150, to: 70, length: 0.09, level: 0.45 });
    click(ctx, out, t + 0.17, { freq: 2600, length: 0.01, level: 0.18 });
  } else {
    click(ctx, out, t, { freq: 2300, length: 0.011, level: 0.22 });
    thump(ctx, out, t + 0.06, { from: 170, to: 60, length: 0.14, level: 0.6 });
    click(ctx, out, t + 0.42, { freq: 1500, length: 0.016, level: 0.3 });
    thump(ctx, out, t + 0.425, { from: 120, to: 50, length: 0.09, level: 0.4 });
  }
}

// ---------------------------------------------------------------- ambiyans (kaset takılı / çıkık)

export const isAmbience = () => Boolean(getState().settings.tapeMode);

let paused = false; // ❚❚ or ■ was pressed with the tape in
export const isDeckPaused = () => paused;
/** data-state of the deck on a screen drawn now. */
export const deckState = () => (!isAmbience() ? "open" : paused ? "loaded" : "playing");

/** Applies the saved ambience without animation (on launch). */
export function applyAmbience() {
  document.body.classList.toggle("ambience", isAmbience());
}

let switching = false; // ignore taps while a switch is still animating

/**
 * Inserts (on) or ejects (off) the cassette: sound + haptic, every deck on screen moves,
 * and the whole app switches between the paper look and the dark "Moda Gir" ambience.
 * Returns false if a switch was already in progress.
 */
export function setAmbience(on) {
  if (switching) return false;
  switching = true;
  setTimeout(() => { switching = false; }, 650);
  setSetting("tapeMode", on);
  paused = false;
  playTapeSound(on ? "insert" : "eject");
  haptic(on ? "success" : "light");
  document.querySelectorAll("[data-ambience-deck] .deck").forEach(el => { el.dataset.state = on ? "playing" : "open"; });
  document.querySelectorAll("[data-ambience-label]").forEach(el => { el.textContent = on ? el.dataset.on : el.dataset.off; el.setAttribute("aria-pressed", String(on)); });

  // In place, at once: the deck animates the cassette itself; no full-screen veil or wait.
  document.body.classList.toggle("ambience", on);
  syncMusic({ delay: 0.8 });
  return true;
}

export function toggleAmbience() {
  return setAmbience(!isAmbience());
}
