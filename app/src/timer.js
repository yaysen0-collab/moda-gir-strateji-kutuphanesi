// Focus sessions are stored as an absolute end time, not a ticking counter, so
// they survive the app being backgrounded, the WebView being suspended or a reload.
import { getState, markDone, update } from "./store.js";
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

/** An emergency session ("Acil Durum") counts up, has no length and is never paused. */
export const isOpen = (session = currentSession()) => Boolean(session?.open);

/** A forgotten emergency session ends by itself here, so it can't record a whole night. */
const OPEN_MAX_MS = 8 * 60 * 60_000;

export const elapsedMs = (session = currentSession(), now = Date.now()) =>
  (session ? Math.min(OPEN_MAX_MS, Math.max(0, now - session.startedAt)) : 0);

/** Time left; an emergency session has no end until it reaches OPEN_MAX_MS. */
export function remainingMs(session = currentSession(), now = Date.now()) {
  if (!session) return 0;
  if (session.open) return OPEN_MAX_MS - elapsedMs(session, now);
  return session.pausedRemaining ?? Math.max(0, session.endAt - now);
}

export const isPaused = (session = currentSession()) => session?.pausedRemaining != null;

export function startSession({ minutes, strategyId = null, articleSlug = null, silence = false, keepAwake = true, place = null }) {
  const now = Date.now();
  update(s => {
    s.session = {
      strategyId, articleSlug, minutes, silence, keepAwake, place, // place: the photo behind the clock (places.js)
      startedAt: now, endAt: now + minutes * 60_000, pausedRemaining: null,
      activeSince: now, // last start or resume: the away card ignores the Shortcuts round-trip after it
      silenceState: null, silenceSeen: false,
    };
  });
  remind(currentSession());
  silenceOn(currentSession());
}

/** "Acil Durum": starts at once, no minutes to pick; the clock counts up until the user ends it. */
export function startEmergency() {
  const now = Date.now();
  update(s => {
    s.session = {
      open: true, strategyId: null, articleSlug: null, minutes: 0, silence: true, keepAwake: true,
      startedAt: now, endAt: null, pausedRemaining: null, activeSince: now,
      silenceState: null, silenceSeen: false,
    };
  });
  cancelFocusEnd();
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

/** Writes a finished session to the history. `how`: what the Apple Watch measured, if it ended there (watch.js). */
export function recordSession(session, completed, how = {}) {
  const focusedMs = how.focusedMs
    ?? (session.open ? elapsedMs(session) : completed ? session.minutes * 60_000 : session.minutes * 60_000 - remainingMs(session));
  const entry = {
    strategyId: session.strategyId,
    articleSlug: session.articleSlug ?? null,
    minutes: session.open ? Math.floor(focusedMs / 60_000) : session.minutes,
    focusedMinutes: session.open ? Math.floor(focusedMs / 60_000) : Math.round(focusedMs / 60_000),
    focusedSeconds: Math.floor(focusedMs / 1000),
    open: Boolean(session.open),
    completed,
    place: session.place ?? null,
    startedAt: session.startedAt,
    // A session that ran out while the app was closed ended back then, not now.
    endedAt: how.endedAt ?? Math.min(Date.now(), session.open ? session.startedAt + focusedMs : completed ? session.endAt ?? Date.now() : Date.now()),
  };
  update(s => {
    s.history.unshift(entry);
    if (how.endedAt) s.history.sort((a, b) => b.endedAt - a.endedAt); // news from the watch can be older
    if (s.session?.startedAt === session.startedAt) s.session = null;
  });
  if (completed && entry.strategyId) markDone(entry.strategyId, true); // its session is the strategy's "Dene"
  return entry;
}

/** Ends the running session and records it. Returns the history entry, or null if none was running. */
export function finishSession(completed, how) {
  const session = currentSession();
  if (!session) return null;
  const entry = recordSession(session, completed, how);
  cancelFocusEnd();
  silenceOff();
  return entry;
}

export function formatClock(ms) {
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  return `${String(minutes).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Time passed, always with hours: "00:04:09". */
export function formatElapsed(ms) {
  const total = Math.floor(ms / 1000);
  return [Math.floor(total / 3600), Math.floor(total / 60) % 60, total % 60].map(n => String(n).padStart(2, "0")).join(":");
}

/** What a running session's clock shows: time left, or time passed in an emergency session. */
export const sessionClock = session => (session.open ? formatElapsed(elapsedMs(session)) : formatClock(remainingMs(session)));

export function focusedToday(history = getState().history) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return history.filter(e => e.endedAt >= start.getTime()).reduce((sum, e) => sum + e.focusedMinutes, 0);
}
