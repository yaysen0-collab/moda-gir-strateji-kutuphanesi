// Silencing the phone during focus sessions ("04 Dene" → one tap).
//   Android: the FocusMode plugin (android/…/FocusModePlugin.java) switches Do Not Disturb on once the user has
//            allowed it, and off again when the session pauses or ends, even if the app is closed.
//   iOS:     no public API exists. We run the user's "Moda Gir Odak" shortcut via
//            x-callback-url, and a Focus filter can start a session when a Focus turns on.
//   Web:     the user is asked to switch it on by hand.
import { registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";
import { getState, setSetting, update } from "./store.js";
import { platform } from "./device.js";
import { t } from "./i18n.js";
import { randomStrategy } from "./content.js";
import { currentPath } from "./nav.js";

const FocusMode = registerPlugin("FocusMode", {
  web: () => ({ getStatus: async () => ({ platform: "web" }) }),
});

// The shortcut the user builds by hand (views/silence-setup.js). The setup screen asks for the name in the
// app language; the native plugin (FocusModePlugin.swift) accepts exactly these two names.
export const SHORTCUT_NAMES = ["Moda Gir Odak", "Taped In Focus"];
export const SHORTCUT_NAME = t("Taped In Focus");

/**
 * The name the user's own shortcut has: the one that last ran without an error, otherwise the one they
 * set up. Before both languages existed only "Moda Gir Odak" was possible, so that is the default.
 */
export const userShortcutName = () => getState().settings.shortcutName || SHORTCUT_NAMES[0];

// The run that sent the user to Shortcuts: if it comes back with an error, the other name is tried
// once (a shortcut made in the other language), and whichever works is remembered.
let pending = null; // { name, input, returnUrl, retried }

function runShortcut(input, returnUrl) {
  const name = userShortcutName();
  pending = { name, input, returnUrl, retried: false };
  return FocusMode.runShortcut({ name, input, returnUrl }).catch(error => { pending = null; throw error; });
}

/** Back from Shortcuts: true when the return was a failed first try that has just been retried. */
function settleShortcut(failed) {
  const run = pending;
  if (!run) return false;
  if (failed && !run.retried) {
    const other = SHORTCUT_NAMES.find(name => name !== run.name);
    pending = { ...run, name: other, retried: true };
    FocusMode.runShortcut({ name: other, input: run.input, returnUrl: run.returnUrl }).catch(() => { pending = null; });
    return true;
  }
  pending = null;
  if (!failed && getState().settings.shortcutName !== run.name) setSetting("shortcutName", run.name);
  return false;
}
const RETURN_URL = "modagir://odak";
const FILTER_WINDOW_MS = 15 * 60_000;
const isAndroid = platform === "android";

export async function getSilenceStatus() {
  try {
    return await FocusMode.getStatus();
  } catch {
    return { platform: "web" };
  }
}

/** Whether starting a session turns Do Not Disturb on by itself on this phone. */
export const silencesSessions = () => {
  const { iosShortcut, dndReady } = getState().settings;
  return platform === "ios" ? Boolean(iosShortcut) : isAndroid && dndReady;
};

/** Android: what the phone says now. The user may have changed the permission or Do Not Disturb in the system. */
async function syncAndroid() {
  const { permission, exact, dndOn } = await getSilenceStatus();
  const ready = permission === "granted";
  if (getState().settings.dndReady !== ready) setSetting("dndReady", ready);
  if (exact != null && getState().settings.alarmsReady !== exact) {
    setSetting("alarmsReady", exact);
    window.dispatchEvent(new Event("modagir:alarms")); // the running session's alarm is set again (timer.js), its pill redrawn
  }
  if (dndOn === false && dndActive()) markDnd(false);
}

/** Android: "on" | "already-on" | "needs-permission" | "manual". `until`: switches itself off then, also if the app is closed. */
const androidOn = until => FocusMode.enable({ until }).then(({ state }) => state, () => "manual");
/** Opens the system screen where Do Not Disturb access is allowed. Resolves true if it opened. */
export const askSilencePermission = () => FocusMode.requestPermission().then(() => true, () => false);

/** Shows `state` on the running session's card, unless a newer session replaced it meanwhile. */
function report(startedAt, state) {
  update(s => {
    if (s.session?.startedAt === startedAt) s.session.silenceState = state;
  });
  window.dispatchEvent(new Event("modagir:silence"));
}

/** Called when a session starts (`resumed: false`) or continues after a pause. */
export async function silenceOn(session, { resumed = false } = {}) {
  if (!session?.silence) return;
  const { startedAt } = session;

  if (isAndroid) {
    if (dndActive()) return; // switched on before, for longer (quickSilence): it stays as it is
    // "Acil Durum" and a stopwatch have no end.
    const until = session.open || session.stopwatch ? Date.now() + QUICK_SILENCE_MINUTES * 60_000 : session.endAt;
    const state = await androidOn(until);
    const live = getState().session;
    if (live?.startedAt !== startedAt || live.pausedRemaining != null || live.pausedElapsed != null) { await silenceOff(); return; }
    report(startedAt, state);
  } else if (platform === "ios") {
    if (resumed) return; // the shortcut already set the Focus for the whole session
    if (!getState().settings.iosShortcut) return report(startedAt, "ios-setup");
    try {
      // An emergency session has no length (and 0 minutes would switch the Focus off): it uses the
      // long default and shows on the home toggle, so it can be switched off when the session ends.
      // A stopwatch has no length either.
      const endless = session.open || session.stopwatch;
      if (endless && dndActive()) return;
      await runShortcut(String(endless ? QUICK_SILENCE_MINUTES : session.minutes), RETURN_URL);
      if (endless) markDnd(true);
      report(startedAt, "shortcut");
    } catch {
      report(startedAt, "shortcut-error");
    }
  } else {
    report(startedAt, "manual");
  }
}

/**
 * Called when a session pauses or ends. Nothing to undo on iOS: the shortcut's Focus ends on its own timer.
 * Android undoes only what the app itself switched on for the session.
 */
export async function silenceOff() {
  if (isAndroid && !dndActive()) await FocusMode.restore().catch(() => {});
}

// ---------------------------------------------------------------- Do Not Disturb without a timer (the "silence" action)

/** Without a timer, Do Not Disturb still switches itself off after this long, so it is never forgotten. */
export const QUICK_SILENCE_MINUTES = 180;
let quick = null; // { slug, state } of the last one-tap silence, shown again after a re-render

/** The last one-tap silence result for this strategy, or null. */
export const quickSilenceState = slug => (quick?.slug === slug ? quick.state : null);

/**
 * Turns Do Not Disturb on without starting a focus session.
 * Resolves to "shortcut" | "ios-setup" | "shortcut-error" | "manual"; on Android also "on" | "already-on" | "needs-permission".
 */
export async function quickSilence(slug) {
  let state = "manual";
  if (isAndroid) state = await androidOn(Date.now() + QUICK_SILENCE_MINUTES * 60_000);
  else if (platform === "ios") {
    if (!getState().settings.iosShortcut) state = "ios-setup";
    else {
      try {
        await runShortcut(String(QUICK_SILENCE_MINUTES), `modagir://strateji/${slug}`);
        state = "shortcut";
      } catch {
        state = "shortcut-error";
      }
    }
  }
  quick = { slug, state };
  if (state === "shortcut" || state === "on") markDnd(true);
  return state;
}

// ---------------------------------------------------------------- turning off the Do Not Disturb the app turned on

/** Saved so the home screen shows the state at once: { on, until } (until 0 = no known end). */
function markDnd(on) {
  setSetting("dnd", on ? { on: true, until: Date.now() + QUICK_SILENCE_MINUTES * 60_000 } : { on: false, until: 0 });
}

/** Whether Do Not Disturb is on, as far as the app knows. */
export function dndActive() {
  const dnd = getState().settings.dnd;
  return Boolean(dnd?.on) && (!dnd.until || dnd.until > Date.now());
}

/** Switches it off again: the row on the home screen (shown only while it is on) and the result screen. */
export async function dndOff() {
  if (isAndroid) await FocusMode.disable().catch(() => {});
  else if (platform === "ios" && getState().settings.iosShortcut) {
    // The shortcut keeps Do Not Disturb on for "input" minutes: 0 minutes ends it now.
    await runShortcut("0", "modagir://ana").catch(() => {});
  }
  markDnd(false);
}

/** The user said they silence the phone themselves (or dismissed the hint): never ask again. */
export const silenceAcknowledged = () => Boolean(getState().settings.silenceAck);
export const acknowledgeSilenceForGood = () => setSetting("silenceAck", true);

/** Runs the shortcut once, for testing it from the setup screen. */
export function testShortcut() {
  return runShortcut("1", `${RETURN_URL}/sessiz`);
}

export function setShortcutInstalled(installed) {
  // A first setup remembers the name the screen asked for; an existing, working name is kept.
  update(s => {
    s.settings.iosShortcut = installed;
    if (installed && !s.settings.shortcutName) s.settings.shortcutName = SHORTCUT_NAME;
  });
}

/**
 * iOS Focus filter: if a Focus with the Moda Gir filter turned on in the last 15 minutes,
 * returns the session length to start (once per activation). Otherwise null.
 */
async function focusFilterRequest() {
  if (platform !== "ios") return null;
  const { filter } = await getSilenceStatus();
  const state = getState();
  if (!filter?.autoStart || state.session) return null;
  if (filter.changedAt <= state.filterConsumedAt || Date.now() - filter.changedAt > FILTER_WINDOW_MS) return null;
  update(s => { s.filterConsumedAt = filter.changedAt; });
  return filter.minutes;
}

/**
 * Wires app events. `startFocus(minutes)` starts a session and shows it; `startNow()` shows the clock,
 * starting an open session ("Acil Durum") if none is running.
 * @param {{ navigate: Function, render: Function, startFocus: (minutes: number) => void, startNow: () => void }} app
 */
export async function connectSilence(app) {
  if (platform === "web") return;

  const onForeground = async () => {
    if (isAndroid) {
      await syncAndroid();
      // Back from the settings, where the permission may just have been given.
      const { session } = getState();
      if (session?.silenceState === "needs-permission" && getState().settings.dndReady) await silenceOn(session, { resumed: true });
    }
    const minutes = await focusFilterRequest();
    if (minutes) app.startFocus(minutes);
    // Only the home screen shows things that may have changed meanwhile (Do Not Disturb, the session). Every other
    // screen stays as it was left: a redraw would drop a finished session's card, a chosen time, the gaze or the tape.
    else if (currentPath() === "/") app.render({ keepScroll: true });
  };
  App.addListener("resume", onForeground);

  // Coming back from Shortcuts: modagir://odak[/sessiz][?errorMessage=…]
  App.addListener("appUrlOpen", ({ url }) => {
    const parsed = new URL(url);
    // The home screen widget (ios/App/ModaGirWidget, android/…/ModaGirWidget.java):
    //   modagir://focus  → the clock: the session already running, or a new one that starts at once;
    //   modagir://random → a random strategy, a different one each time, like the home screen's "rastgele bir moda sok".
    if (parsed.host === "focus") {
      app.startNow();
      return;
    }
    if (parsed.host === "random") {
      const pick = randomStrategy();
      app.navigate(pick ? `/strateji/${pick.slug}` : "/stratejiler");
      return;
    }
    // A failed first try is retried with the other shortcut name; wait for that return instead.
    if (parsed.host !== "basla" && settleShortcut(parsed.searchParams.has("errorMessage"))) return;
    // The "Moda Gir" Siri / lock screen shortcut (views/reminders.js): modagir://basla
    // → today's strategy at its Dene step. The shortcut has already set Do Not Disturb itself.
    if (parsed.host === "basla") {
      app.navigate("/gunun-stratejisi");
      return;
    }
    // Back from the home screen toggle: modagir://ana
    if (parsed.host === "ana") {
      if (location.hash === "#/" || !location.hash) app.render({ keepScroll: true });
      else app.navigate("/");
      return;
    }
    // Back from the one-tap silence of a strategy: modagir://strateji/<slug>[?errorMessage=…]
    if (parsed.host === "strateji") {
      const slug = parsed.pathname.replace(/^\//, "");
      if (parsed.searchParams.has("errorMessage") && quick?.slug === slug) quick.state = "shortcut-error";
      if (location.hash === `#/strateji/${slug}`) app.render({ keepScroll: true }); // still there: refresh the status
      else app.navigate(`/strateji/${slug}`);
      return;
    }
    const session = getState().session;
    if (parsed.searchParams.has("errorMessage") && session) {
      if (session.open) markDnd(false);
      report(session.startedAt, "shortcut-error");
    }
    app.navigate(parsed.pathname === "/sessiz" ? "/odak/sessiz" : "/odak");
  });

  if (isAndroid) await syncAndroid();
  const minutes = await focusFilterRequest();
  if (minutes) app.startFocus(minutes);
}
