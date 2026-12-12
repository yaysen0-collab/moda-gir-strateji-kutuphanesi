// Apple Watch (iOS, ios/App/ModaGirWatch): one timer on two devices. This side tells the watch what the timer
// does and takes over what was started, paused or finished on the wrist; the latest change wins (`at`).
// The device where the change was made announces the end of the session, never both.
// The native half is App/WatchLink.swift. On the web, or without a watch, this does nothing.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { cancelFocusEnd } from "./device.js";
import { getState, update } from "./store.js";
import { currentSession, finishSession, isPaused, recordSession, remainingMs } from "./timer.js";

const Watch = registerPlugin("ModaGirWatch");
let lang = "tr";
let taking = false; // news from the watch is being applied: don't answer it with an "own" change
let sent = "";

const keyOf = session => (session ? [session.startedAt, session.endAt, session.pausedRemaining].join("|") : "");

function send() {
  if (taking) return;
  const { session, watch, history } = getState();
  const key = keyOf(session);
  if (key !== watch.key) {
    // A session that ran out unseen stopped back then, not now: the watch may have started another one since.
    const at = session ? Date.now() : Math.min(Date.now(), history[0]?.endedAt ?? Infinity);
    update(s => { s.watch = { at: Math.max(at, watch.at + 1), key }; }); // comes back here through onChange
    return;
  }
  const state = {
    at: watch.at,
    running: Boolean(session),
    open: Boolean(session?.open),
    minutes: session?.minutes ?? 0,
    startedAt: session?.startedAt ?? 0,
    ended: session ? 0 : history[0]?.startedAt ?? 0, // which session "not running" is about
    endAt: session?.endAt ?? 0,
    pausedMs: session?.pausedRemaining ?? -1,
    lang,
  };
  const text = JSON.stringify(state);
  if (text === sent) return;
  sent = text;
  Watch.sync(state).catch(() => { sent = ""; });
}

/** Takes over one piece of news. Returns "started" | "changed" | a finished history entry | null. */
export function applyNews(news) {
  const current = currentSession();
  const same = current?.startedAt === news.startedAt;
  const newer = news.at > getState().watch.at;
  let result = null;

  if (!news.running) {
    const how = { focusedMs: news.elapsedMs, endedAt: news.endedAt };
    if (same) result = newer ? finishSession(news.completed, how) : null;
    // Finished while this device knew nothing about it (or had already moved on): only the history gets it.
    else if (!getState().history.some(entry => entry.startedAt === news.startedAt)) {
      recordSession({ strategyId: null, articleSlug: null, open: news.open, minutes: news.minutes, startedAt: news.startedAt }, news.completed, how);
    }
  } else if (newer) {
    if (current && !same) finishSession(Boolean(current.open) || (!isPaused(current) && remainingMs(current) <= 0));
    update(s => {
      s.session = {
        ...(same ? s.session : { strategyId: null, articleSlug: null, place: null, silence: false, keepAwake: true, silenceState: null, silenceSeen: false }),
        open: news.open, minutes: news.minutes, startedAt: news.startedAt,
        endAt: news.endAt || s.session?.endAt || null,
        pausedRemaining: news.pausedMs >= 0 ? news.pausedMs : null,
        activeSince: Date.now(),
      };
    });
    cancelFocusEnd(); // the watch announces the end
    result = same ? "changed" : "started";
  }
  if (newer) update(s => { s.watch = { at: news.at, key: keyOf(s.session) }; });
  return result;
}

/** Everything the watch said since the last look, oldest first. Returns what the last piece led to. */
async function take() {
  const { news } = await Watch.take().catch(() => ({ news: [] }));
  let result = null;
  taking = true;
  try {
    for (const item of [...news].sort((a, b) => a.at - b.at)) result = applyNews(item) ?? result;
  } finally {
    taking = false;
  }
  send();
  return result;
}

/**
 * Call once, after loadState() and before the first render.
 * `onNews(result)`: the timer was changed on the watch while the app was open.
 */
export async function connectWatch({ language, onChange, onNews }) {
  if (Capacitor.getPlatform() !== "ios") return;
  lang = language;
  await take();
  onChange(send);
  const look = () => take().then(result => { if (result) onNews(result); });
  Watch.addListener("news", look);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") look(); });
}
