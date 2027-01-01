import { html, raw } from "../html.js";
import { t } from "../i18n.js";
import { ask, closeAsk } from "../ask.js";
import { sessionOrigin } from "../content.js";
import {
  acknowledgeSilence, currentSession, elapsedMs, finishSession, formatClock, formatElapsed, formatWatch, isOpen, isPaused,
  pauseSession, remainingMs, resumeSession,
} from "../timer.js";
import { haptic, keepAwake } from "../device.js";
import { getState } from "../store.js";
import { acknowledgeSilenceForGood, askSilencePermission, dndActive, dndOff, silenceAcknowledged } from "../silence.js";
import { MUTE_WORDS, deck, playTapeSound } from "../cassette.js";
import { muteButton } from "../deck-controls.js";
import { segmentClock, showSegments } from "../segments.js";
import { CARD_DIGITS } from "../card-art.js";
import { connectShare, drawCard } from "../share-card.js";
import { TURN_ICON, allowTurn, canRotate, turnScreen } from "../orientation.js";
import { placeOf } from "../places.js";
import { setPending } from "../series.js";
import {
  AWAY_MS, GRACE_MS, closeAwayCard, holdShield, openShield, releaseShield, showAwayCard, watchAway,
} from "../focus-shield.js";

// silenceState (set by silence.js) → one small line, only when there is something to do: a single tap,
// and once the user has confirmed or dismissed it (settings.silenceAck, saved on the device) it is never
// shown again. Nothing is said while Do Not Disturb is simply on.
const MOON = '<svg class="silence-pill-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
const DISMISS = html`<button type="button" class="silence-pill-x" data-silence-dismiss aria-label="${t("Don't show again")}">×</button>`;

function silencePill(session) {
  if (isPaused(session) || !session.silence || session.silenceSeen) return "";
  const state = session.silenceState;
  const moon = raw(MOON);
  if (silenceAcknowledged()) return "";
  let action = "";
  if (state === "ios-setup") {
    action = html`<a class="silence-pill-main" href="#/odak/sessiz">${moon}<span>${t("Turn on Focus automatically: set up the Shortcut ›")}</span></a>`;
  } else if (state === "shortcut-error") {
    action = html`<a class="silence-pill-main" href="#/odak/sessiz">${moon}<span>${t("Shortcut didn't run · check it ›")}</span></a>`;
  } else if (state === "needs-permission") {
    action = html`<button type="button" class="silence-pill-main" data-silence-allow>${moon}<span>${t("Turn on Do Not Disturb automatically: allow it ›")}</span></button>`;
  } else if (state === "on" && !getState().settings.alarmsReady) { // Android only
    action = html`<a class="silence-pill-main" href="#/odak/sessiz">${moon}<span>${t("To end on the minute: allow alarms ›")}</span></a>`;
  } else if (state === "manual") {
    action = html`<button type="button" class="silence-pill-main" data-silence-ack>${moon}<span>${t("I've silenced my phone ✓")}</span></button>`;
  }
  if (!action) return "";
  return html`<div class="silence-pill" role="group" aria-label="${t("Silence notifications")}">${action}${DISMISS}</div>`;
}

// The result of the session that just ended, shown once on the finish screen.
let lastResult = null;

