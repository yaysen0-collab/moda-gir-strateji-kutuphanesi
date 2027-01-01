// Focus sessions are stored as an absolute end time, not a ticking counter, so
// they survive the app being backgrounded, the WebView being suspended or a reload.
import { getState, markDone, update } from "./store.js";
import { t } from "./i18n.js";
import { sessionOrigin } from "./content.js";
import { cancelFocusEnd, scheduleFocusEnd } from "./device.js";
import { silenceOff, silenceOn } from "./silence.js";

function remind(session) {
  if (session.stopwatch || session.open) return; // a stopwatch or an emergency session has no end to announce
  const title = sessionOrigin(session)?.title;
  const text = t("Your {n}-minute tape is done. You crossed the threshold.", { n: session.minutes });
  scheduleFocusEnd(session.endAt, title ? `${title} · ${text}` : text);
}

// Android: alarms on the minute were just allowed or refused in the settings (silence.js).
globalThis.addEventListener?.("modagir:alarms", () => {
  const session = currentSession();
  if (session && !isPaused(session) && remainingMs(session) > 0) remind(session);
});

export const currentSession = () => getState().session;

/** An emergency session ("Acil Durum") counts up and has no length; like a stopwatch, it can be paused. */
export const isOpen = (session = currentSession()) => Boolean(session?.open);

/**
 * A stopwatch session counts up from 0 until the user says "done"; it can be paused. Its clock runs
 * from `runFrom` (moved forward by every pause) and stands at `pausedElapsed` while paused.
 * An emergency session counts the same way; one started before it could pause has no `runFrom` and counts from `startedAt`.
 */
export const isStopwatch = (session = currentSession()) => Boolean(session?.stopwatch);

/** A forgotten emergency or stopwatch session ends by itself here, so it can't record a whole night. */
const OPEN_MAX_MS = 8 * 60 * 60_000;

export function elapsedMs(session = currentSession(), now = Date.now()) {
  if (!session) return 0;
  const ms = countsUp(session) ? session.pausedElapsed ?? now - (session.runFrom ?? session.startedAt) : now - session.startedAt;
  return Math.min(OPEN_MAX_MS, Math.max(0, ms));
}

/** Time left; an emergency or stopwatch session has no end until it reaches OPEN_MAX_MS. */
export function remainingMs(session = currentSession(), now = Date.now()) {
  if (!session) return 0;
  if (session.open || session.stopwatch) return OPEN_MAX_MS - elapsedMs(session, now);
  return session.pausedRemaining ?? Math.max(0, session.endAt - now);
}

/** Counts up until the user ends it: a stopwatch or an emergency session. */
const countsUp = session => Boolean(session.stopwatch || session.open);

export const isPaused = (session = currentSession()) => session?.pausedRemaining != null || session?.pausedElapsed != null;

/** `stopwatch`: count up from 0 instead of down from `minutes` (minutes is then ignored). */
export function startSession({ minutes, strategyId = null, articleSlug = null, silence = false, keepAwake = true, place = null, series = null, stopwatch = false }) {
  const now = Date.now();
  update(s => {
    s.session = {
      strategyId, articleSlug, minutes: stopwatch ? 0 : minutes, silence, keepAwake, place, // place: the photo behind the clock (places.js)
      series, // the day of the "Pushing my limits" series this session belongs to (series.js), or null
      startedAt: now, endAt: stopwatch ? null : now + minutes * 60_000, pausedRemaining: null,
      activeSince: now, // last start or resume: the away card ignores the Shortcuts round-trip after it
      silenceState: null, silenceSeen: false,
    };
    if (stopwatch) Object.assign(s.session, { stopwatch: true, runFrom: now, pausedElapsed: null });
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
      startedAt: now, endAt: null, pausedRemaining: null, activeSince: now, runFrom: now, pausedElapsed: null,
      silenceState: null, silenceSeen: false,
    };
  });
  cancelFocusEnd();
  silenceOn(currentSession());
}

export function pauseSession() {
  update(s => {
    if (!s.session || isPaused(s.session)) return;
    if (countsUp(s.session)) s.session.pausedElapsed = elapsedMs(s.session);
    else s.session.pausedRemaining = remainingMs(s.session);
  });
  cancelFocusEnd();
  silenceOff();
}

export function resumeSession() {
  update(s => {
    if (!isPaused(s.session)) return;
    if (countsUp(s.session)) {
      s.session.runFrom = Date.now() - s.session.pausedElapsed;
      s.session.pausedElapsed = null;
    } else {
      s.session.endAt = Date.now() + s.session.pausedRemaining;
      s.session.pausedRemaining = null;
    }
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
  const counted = session.open || session.stopwatch; // counted up: what passed is what was focused
  const focusedMs = counted ? elapsedMs(session) : completed ? session.minutes * 60_000 : session.minutes * 60_000 - remainingMs(session);
  const entry = {
    strategyId: session.strategyId,
    articleSlug: session.articleSlug ?? null,
    series: session.series ?? null,
    minutes: counted ? Math.floor(focusedMs / 60_000) : session.minutes,
    focusedMinutes: counted ? Math.floor(focusedMs / 60_000) : Math.round(focusedMs / 60_000),
    focusedSeconds: Math.floor(focusedMs / 1000),
    open: Boolean(session.open),
    stopwatch: Boolean(session.stopwatch),
    completed,
    place: session.place ?? null,
    startedAt: session.startedAt,
    // A session that ran out while the app was closed ended back then, not now.
    endedAt: Math.min(Date.now(), session.stopwatch ? Date.now() : session.open ? (session.runFrom ?? session.startedAt) + focusedMs : completed ? session.endAt ?? Date.now() : Date.now()),
  };
  update(s => {
    s.history.unshift(entry);
    s.session = null;
  });
  if (completed && entry.strategyId) markDone(entry.strategyId, true); // its session is the strategy's "Dene"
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

/** A stopwatch's time passed: "04:09", with hours once there are any ("1:04:09"). */
export function formatWatch(ms) {
  const total = Math.floor(ms / 1000);
  const hours = Math.floor(total / 3600);
  const rest = `${String(Math.floor(total / 60) % 60).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  return hours ? `${hours}:${rest}` : rest;
}

/** What a running session's clock shows: time left, or time passed in an emergency or stopwatch session. */
export const sessionClock = session => (session.open ? formatElapsed(elapsedMs(session))
  : session.stopwatch ? formatWatch(elapsedMs(session)) : formatClock(remainingMs(session)));

export function focusedToday(history = getState().history) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return history.filter(e => e.endedAt >= start.getTime()).reduce((sum, e) => sum + e.focusedMinutes, 0);
}
