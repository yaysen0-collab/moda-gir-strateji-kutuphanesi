// Tape Lock Mode and the "you left" card, for the moments a cassette is running
// (a focus session, or a sound from the Dene step).
//
// Shield: a black, full-screen clock without a word on it: a cassette with slowly turning reels and the
// time in seven-segment digits (over the dimmed photo when the session has a place). It can be turned
// sideways, keeps the screen awake, makes the rest of the app inert and opens in two steps, so a reflex
// grab of the phone doesn't drop you back into the app:
//   1. press and hold the lock for HOLD_MS (2.5 s): it fills while the reels rewind, faster and faster
//      (a short tap says so);
//   2. an intention check: "Odakta Kal" (big, lime) returns to the lock, only the small, quiet
//      "Yes, unlock" really opens it.
// It does not block other apps (iOS doesn't allow that): its job is to make the phone dull to look at.
//
// Away card: iOS can't stop anyone from switching apps, so instead of locking we notice. When the
// app comes back after the user left with a cassette running, a calm bottom card names it without
// judging and offers the way back. Short trips (under AWAY_MS) and the Shortcuts round-trip right
// after a start (GRACE_MS) don't count. Screen lock looks the same as leaving to the WebView, so
// the focus timer is never paused by this: putting the phone face down must stay the right move.
import { html, raw } from "./html.js";
import { t } from "./i18n.js";
import { haptic, keepAwake, keptAwake } from "./device.js";
import { TURN_ICON, allowTurn, canRotate, turnScreen } from "./orientation.js";
import { playScene, sceneVideo } from "./scenes.js";
import { showSegments } from "./segments.js";

const HOLD_MS = 2500;
const QUIET_MS = 6000;
const HINT_MS = 2200;
export const AWAY_MS = 8000;
export const GRACE_MS = 20_000;

const CASSETTE = raw(`
<svg class="shield-cassette" viewBox="0 0 168 106" aria-hidden="true" focusable="false">
  <rect x="2" y="2" width="164" height="102" rx="9"/>
  <path d="M14 18h140M34 104l7-19h86l7 19"/>
  <rect x="26" y="30" width="116" height="42" rx="21"/>
  <path d="M65 64h38" opacity=".6"/>
  <g class="shield-reel"><circle cx="49" cy="51" r="14"/><path d="M49 37v7M49 58v7M35 51h7M56 51h7M39.1 41.1l5 5M53.9 55.9l5 5M58.9 41.1l-5 5M44.1 55.9l-5 5"/></g>
  <g class="shield-reel"><circle cx="119" cy="51" r="14"/><path d="M119 37v7M119 58v7M105 51h7M126 51h7M109.1 41.1l5 5M123.9 55.9l5 5M128.9 41.1l-5 5M114.1 55.9l-5 5"/></g>
</svg>`);
const LOCK = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>');

/** The power-on check of a digital clock, only at the very start: every bar lit, then the time. */
const SELF_TEST = "88:88:88";
const SELF_TEST_MS = 650;

let shield = null; // { layer, timer, onKey, release, awakeBefore, keepUpright }

const PAUSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>';
const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>';

/**
 * Opens the lock screen.
 * @param {{ line: () => string | null, photo?: string, scene?: "rain" | "fire", onClose?: (digits: DOMRect) => void, emergency?: { seconds: () => number, paused: () => boolean, toggle: () => void } }} options
 *   `line`: the clock to show ("24:59"), read several times a second; returning null closes the lock.
 *   `photo`: the place the session runs in. `scene`: the moving picture of a focus sound (scenes.js). `onClose` gets where the digits were.
 *   `emergency`: "Acil Durum", where opening the lock ends the session; it also has a pause button.
 */
