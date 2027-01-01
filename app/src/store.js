// User state kept on the device. Reads are synchronous from memory; writes go to
// Capacitor Preferences in the app (native storage the OS doesn't purge) and to
// localStorage on the web. Call `loadState()` once before the first render.
import { Preferences } from "@capacitor/preferences";
import { isNative } from "./device.js";

const KEY = "modagir.v1";
const HISTORY_LIMIT = 200;

const empty = () => ({
  progress: {},   // strategyId -> { step: 1-4 (furthest visited), done, updatedAt }
  history: [],    // finished focus sessions, newest first
  answers: {},    // strategy slug -> worksheet answers, one string per "Kendine sor" prompt
  saved: [],      // the heart: { kind: "strategy" | "article" | "page", id, at }, newest first (saved.js)
  downloads: {},  // magazine issue id -> page image addresses kept on the phone (downloads.js)
  session: null,  // the running focus session, see timer.js
  series: null,   // the "Pushing my limits" series (series.js)
  seriesPast: [], // closed days of earlier series, oldest first; the calendar shows them (series.js)
  settings: {
    iosShortcut: false, sound: true, tapeMode: false, // see silence.js, cassette.js
    shortcutName: "", // the user's own Do Not Disturb shortcut name (silence.js userShortcutName)
    dndReady: false, // Android: the user allowed the app to control Do Not Disturb (silence.js)
    alarmsReady: true, // Android: alarms may ring on the minute; false → a session may end late in the background (silence.js)
    dnd: { on: false, until: 0 }, // Do Not Disturb switched on by the app (silence.js)
    welcomed: false, // the first-launch "this is not a timer" card was dismissed
    silenceAck: false, // the user confirmed silencing by hand / dismissed the hint: don't ask again
    recentRandom: [], // last random strategies, newest first (content.js randomStrategy)
    reminder: { on: false, time: "09:00" }, // daily focus reminder (views/reminders.js)
    news: { on: false, asked: false, topic: "" }, // a push when a strategy is added (news.js)
    issues: { on: false, asked: false, topic: "" }, // the same for a new magazine issue (news.js)
    zoomHint: false, // the magazine's "double-tap to zoom" note was shown
    weekNotice: false, // Sunday evening: "your tape is ready" (week.js syncWeekNotice)
    reminderLang: "", // language the reminder was scheduled in; rescheduled after a language change (main.js)
  },
  filterConsumedAt: 0, // last iOS Focus filter activation that already started a session
});

const parse = text => {
  try {
    const stored = JSON.parse(text) ?? {};
    const base = empty();
    // Keep only fields this version knows (older builds also stored notes and favourites).
    const known = Object.fromEntries(Object.keys(base).filter(key => key in stored).map(key => [key, stored[key]]));
    return { ...base, ...known, settings: { ...base.settings, ...stored.settings } };
  } catch {
    return empty();
  }
};

let state = empty();
let writing = Promise.resolve();
let queued = false;

export async function loadState() {
  let stored = null;
  try {
    // Safari with storage blocked (or a broken native store) throws here: start fresh in memory.
    stored = isNative ? (await Preferences.get({ key: KEY })).value : localStorage.getItem(KEY);
  } catch {
    stored = null;
  }
  state = parse(stored);
}

function persist() {
  if (!isNative) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Storage full or unavailable: keep working in memory for this launch.
    }
    return;
  }
  // Coalesce bursts of updates into one write, always in order.
  if (queued) return;
  queued = true;
  writing = writing.then(() => {
    queued = false;
    return Preferences.set({ key: KEY, value: JSON.stringify(state) });
  }).catch(() => {});
}

export const getState = () => state;

const listeners = new Set();
/** Calls `fn(state)` after every change (e.g. the home screen widget, src/widget.js). Returns a stop function. */
export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function update(change) {
  change(state);
  state.history.length = Math.min(state.history.length, HISTORY_LIMIT);
  persist();
  listeners.forEach(fn => { try { fn(state); } catch { /* a listener never breaks a save */ } });
}

/** Records reading progress. Writes to storage only when the furthest step advances. */
export function visit(id, step) {
  const entry = state.progress[id];
  if (entry && entry.step >= step) return;
  update(s => {
    const next = s.progress[id] ??= { step: 1, done: false };
    next.step = Math.max(next.step, step);
    next.updatedAt = Date.now();
  });
}

export function markDone(id, done) {
  update(s => {
    const entry = s.progress[id] ??= { step: 4, done: false };
    entry.done = done;
    entry.updatedAt = Date.now();
  });
}


/** Saves one worksheet answer; a strategy with no text left is removed from storage. */
export function setAnswer(slug, index, text) {
  update(s => {
    const list = s.answers[slug] ??= [];
    list[index] = text;
    if (!list.some(Boolean)) delete s.answers[slug];
  });
}

export function clearAnswers(slug) {
  if (!state.answers[slug]) return;
  update(s => { delete s.answers[slug]; });
}

export function setSetting(key, value) {
  update(s => { s.settings[key] = value; });
}
