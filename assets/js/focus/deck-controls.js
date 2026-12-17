// Copy of app/src/deck-controls.js (written by build-web-pages.py, do not edit).
// The deck's moving parts: five keys that press, two knobs that turn and the two VU meters that follow them.
// Shared by the app (cassette.js) and the website (assets/js/site.js; copied by build-web-pages.py with
// styles/deck-controls.css), so nothing app-only may be imported here.
// The photo (deck.webp / kaset-deck-bos.jpg) has its needles and knob marks removed; they are drawn here, in the
// photo's own coordinates (1536×1024). The deck element carries data-deck and data-state="open|loaded|playing".

const W = 1536, H = 1024;
const KEYS = [["back", 1087, 66], ["stop", 1158, 68], ["play", 1229, 68], ["forward", 1302, 68], ["pause", 1373, 69]];
const KEY_EDGES = [1040, 1155, 1227, 1299, 1371, 1490]; // wider than the keys: a finger is bigger than a key
const KNOBS = [[170, 574.3], [310.8, 574.3]];
const METERS = [[112, 195], [289, 372.5]]; // [glass left, needle pivot]; the pivot sits below the glass

/** Left and right level, 0–1. They survive a redraw of the page; 0.5 = knob straight up, needle in the middle. */
export const levels = [0.5, 0.5];

const pct = (value, of) => `${+((value / of) * 100).toFixed(3)}%`;
const box = (x, y, w, h) => `left:${pct(x, W)};top:${pct(y, H)};width:${pct(w, W)};height:${pct(h, H)}`;
const knobAngle = level => (level - 0.5) * 300;
const needleAngle = level => -40 + Math.max(0, Math.min(1.04, level)) * 80;

/** Needles, knob marks and the pressed look of the keys. Decoration only: every deck has it. */
export function deckArt() {
  const keys = KEYS.map(([name, x, w]) =>
    `<i data-key-art="${name}" style="${box(x, 497, w, 67)};--w:${pct(W, w)};--x:${pct(x, W - w)};--y:${pct(497, H - 67)};--h:${pct(H, 67)}"></i>`).join("");
  const meters = METERS.map(([x, pivot], i) =>
    `<svg x="${x}" y="360" width="162" height="104.5" viewBox="${x} 360 162 104.5"><g transform="translate(${pivot} 489)"><path class="deck-needle" d="M0 0V-97" style="transform:rotate(${needleAngle(levels[i])}deg)"/></g></svg>`).join("");
  const marks = KNOBS.map(([x, y], i) =>
    `<g transform="translate(${x} ${y})"><path class="deck-mark" d="M0-19.5V-35" style="transform:rotate(${knobAngle(levels[i])}deg)"/></g>`).join("");
  return `<span class="deck-art" aria-hidden="true">${keys}<svg class="deck-dials" viewBox="0 0 ${W} ${H}" focusable="false">${meters}${marks}</svg></span>`;
}

const SPEAKER = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="deck-mute-on" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="deck-mute-off" d="m16 9.5 5 5M21 9.5l-5 5"/></svg>';

/** Sound on / off. `words`: { mute, unmute }. Also used outside a deck (the app's timer) with its own `className`. */
export function muteButton(words, muted, className = "deck-mute") {
  return `<button type="button" class="${className}" data-deck-mute data-mute="${words.mute}" data-unmute="${words.unmute}" data-muted="${muted}" aria-label="${muted ? words.unmute : words.mute}" title="${muted ? words.unmute : words.mute}">${SPEAKER}</button>`;
}

export function showMuted(muted) {
  document.querySelectorAll("[data-deck-mute]").forEach(button => {
    button.dataset.muted = String(muted);
    button.title = muted ? button.dataset.unmute : button.dataset.mute;
    button.setAttribute("aria-label", button.title);
  });
}