export function openShield({ line, photo, scene, onClose, emergency }) {
  if (shield) return;
  const layer = document.createElement("div");
  layer.className = photo ? "shield has-place" : "shield";
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-modal", "true");
  layer.setAttribute("aria-label", emergency ? t("Emergency focus") : t("Tape Lock Mode"));
  layer.innerHTML = String(html`
    ${photo ? html`<img class="shield-photo" src="${photo}" alt="">` : ""}
    ${scene ? sceneVideo(scene, "shield-scene") : ""}
    <div class="shield-face">
      ${CASSETTE}
      <p class="visually-hidden" role="timer" data-shield-line></p>
      <div class="shield-digits" data-shield-digits></div>
    </div>
    <div class="shield-actions">
      <p class="shield-hold-hint" role="status" data-shield-hint></p>
      <button type="button" class="shield-unlock" data-shield-unlock aria-label="${emergency ? t("Press and hold to finish") : t("Press and hold to unlock")}">
        <span class="shield-unlock-fill" aria-hidden="true"></span>${LOCK}
      </button>
      ${emergency ? html`<button type="button" class="shield-turn" data-shield-pause></button>` : ""}
      ${canRotate() ? html`<button type="button" class="shield-turn" data-shield-turn aria-label="${t("Turn the screen sideways or upright")}">${raw(TURN_ICON)}</button>` : ""}
    </div>
    <section class="shield-confirm" data-shield-confirm role="alertdialog" aria-modal="true" aria-labelledby="shield-confirm-title" aria-describedby="shield-confirm-text" hidden>
      <h2 id="shield-confirm-title" class="shield-confirm-title" tabindex="-1">${emergency ? t("Finishing up?") : t("You only need to get past the first 30 seconds.")}</h2>
      <p id="shield-confirm-text" class="shield-confirm-text">${emergency ? t("If you're done, great. If not, this may just be the urge to put it off.") : t("Do you really need to leave right now, or is it just the urge to put things off?")}</p>
      <button type="button" class="shield-stay" data-shield-stay>${t("Stay Focused")}</button>
      <button type="button" class="shield-leave" data-shield-leave>${emergency ? t("Yes, finish") : t("Yes, unlock")}</button>
    </section>`);

  const lineEl = layer.querySelector("[data-shield-line]");
  const digits = layer.querySelector("[data-shield-digits]");
  const hint = layer.querySelector("[data-shield-hint]");
  const unlock = layer.querySelector("[data-shield-unlock]");
  const confirmCard = layer.querySelector("[data-shield-confirm]");
  const close = () => {
    const box = digits.getBoundingClientRect();
    closeShield();
    onClose?.(box);
  };

  // Step 2: the intention check. The lock stays until "Yes, unlock".
  const confirming = () => !confirmCard.hidden;
  const askToLeave = () => {
    cancelHold();
    layer.classList.add("is-confirming");
    confirmCard.hidden = false;
    haptic("warning");
    requestAnimationFrame(() => confirmCard.querySelector("[data-shield-stay]").focus({ preventScroll: true }));
  };
  const stay = () => {
    confirmCard.hidden = true;
    layer.classList.remove("is-confirming");
    haptic();
    requestAnimationFrame(() => unlock.focus({ preventScroll: true }));
  };
  confirmCard.querySelector("[data-shield-stay]").addEventListener("click", stay);
  confirmCard.querySelector("[data-shield-leave]").addEventListener("click", close);

  let testing = Boolean(emergency) && emergency.seconds() < 2 && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  const paint = text => {
    lineEl.textContent = text;
    digits.toggleAttribute("data-long", text.length > 6); // with hours: wider, so it may use more of a sideways screen
    if (!testing) showSegments(digits, text);
  };
  if (testing) {
    showSegments(digits, SELF_TEST);
    layer.classList.add("is-testing");
    setTimeout(() => {
      testing = false;
      layer.classList.remove("is-testing");
      paint(line() ?? lineEl.textContent);
    }, SELF_TEST_MS);
  }
  paint(line() ?? "");
  // Read more often than once a second, so no second is ever skipped on screen.
  const timer = setInterval(() => {
    const text = line();
    if (text == null) close();
    else if (text !== lineEl.textContent) paint(text);
  }, 250);

  // The buttons dim after a few quiet seconds; any touch brings them back.
  let quiet = null;
  const wake = () => {
    layer.classList.remove("is-quiet");
    clearTimeout(quiet);
    quiet = setTimeout(() => layer.classList.add("is-quiet"), QUIET_MS);
  };
  layer.addEventListener("pointerdown", wake);
  layer.addEventListener("focusin", wake);
  wake();
  const keepUpright = allowTurn();
  layer.querySelector("[data-shield-turn]")?.addEventListener("click", () => { haptic(); turnScreen(); });

  // "Acil Durum" only: pause and resume. While paused, the reels stand still and the hint says so.
  const pauseButton = layer.querySelector("[data-shield-pause]");
  const showPause = () => {
    const paused = emergency.paused();
    pauseButton.innerHTML = paused ? PLAY_ICON : PAUSE_ICON;
    pauseButton.setAttribute("aria-label", paused ? t("Resume") : t("Pause"));
    layer.classList.toggle("is-paused", paused);
    hint.textContent = paused ? t("Tape paused") : "";
  };
  pauseButton?.addEventListener("click", () => { emergency.toggle(); haptic(); showPause(); });
  if (pauseButton) showPause();

  // A tap that was too short: says what the button wants, then goes quiet again.
  let hintTimer = null;
  const showHint = () => {
    hint.textContent = t("Press and hold");
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => { hint.textContent = emergency?.paused() ? t("Tape paused") : ""; }, HINT_MS);
  };

  // Step 1: press and hold. The fill grows for HOLD_MS (CSS transition) and the reels rewind
  // (CSS, on .shield.is-holding); letting go cancels both.
  let hold = null;
  function cancelHold() {
    clearTimeout(hold);
    hold = null;
    unlock.classList.remove("is-holding");
    layer.classList.remove("is-holding");
  }
  unlock.addEventListener("pointerdown", event => {
    if (!event.isPrimary || confirming()) return;
    unlock.setPointerCapture?.(event.pointerId);
    unlock.classList.add("is-holding");
    layer.classList.add("is-holding");
    hold = setTimeout(askToLeave, HOLD_MS);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(type => unlock.addEventListener(type, () => {
    if (!hold) return;
    cancelHold();
    showHint();
  }));
  // Keyboard and screen readers (a click with no pointer): straight to the intention check.
  unlock.addEventListener("click", event => { if (event.detail === 0 && !confirming()) askToLeave(); });
  unlock.addEventListener("contextmenu", event => event.preventDefault());

  // Escape: asks first; on the check it means "stay".
  const onKey = event => { if (event.key === "Escape") (confirming() ? stay : askToLeave)(); };
  document.addEventListener("keydown", onKey);
  document.body.append(layer);
  const video = layer.querySelector("[data-scene]");
  if (video) playScene(video, true);
  document.querySelector(".app")?.setAttribute("inert", "");
  const awakeBefore = keptAwake();
  keepAwake(true);
  haptic();
  shield = { layer, timer, onKey, release: null, awakeBefore, keepUpright };
  requestAnimationFrame(() => unlock.focus({ preventScroll: true }));
}

export const shieldOpen = () => Boolean(shield);

export function closeShield() {
  if (!shield) return;
  const { layer, timer, onKey, release, awakeBefore, keepUpright } = shield;
  shield = null;
  keepUpright();
  clearTimeout(release);
  clearInterval(timer);
  document.removeEventListener("keydown", onKey);
  layer.remove();
  document.querySelector(".app")?.removeAttribute("inert");
  if (!awakeBefore) keepAwake(false); // a running focus session keeps its own wake lock
}

/** The view that opened the shield re-rendered in place: keep it (see releaseShield). */
export function holdShield() {
  if (shield) clearTimeout(shield.release);
}

/** The view unmounted: close the shield unless the same view mounts again in this tick. */
export function releaseShield() {
  if (!shield) return;
  clearTimeout(shield.release);
  shield.release = setTimeout(closeShield, 0);
}

// ---------------------------------------------------------------- the "you left the app" card

let card = null; // { layer, onKey }

/**
 * Shows the calm bottom card after a trip away.
 * @param {{ title: string, text: string, ok: string, onOk?: () => void, lock?: () => void }} options
 */
export function showAwayCard({ title, text, ok, onOk, lock }) {
  closeAwayCard();
  if (shield) return; // the lock screen is already the answer
  const layer = document.createElement("div");
  layer.className = "guide away";
  layer.innerHTML = String(html`
    <div class="guide-backdrop" data-away-close></div>
    <section class="guide-card away-card" role="dialog" aria-modal="true" aria-labelledby="away-title">
      <button type="button" class="guide-x" data-away-close aria-label="${t("Close")}">×</button>
      <span class="away-icon" aria-hidden="true">${raw('<svg viewBox="0 0 24 24"><path d="M9 6.5v11M15 6.5v11"/></svg>')}</span>
      <h2 id="away-title" tabindex="-1">${title}</h2>
      <p class="away-text">${text}</p>
      <button type="button" class="button big guide-ok" data-away-ok>${ok}</button>
      ${lock ? html`<button type="button" class="guide-more away-lock" data-away-lock>${t("Switch to Tape Lock Mode ›")}</button>` : ""}
    </section>`);
  const close = () => closeAwayCard();
  const onKey = event => { if (event.key === "Escape") { close(); onOk?.(); } };
  layer.querySelectorAll("[data-away-close]").forEach(el => el.addEventListener("click", () => { close(); onOk?.(); }));
  layer.querySelector("[data-away-ok]").addEventListener("click", () => { haptic(); close(); onOk?.(); });
  layer.querySelector("[data-away-lock]")?.addEventListener("click", () => { close(); onOk?.(); lock(); });
  document.addEventListener("keydown", onKey);
  document.body.append(layer);
  document.querySelector(".app")?.setAttribute("inert", "");
  card = { layer, onKey };
  layer.querySelector("#away-title").focus({ preventScroll: true });
}

export function closeAwayCard() {
  if (!card) return;
  const { layer, onKey } = card;
  card = null;
  document.removeEventListener("keydown", onKey);
  layer.remove();
  if (!shield) document.querySelector(".app")?.removeAttribute("inert");
}

/**
 * Watches for the app being left while `isActive()` is true, and calls `onLeave()` when it goes
 * and `onReturn(awayMs)` when it comes back after at least AWAY_MS. Returns a stop function.
 */
export function watchAway({ isActive, onLeave, onReturn }) {
  let leftAt = 0;
  const onVisibility = () => {
    if (document.visibilityState === "hidden") {
      if (!isActive()) return;
      leftAt = Date.now();
      onLeave?.();
    } else if (leftAt) {
      const away = Date.now() - leftAt;
      leftAt = 0;
      onReturn(away);
    }
  };
  document.addEventListener("visibilitychange", onVisibility);
  return () => document.removeEventListener("visibilitychange", onVisibility);
}
