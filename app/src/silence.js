// Silencing the phone during focus sessions ("04 Dene" → one tap).
//   Android: our FocusMode plugin switches Do Not Disturb on (priority only) and
//            restores it when the session pauses or ends, even if the app is closed.
//   iOS:     no public API exists. We run the user's "Moda Gir Odak" shortcut via
//            x-callback-url, and a Focus filter can start a session when a Focus turns on.
//   Web:     the user is asked to switch it on by hand.
import { registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";
import { getState, setSetting, update } from "./store.js";
import { platform } from "./device.js";

const FocusMode = registerPlugin("FocusMode", {
  web: () => ({ getStatus: async () => ({ platform: "web" }) }),
});

export const SHORTCUT_NAME = "Moda Gir Odak";
const RETURN_URL = "modagir://odak";
const FILTER_WINDOW_MS = 15 * 60_000;

export async function getSilenceStatus() {
  try {
    return await FocusMode.getStatus();
  } catch {
    return { platform: "web" };
  }
}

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

  if (platform === "android") {
    try {
      const { state } = await FocusMode.enable({ until: session.endAt });
      report(startedAt, state); // "on" | "already-on" | "needs-permission"
    } catch {
      report(startedAt, "manual");
    }
  } else if (platform === "ios") {
    if (resumed) return; // the shortcut already set the Focus for the whole session
    if (!getState().settings.iosShortcut) return report(startedAt, "ios-setup");
    try {
      await FocusMode.runShortcut({ name: SHORTCUT_NAME, input: String(session.minutes), returnUrl: RETURN_URL });
      report(startedAt, "shortcut");
    } catch {
      report(startedAt, "shortcut-error");
    }
  } else {
    report(startedAt, "manual");
  }
}

/** Called when a session pauses or ends. Android only undoes what the app itself switched on. */
export async function silenceOff() {
  if (platform === "android") await FocusMode.restore().catch(() => {});
}

// ---------------------------------------------------------------- sayaçsız Rahatsız Etme ("silence" aksiyonu)

/** Without a timer, Do Not Disturb still switches itself off after this long, so it is never forgotten. */
export const QUICK_SILENCE_MINUTES = 180;
let quick = null; // { slug, state } of the last one-tap silence, shown again after a re-render

/** The last one-tap silence result for this strategy, or null. */
export const quickSilenceState = slug => (quick?.slug === slug ? quick.state : null);

/**
 * Turns Do Not Disturb on without starting a focus session.
 * Resolves to "on" | "already-on" | "needs-permission" | "shortcut" | "ios-setup" | "shortcut-error" | "manual".
 */
export async function quickSilence(slug) {
  let state = "manual";
  if (platform === "android") {
    try {
      ({ state } = await FocusMode.enable({ until: Date.now() + QUICK_SILENCE_MINUTES * 60_000 }));
    } catch {
      state = "manual";
    }
  } else if (platform === "ios") {
    if (!getState().settings.iosShortcut) state = "ios-setup";
    else {
      try {
        await FocusMode.runShortcut({ name: SHORTCUT_NAME, input: String(QUICK_SILENCE_MINUTES), returnUrl: `modagir://strateji/${slug}` });
        state = "shortcut";
      } catch {
        state = "shortcut-error";
      }
    }
  }
  quick = { slug, state };
  if (["on", "already-on", "shortcut"].includes(state)) markDnd(true);
  return state;
}

// ---------------------------------------------------------------- ana ekrandaki Aç / Kapat düğmesi

/** Saved so the home screen shows the state at once: { on, until } (until 0 = no known end). */
function markDnd(on) {
  setSetting("dnd", on ? { on: true, until: Date.now() + QUICK_SILENCE_MINUTES * 60_000 } : { on: false, until: 0 });
}

/** Whether Do Not Disturb is on, as far as the app knows (Android corrects it with syncDnd). */
export function dndActive() {
  const dnd = getState().settings.dnd;
  return Boolean(dnd?.on) && (!dnd.until || dnd.until > Date.now());
}

/** Android can read the real state (it may have been changed in the system or ended on its own). */
export async function syncDnd() {
  if (platform !== "android") return dndActive();
  const { dndOn } = await getSilenceStatus();
  if (typeof dndOn === "boolean" && dndOn !== dndActive()) {
    setSetting("dnd", dndOn ? { on: true, until: 0 } : { on: false, until: 0 });
  }
  return dndActive();
}