/** The touchable layer. `words`: { back, stop, play, forward, pause, left, right } */
export function deckHits(words) {
  const keys = KEYS.map(([name], i) =>
    `<button type="button" class="deck-hit deck-key" data-key="${name}" aria-label="${words[name]}" title="${words[name]}" style="${box(KEY_EDGES[i], 455, KEY_EDGES[i + 1] - KEY_EDGES[i], 165)}"></button>`).join("");
  const knobs = KNOBS.map(([x, y], i) =>
    `<span class="deck-hit deck-knob" data-knob="${i}" role="slider" tabindex="0" aria-label="${words[i ? "right" : "left"]}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(levels[i] * 100)}" style="${box(x - 70, y - 76, 140, 152)}"></span>`).join("");
  return knobs + keys;
}

/** A short mechanical click; `deep` for the keys, light for the knob's notches. */
export function clickSound(ctx, deep) {
  if (!ctx) return;
  if (ctx.state !== "running") ctx.resume().catch(() => {});
  const at = ctx.currentTime + 0.005;
  const tone = (type, from, to, length, level) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
  };
  if (deep) {
    tone("triangle", 1700, 900, 0.014, 0.2);
    tone("sine", 160, 70, 0.07, 0.35);
  } else {
    tone("triangle", 2600, 1500, 0.008, 0.06);
  }
}

const decks = () => document.querySelectorAll("[data-deck]");
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function showLevels(deck, shown = levels) {
  deck.querySelectorAll(".deck-needle").forEach((needle, i) => { needle.style.transform = `rotate(${needleAngle(shown[i])}deg)`; });
}

function setLevel(i, value) {
  const before = levels[i];
  levels[i] = Math.max(0, Math.min(1, value));
  decks().forEach(deck => {
    const mark = deck.querySelectorAll(".deck-mark")[i];
    if (mark) mark.style.transform = `rotate(${knobAngle(levels[i])}deg)`;
    deck.querySelector(`[data-knob="${i}"]`)?.setAttribute("aria-valuenow", Math.round(levels[i] * 100));
    showLevels(deck);
  });
  return Math.round(before * 12) !== Math.round(levels[i] * 12); // a notch was passed
}

/**
 * Connects every deck on the page, now and after redraws (one set of listeners on the document).
 * onInsert(deck) / onEject(deck): the cassette goes in or out, the host then sets data-state itself;
 * onTransport(action, deck): "play" | "pause" | "stop" | "back" | "forward"; onClick(deep): feel and sound; onLevel(): knob moved;
 * onMute(): the speaker button; meter(): the music's strength per side for the needles, or null.
 */
