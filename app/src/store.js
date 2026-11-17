// User state kept on the device. Reads are synchronous from memory; writes go to
// Capacitor Preferences in the app (native storage the OS doesn't purge) and to
// localStorage on the web. Call `loadState()` once before the first render.
import { Preferences } from "@capacitor/preferences";
import { isNative } from "./device.js";

const KEY = "modagir.v1";
const HISTORY_LIMIT = 200;

const empty = () => ({
  progress: {},   // strategyId -> { step: 1-4 (furthest visited), done, updatedAt }
  notes: {},      // strategyId -> { [prompt]: answer }
  favorites: [],  // strategyId[]
  history: [],    // finished focus sessions, newest first
  session: null,  // the running focus session, see timer.js
  settings: { iosShortcut: false }, // see silence.js
  filterConsumedAt: 0, // last iOS Focus filter activation that already started a session
});

const parse = text => {
  try {
    const stored = JSON.parse(text) ?? {};
    const base = empty();
    return { ...base, ...stored, settings: { ...base.settings, ...stored.settings } };
  } catch {
    return empty();
  }
};

let state = empty();
let writing = Promise.resolve();
let queued = false;

export async function loadState() {
  const stored = isNative ? (await Preferences.get({ key: KEY })).value : localStorage.getItem(KEY);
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

export function update(change) {
  change(state);
  state.history.length = Math.min(state.history.length, HISTORY_LIMIT);
  persist();
}

export function visit(id, step) {
  update(s => {
    const entry = s.progress[id] ??= { step: 1, done: false };
    entry.step = Math.max(entry.step, step);
    entry.updatedAt = Date.now();
  });
}

export function toggleFavorite(id) {
  update(s => {
    s.favorites = s.favorites.includes(id) ? s.favorites.filter(f => f !== id) : [id, ...s.favorites];
  });
}

export function markDone(id, done) {
  update(s => {
    const entry = s.progress[id] ??= { step: 4, done: false };
    entry.done = done;
    entry.updatedAt = Date.now();
  });
}

export function saveNote(id, prompt, answer) {
  update(s => {
    const notes = s.notes[id] ??= {};
    if (answer.trim()) notes[prompt] = answer;
    else delete notes[prompt];
    if (!Object.keys(notes).length) delete s.notes[id];
  });
}
