// User state kept on the device. Synchronous localStorage for now; step 4 moves
// persistence to Capacitor Preferences behind this same interface.

const KEY = "modagir.v1";
const HISTORY_LIMIT = 200;

const empty = () => ({
  progress: {},   // strategyId -> { step: 1-4 (furthest visited), done, updatedAt }
  notes: {},      // strategyId -> { [prompt]: answer }
  favorites: [],  // strategyId[]
  history: [],    // finished focus sessions, newest first
  session: null,  // the running focus session, see timer.js
});

function load() {
  try {
    return { ...empty(), ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return empty();
  }
}

let state = load();

export const getState = () => state;

export function update(change) {
  change(state);
  state.history.length = Math.min(state.history.length, HISTORY_LIMIT);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable: keep working in memory for this launch.
  }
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