export function wireDecks({ onInsert, onEject, onTransport = () => {}, onClick = () => {}, onLevel = () => {}, onMute = () => {}, meter = () => null }) {
  const deckOf = element => element.closest("[data-deck]");
  const press = (deck, name) => deck.querySelectorAll("[data-key-art]").forEach(art => art.classList.toggle("is-down", art.dataset.keyArt === name));

  let unwind = 0;
  const wind = (deck, name) => {
    if (deck.dataset.state === "open") return;
    clearTimeout(unwind);
    deck.dataset.wind = name;
  };
  const endWind = deck => { clearTimeout(unwind); unwind = setTimeout(() => { delete deck.dataset.wind; }, 650); };

  const run = (deck, name) => {
    const state = deck.dataset.state;
    if (state === "open") {
      if (name === "play") onInsert(deck);
      return;
    }
    if (name === "stop" && state !== "playing") { onEject(deck); return; } // a second press on ■ opens the door
    if (name === "back" || name === "forward") { onTransport(name, deck); return; }
    const playing = name === "play" || (name === "pause" && state !== "playing");
    if (name === "play" && state === "playing") return;
    deck.dataset.state = playing ? "playing" : "loaded";
    if (!playing) showLevels(deck);
    onTransport(playing ? "play" : name, deck);
  };

  let held = null; // { deck, pointer, name } or { knob, pointer, x, y, cx, cy }
  const keyAt = (event, deck) => {
    const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-key]");
    return hit && deck.contains(hit) ? hit.dataset.key : null;
  };
  const hold = (deck, name) => {
    press(deck, name);
    if (name === "back" || name === "forward") wind(deck, name);
    else if (deck.dataset.wind) endWind(deck);
  };

  document.addEventListener("pointerdown", event => {
    const hit = event.target.closest?.(".deck-hit");
    if (!hit || held || event.button) return;
    const deck = deckOf(hit);
    if (hit.dataset.key) {
      held = { deck, pointer: event.pointerId, name: hit.dataset.key };
      hold(deck, held.name);
      onClick(true);
    } else {
      const rect = hit.getBoundingClientRect();
      held = { deck, pointer: event.pointerId, knob: Number(hit.dataset.knob), x: event.clientX, y: event.clientY, cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2 };
      deck.classList.add("is-turning");
    }
    hit.setPointerCapture?.(event.pointerId);
  });

  document.addEventListener("pointermove", event => {
    if (!held || event.pointerId !== held.pointer) return;
    if (held.knob === undefined) {
      const name = keyAt(event, held.deck); // sliding to the neighbouring key moves the press
      if (name !== held.name) { held.name = name; hold(held.deck, name); }
      return;
    }
    // Round the knob: turns with the finger. Straight out from its middle: right and up turn it up.
    const dx = event.clientX - held.x, dy = event.clientY - held.y;
    const rx = event.clientX - held.cx, ry = event.clientY - held.cy, r = Math.hypot(rx, ry);
    let turn;
    if (r < 5) turn = (dx - dy) * 1.5;
    else {
      const out = (dx * rx + dy * ry) / r;
      const round = (rx * dy - ry * dx) / r;
      turn = (round / Math.max(r, 16)) * (180 / Math.PI) + out * ((rx - ry) / r) * 1.5;
    }
    held.x = event.clientX;
    held.y = event.clientY;
    if (setLevel(held.knob, levels[held.knob] + turn / 300)) onClick(false);
    onLevel();
  });

  const release = event => {
    if (!held || event.pointerId !== held.pointer) return;
    const { deck, name, knob } = held;
    held = null;
    deck.classList.remove("is-turning");
    if (knob !== undefined) return;
    press(deck, null);
    if (deck.dataset.wind) endWind(deck);
    if (name && event.type === "pointerup") run(deck, name);
  };
  document.addEventListener("pointerup", release);
  document.addEventListener("pointercancel", release);

  // The deck around the controls is itself one big "insert / eject" target: their clicks must not reach it.
  document.addEventListener("click", event => {
    if (event.target.closest?.("[data-deck-mute]")) {
      event.stopPropagation();
      onMute();
      return;
    }
    const hit = event.target.closest?.(".deck-hit");
    if (!hit) return;
    event.stopPropagation();
    event.preventDefault();
    if (event.detail || !hit.dataset.key) return; // pointer: handled above. Keyboard and VoiceOver arrive here.
    const deck = deckOf(hit), name = hit.dataset.key;
    onClick(true);
    hold(deck, name);
    setTimeout(() => press(deck, null), 160);
    if (deck.dataset.wind) endWind(deck);
    run(deck, name);
  }, true);

  document.addEventListener("keydown", event => {
    const knob = event.target.closest?.("[data-knob]");
    const step = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05 }[event.key];
    if (!knob || !step) return;
    event.preventDefault();
    setLevel(Number(knob.dataset.knob), levels[Number(knob.dataset.knob)] + step);
    onClick(false);
    onLevel();
  });

  // While a tape plays the needles follow its music around the level their knob is set to (without sound they
  // swing by themselves); only on a deck in sight.
  const swing = [0.8, 0.8];
  setInterval(() => {
    if (document.hidden || still()) return;
    const now = performance.now() / 1000;
    const heard = meter();
    decks().forEach(deck => {
      if (deck.dataset.state !== "playing") return;
      const rect = deck.getBoundingClientRect();
      if (!rect.height || rect.bottom < 0 || rect.top > innerHeight) return;
      showLevels(deck, levels.map((level, i) => {
        const beat = Math.max(0, Math.sin(now * 5.2 + i * 0.5)) * 0.26;
        swing[i] += ((heard ? heard[i] : 0.72 + beat + Math.random() * 0.3) - swing[i]) * 0.6;
        return level * swing[i];
      }));
    });
  }, 150);
}