/** The lock screen's digits (`from`) shrink into their place on the card. Upright only; sideways the screen is still turning. */
function flyDigits(root, canvas, clock, from) {
  if (!from?.width || innerWidth > innerHeight || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const card = canvas.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.className = "done-fly";
  layer.innerHTML = segmentClock(clock);
  const width = card.width * CARD_DIGITS.width;
  Object.assign(layer.style, {
    left: `${card.left + card.width * CARD_DIGITS.left}px`, top: `${card.top + card.height * CARD_DIGITS.top}px`, width: `${width}px`,
  });
  root.querySelector(".focus-done").append(layer);
  const box = layer.getBoundingClientRect();
  const dx = from.left + from.width / 2 - (box.left + box.width / 2);
  const dy = from.top + from.height / 2 - (box.top + box.height / 2);
  canvas.animate([{ opacity: 0 }, { opacity: 0, offset: .45 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
  layer.animate(
    [{ transform: `translate(${dx}px, ${dy}px) scale(${from.width / width})` }, { transform: "none" }],
    { duration: 600, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "both" },
  ).finished.then(() => setTimeout(() => layer.remove(), 120), () => layer.remove());
}

/** After a session: its share card, "Share", then back to the strategy or home. No tab, no settings. */
function resultView(result) {
  const origin = sessionOrigin(result);
  const clock = formatElapsed(result.focusedSeconds * 1000);
  const line = result.open ? t("You started without waiting. That was the hardest part.")
    : result.completed ? t("You crossed the threshold: you sat down and got started.")
    : t("You sat down, and that's a start. Next time, let the tape play to the end.");
  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="focus-screen focus-done">
        <h1 class="visually-hidden" tabindex="-1" data-autofocus>${t("You focused for {time}", { time: clock })}</h1>
        <canvas class="done-card" data-card aria-hidden="true"></canvas>
        <p class="done-line">${line}</p>
        <div class="done-actions">
          <button type="button" class="button primary big" data-share disabled>${t("Share")}</button>
          <div class="done-links">
            <a class="done-link" href="#/">${t("Home")}</a>
            ${result.open && dndActive()
              ? html`<button type="button" class="done-link" data-dnd-off>${t("Turn Off Do Not Disturb")}</button>`
              : origin
              ? html`<a class="done-link" href="${origin.href}">${origin.kind === "article" ? t("Back to Story") : t("Back to Strategy")}</a>`
              : html`<a class="done-link" href="#/stratejiler">${t("Strategies")}</a>`}
          </div>
          <p class="done-error" role="status" data-share-status></p>
        </div>
      </div>`,
    mount(root, app) {
      const canvas = root.querySelector("[data-card]");
      const share = root.querySelector("[data-share]");
      if (result.open) flyDigits(root, canvas, clock, result.from);
      const ready = drawCard(canvas, {
        clock, startedAt: result.startedAt, endedAt: result.endedAt, title: origin?.title, photo: placeOf(result.place)?.photo,
      });
      connectShare({ button: share, status: root.querySelector("[data-share-status]"), canvas, ready });
      root.querySelector("[data-dnd-off]")?.addEventListener("click", async () => {
        haptic();
        await dndOff();
        app.navigate("/");
      });
    },
  };
}

/** "Acil Durum": the lock screen is the whole screen; opening it ends the session. */
function emergencyView() {
  return {
    immersive: true,
    dark: true,
    html: html`<div class="emergency-under"><h1 class="visually-hidden">${t("Emergency focus")}</h1></div>`,
    mount(root, app) {
      holdShield();
      const live = () => (isOpen() && remainingMs() > 0 ? currentSession() : null);
      openShield({
        emergency: {
          seconds: () => elapsedMs() / 1000,
          paused: () => isPaused(),
          toggle: () => (isPaused() ? resumeSession() : pauseSession()),
        },
        line: () => (live() ? formatElapsed(elapsedMs(live())) : null),
        onClose: from => {
          const entry = finishSession(true);
          lastResult = entry && { ...entry, from };
          haptic("success");
          app.render();
        },
      });
      return () => releaseShield();
    },
  };
}

function runningView(session) {
  const origin = sessionOrigin(session);
  const paused = isPaused(session);
  const place = placeOf(session.place);
  // A stopwatch counts up and ends with "Bitirdim"; a countdown ends by itself.
  const watch = Boolean(session.stopwatch);
  const shown = live => (watch ? formatWatch(elapsedMs(live)) : formatClock(remainingMs(live)));

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="focus-screen focus-run${paused ? " is-paused" : ""}${place ? " has-place" : ""}">
        ${place ? html`<img class="place-photo" src="${place.photo}" alt="">` : ""}
        <header class="focus-run-top">
          <a class="icon-button" href="${origin ? origin.href : "#/"}"
            aria-label="${t("Keep the session running and go back")}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
          </a>
          <span class="focus-run-right">
            ${raw(muteButton(MUTE_WORDS, true, "icon-button"))}
            ${canRotate() ? html`<button type="button" class="icon-button" data-turn aria-label="${t("Turn the screen sideways or upright")}">${raw(TURN_ICON)}</button>` : ""}
            <button type="button" class="icon-button" data-finish aria-label="${t("Eject the tape and end the session")}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
            </button>
          </span>
        </header>

        ${silencePill(session)}

        ${place ? "" : html`<div class="focus-deck">${deck({ state: paused ? "loaded" : "playing", label: paused ? t("Tape paused") : t("Tape playing") })}</div>`}

        <div class="run-clock">
          <p class="visually-hidden" role="timer" aria-label="${watch ? t("Time passed") : t("Time left on the tape")}" data-clock tabindex="-1" data-autofocus>${shown(session)}</p>
          <div class="run-digits" data-digits></div>
          <div class="tape-progress" aria-hidden="true"><i data-bar></i></div>
        </div>

        <div class="focus-controls ${watch ? (paused ? "watch" : "watch has-lock") : paused ? "single" : ""}">
          ${paused ? "" : html`
            <button type="button" class="button ghost big focus-lock" data-lock aria-label="${t("Tape Lock Mode: full-screen focus shield")}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>${t("Lock")}
            </button>`}
          <button type="button" class="button ${watch ? "ghost" : "primary"} big" data-toggle>${paused ? t("Resume") : t("Pause")}</button>
          ${watch ? html`<button type="button" class="button primary big" data-done>${t("I'm done")}</button>` : ""}
        </div>
      </div>`,

    mount(root, app) {
      const clock = root.querySelector("[data-clock]");
      const digits = root.querySelector("[data-digits]");
      const bar = root.querySelector("[data-bar]");
      const total = session.minutes * 60_000;

      const paint = live => {
        const text = shown(live);
        if (clock.textContent !== text || !digits.firstElementChild) {
          clock.textContent = text;
          showSegments(digits, text);
        }
        // A stopwatch's bar fills once an hour.
        bar.style.transform = `scaleX(${watch ? (elapsedMs(live) % 3_600_000) / 3_600_000 : 1 - remainingMs(live) / total})`;
      };
      // Only called asynchronously (interval / visibility), never during mount.
      const tick = () => {
        const live = currentSession();
        if (!live) return;
        paint(live);
        if (remainingMs(live) <= 0 && !isPaused(live)) {
          lastResult = finishSession(true);
          haptic("success");
          app.render();
        }
      };
      paint(session);
      const interval = setInterval(tick, 250);
      const onVisible = () => { if (document.visibilityState === "visible") tick(); };
      document.addEventListener("visibilitychange", onVisible);
      if (session.keepAwake && !paused) keepAwake(true);
      const keepUpright = allowTurn();
      root.querySelector("[data-turn]")?.addEventListener("click", () => { haptic(); turnScreen(); });

      root.querySelector("[data-toggle]").addEventListener("click", () => {
        if (isPaused()) resumeSession(); else pauseSession();
        haptic();
        app.render();
      });
      root.querySelector("[data-done]")?.addEventListener("click", () => {
        if (!currentSession()) return;
        lastResult = finishSession(true);
        haptic("success");
        app.render();
      });
      // × → confirm → the tape ejects on screen, then straight back to where the session began
      // (the strategy's Dene, or the article); no summary screen in between.
      let ejecting = false;
      root.querySelector("[data-finish]").addEventListener("click", async () => {
        if (ejecting) return;
        const sure = await ask({ title: t("Eject the tape now?"), yes: t("Eject the tape"), no: t("Keep focusing") });
        if (!sure || ejecting || !currentSession()) return; // the session may have ended meanwhile
        ejecting = true;
        finishSession(false);
        clearInterval(interval);
        root.querySelector(".deck")?.setAttribute("data-state", "open");
        playTapeSound("eject");
        haptic();
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        setTimeout(() => app.navigate(origin ? origin.href.slice(1) : "/", { replace: true }), reduce || place ? 0 : 700);
      });
      // Silence pill: "I've silenced my phone" / × are remembered on the device, so the hint never returns.
      const forgetHint = () => {
        acknowledgeSilenceForGood();
        acknowledgeSilence();
        haptic();
        app.render({ keepScroll: true });
      };
      root.querySelector("[data-silence-ack]")?.addEventListener("click", forgetHint);
      root.querySelector("[data-silence-allow]")?.addEventListener("click", () => { haptic(); askSilencePermission(); });
      root.querySelector("[data-silence-dismiss]")?.addEventListener("click", forgetHint);
      const onSilence = () => app.render({ keepScroll: true });
      window.addEventListener("modagir:silence", onSilence);
      window.addEventListener("modagir:alarms", onSilence);

      // Tape Lock Mode: the full-screen shield, showing only the time left.
      holdShield();
      const running = () => {
        const live = currentSession();
        return live && !isPaused(live) && remainingMs(live) > 0 ? live : null;
      };
      const openLock = () => openShield({
        photo: place?.photo,
        line: () => (running() ? shown(running()) : null),
      });
      root.querySelector("[data-lock]")?.addEventListener("click", openLock);

      // Left the app mid-session: on return, a calm card instead of a lock (see focus-shield.js).
      const stopAway = watchAway({
        isActive: () => {
          const live = running();
          return Boolean(live) && Date.now() - (live.activeSince ?? live.startedAt) > GRACE_MS;
        },
        onReturn: away => {
          if (away < AWAY_MS || !running()) return;
          showAwayCard({
            title: t("Your tape is waiting"),
            text: t("Close the app that pulled you away and pick up where you left off. The timer kept running; putting the phone down is still the best move."),
            ok: t("Pick Up Where I Left Off"),
            lock: openLock,
          });
        },
      });

      return () => {
        closeAsk();
        keepUpright();
        stopAway();
        releaseShield();
        setTimeout(() => { if (!running()) closeAwayCard(); }, 0);
        clearInterval(interval);
        document.removeEventListener("visibilitychange", onVisible);
        window.removeEventListener("modagir:silence", onSilence);
        window.removeEventListener("modagir:alarms", onSilence);
        keepAwake(false);
      };
    },
  };
}

export function focusView() {
  const session = currentSession();
  // A session that ran out while the app was closed or on another screen.
  if (session && !isPaused(session) && remainingMs(session) <= 0) {
    lastResult = finishSession(true);
    haptic("success");
  }
  if (isOpen()) return emergencyView();
  if (currentSession()) return runningView(currentSession());
  const result = lastResult;
  lastResult = null;
  // A day of the "Pushing my limits" series: straight to "how did your limit feel?" (views/series.js).
  if (result?.series && result.completed) {
    setPending(result);
    return { html: html``, mount: (root, app) => { app.navigate("/seri/sonra", { replace: true }); } };
  }
  if (result) return resultView(result);
  // Nothing to show: focus is only reached from a strategy's "04 Dene".
  return { html: html``, mount: (root, app) => { app.navigate("/", { replace: true }); } };
}
