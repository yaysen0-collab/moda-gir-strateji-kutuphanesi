// Focus sessions are stored as an absolute end time, not a ticking counter, so
// they survive the app being backgrounded, the WebView being suspended or a reload.
import { getState, update } from "./store.js";
import { t } from "./i18n.js";
import { sessionOrigin } from "./content.js";
import { cancelFocusEnd, scheduleFocusEnd } from "./device.js";
import { silenceOff, silenceOn } from "./silence.js";

function remind(session) {
  const title = sessionOrigin(session)?.title;
  const text = t("{n} dakikalık kaset bitti. Eşiği geçtin.", { n: session.minutes });
  scheduleFocusEnd(session.endAt, title ? `${title} · ${text}` : text);
}

export const currentSession = () => getState().session;

export function remainingMs(session = currentSession(), now = Date.now()) {
  if (!session) return 0;
  return session.pausedRemaining ?? Math.max(0, session.endAt - now);
}

export const isPaused = (session = currentSession()) => session?.pausedRemaining != null;

export function startSession({ minutes, strategyId = null, articleSlug = null, silence = false, keepAwake = true }) {
  const now = Date.now();
  update(s => {
    s.session = {
      strategyId, articleSlug, minutes, silence, keepAwake,
      startedAt: now, endAt: now + minutes * 60_000, pausedRemaining: null,
      activeSince: now, // last start or resume: the away card ignores the Shortcuts round-trip after it
      silenceState: null, silenceSeen: false,
    };
  });
  remind(currentSession());
  silenceOn(currentSession());
}

export function pauseSession() {
  update(s => {
    if (s.session && !isPaused(s.session)) s.session.pausedRemaining = remainingMs(s.session);
  });
  cancelFocusEnd();
  silenceOff();
}

export function resumeSession() {
  update(s => {
    if (!isPaused(s.session)) return;
    s.session.endAt = Date.now() + s.session.pausedRemaining;
    s.session.pausedRemaining = null;
    s.session.activeSince = Date.now();
  });
  if (!currentSession()) return;
  remind(currentSession());
  silenceOn(currentSession(), { resumed: true });
}

export function acknowledgeSilence() {
  update(s => { if (s.session) s.session.silenceSeen = true; });
}

/** Ends the session and records it. Returns the history entry, or null if none was running. */
export function finishSession(completed) {
  const session = currentSession();
  if (!session) return null;
  const focusedMs = completed ? session.minutes * 60_000 : session.minutes * 60_000 - remainingMs(session);
  const entry = {
    strategyId: session.strategyId,
    articleSlug: session.articleSlug ?? null,
    minutes: session.minutes,
    focusedMinutes: Math.round(focusedMs / 60_000),
    completed,
    endedAt: Date.now(),
  };
  update(s => {
    s.history.unshift(entry);
    s.session = null;
  });
  cancelFocusEnd();
  silenceOff();
  return entry;
}

export function formatClock(ms) {
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  return `${String(minutes).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function focusedToday(history = getState().history) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return history.filter(e => e.endedAt >= start.getTime()).reduce((sum, e) => sum + e.focusedMinutes, 0);
}