/**
 * Toggle "on". Resolves to "on" | "already-on" | "needs-permission" | "shortcut" | "ios-setup" | "shortcut-error" | "manual".
 * Like the strategy button, it switches itself off after QUICK_SILENCE_MINUTES so it is never forgotten.
 */
export async function dndOn() {
  let state = "manual";
  if (platform === "android") {
    try {
      ({ state } = await FocusMode.enable({ until: Date.now() + QUICK_SILENCE_MINUTES * 60_000 }));
    } catch {
      state = "manual";
    }
  } else if (platform === "ios") {
    if (!getState().settings.iosShortcut) return "ios-setup";
    try {
      await FocusMode.runShortcut({ name: SHORTCUT_NAME, input: String(QUICK_SILENCE_MINUTES), returnUrl: "modagir://ana" });
      state = "shortcut";
    } catch {
      return "shortcut-error";
    }
  }
  if (["on", "already-on", "shortcut"].includes(state)) markDnd(true);
  return state;
}

/** Toggle "off", from the same button. */
export async function dndOff() {
  if (platform === "android") {
    await FocusMode.disable().catch(() => FocusMode.restore().catch(() => {}));
  } else if (platform === "ios" && getState().settings.iosShortcut) {
    // The shortcut keeps Do Not Disturb on for "input" minutes: 0 minutes ends it now.
    await FocusMode.runShortcut({ name: SHORTCUT_NAME, input: "0", returnUrl: "modagir://ana" }).catch(() => {});
  }
  markDnd(false);
}

export async function requestSilencePermission() {
  if (platform === "android") await FocusMode.requestPermission().catch(() => {});
}

/**
 * Android: opens the system Do Not Disturb settings directly (native intent; falls back to the
 * access screen). Resolves true if a system screen opened. iOS has no public link to Focus
 * settings (App-prefs URLs are private API), so there the in-app shortcut setup is the path.
 */
export async function openDndSettings() {
  if (platform !== "android") return false;
  try {
    await FocusMode.openSettings();
    return true;
  } catch {
    return FocusMode.requestPermission().then(() => true, () => false);
  }
}

/** The user said they silence the phone themselves (or dismissed the hint): never ask again. */
export const silenceAcknowledged = () => Boolean(getState().settings.silenceAck);
export const acknowledgeSilenceForGood = () => setSetting("silenceAck", true);

/** Runs the shortcut once, for testing it from the setup screen. */
export function testShortcut() {
  return FocusMode.runShortcut({ name: SHORTCUT_NAME, input: "1", returnUrl: `${RETURN_URL}/sessiz` });
}

export function setShortcutInstalled(installed) {
  update(s => { s.settings.iosShortcut = installed; });
  setSetting("dndReady", installed);
}

/**
 * Whether one tap can silence the phone on this device:
 * Android → Do Not Disturb access granted; iOS → the user set up the shortcut; web → never.
 * The answer is cached in settings.dndReady so the home screen can render without waiting.
 */
export async function refreshSilenceReady() {
  let ready = false;
  if (platform === "android") ready = (await getSilenceStatus()).permission === "granted";
  else if (platform === "ios") ready = Boolean(getState().settings.iosShortcut);
  if (getState().settings.dndReady !== ready) setSetting("dndReady", ready);
  return ready;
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
 * Wires app events. `startFocus(minutes)` starts a session and shows it.
 * @param {{ navigate: Function, render: Function, startFocus: (minutes: number) => void }} app
 */
export async function connectSilence(app) {
  if (platform === "web") return;

  const onForeground = async () => {
    const session = getState().session;
    // Android: the user may just have granted access in system settings.
    if (session?.silenceState === "needs-permission") await silenceOn(session, { resumed: true });
    const minutes = await focusFilterRequest();
    if (minutes) app.startFocus(minutes);
    else app.render({ keepScroll: true });
  };
  App.addListener("resume", onForeground);

  // Coming back from Shortcuts: modagir://odak[/sessiz][?errorMessage=…]
  App.addListener("appUrlOpen", ({ url }) => {
    const parsed = new URL(url);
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
    if (parsed.searchParams.has("errorMessage") && session) report(session.startedAt, "shortcut-error");
    app.navigate(parsed.pathname === "/sessiz" ? "/odak/sessiz" : "/odak");
  });

  const minutes = await focusFilterRequest();
  if (minutes) app.startFocus(minutes);
}
