// Silencing the phone during focus sessions ("04 Dene" → one tap).
//   iOS:     no public API exists. We run the user's "Moda Gir Odak" shortcut via
//            x-callback-url, and a Focus filter can start a session when a Focus turns on.
//   Web:     the user is asked to switch it on by hand.
import { registerPlugin } from "@capacitor/core";
import { App } from "@capacitor/app";
import { getState, setSetting, update } from "./store.js";
import { platform } from "./device.js";
import { t } from "./i18n.js";
import { randomStrategy } from "./content.js";

const FocusMode = registerPlugin("FocusMode", {
  web: () => ({ getStatus: async () => ({ platform: "web" }) }),
});

// The shortcut the user builds by hand (views/silence-setup.js). The setup screen asks for the name in the
// app language; the native plugin (FocusModePlugin.swift) accepts exactly these two names.
export const SHORTCUT_NAMES = ["Moda Gir Odak", "Taped In Focus"];
export const SHORTCUT_NAME = t("Moda Gir Odak");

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

  if (platform === "ios") {
    if (resumed) return; // the shortcut already set the Focus for the whole session
    if (!getState().settings.iosShortcut) return report(startedAt, "ios-setup");
    try {
      await runShortcut(String(session.minutes), RETURN_URL);
      report(startedAt, "shortcut");
    } catch {
      report(startedAt, "shortcut-error");
    }
  } else {
    report(startedAt, "manual");
  }
}

/** Called when a session pauses or ends. Nothing to undo on iOS: the shortcut's Focus ends on its own timer. */
export async function silenceOff() {}

// ---------------------------------------------------------------- sayaçsız Rahatsız Etme ("silence" aksiyonu)

/** Without a timer, Do Not Disturb still switches itself off after this long, so it is never forgotten. */
export const QUICK_SILENCE_MINUTES = 180;
let quick = null; // { slug, state } of the last one-tap silence, shown again after a re-render

/** The last one-tap silence result for this strategy, or null. */
export const quickSilenceState = slug => (quick?.slug === slug ? quick.state : null);

/**
 * Turns Do Not Disturb on without starting a focus session.
 * Resolves to "shortcut" | "ios-setup" | "shortcut-error" | "manual".
 */
export async function quickSilence(slug) {
  let state = "manual";
  if (platform === "ios") {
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
  if (state === "shortcut") markDnd(true);
  return state;
}

// ---------------------------------------------------------------- ana ekrandaki Aç / Kapat düğmesi

/** Saved so the home screen shows the state at once: { on, until } (until 0 = no known end). */
function markDnd(on) {
  setSetting("dnd", on ? { on: true, until: Date.now() + QUICK_SILENCE_MINUTES * 60_000 } : { on: false, until: 0 });
}

/** Whether Do Not Disturb is on, as far as the app knows. */
export function dndActive() {
  const dnd = getState().settings.dnd;
  return Boolean(dnd?.on) && (!dnd.until || dnd.until > Date.now());
}

/**
 * Toggle "on". Resolves to "shortcut" | "ios-setup" | "shortcut-error" | "manual".
 * Like the strategy button, it switches itself off after QUICK_SILENCE_MINUTES so it is never forgotten.
 */
export async function dndOn() {
  let state = "manual";
  if (platform === "ios") {
    if (!getState().settings.iosShortcut) return "ios-setup";
    try {
      await runShortcut(String(QUICK_SILENCE_MINUTES), "modagir://ana");
      state = "shortcut";
    } catch {
      return "shortcut-error";
    }
  }
  if (state === "shortcut") markDnd(true);
  return state;
}

/** Toggle "off", from the same button. */
export async function dndOff() {
  if (platform === "ios" && getState().settings.iosShortcut) {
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
  setSetting("dndReady", installed);
}

/**
 * Whether one tap can silence the phone on this device:
 * iOS → the user set up the shortcut; web → never.
 * The answer is cached in settings.dndReady so the home screen can render without waiting.
 */
export async function refreshSilenceReady() {
  let ready = false;
  if (platform === "ios") ready = Boolean(getState().settings.iosShortcut);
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
    const minutes = await focusFilterRequest();
    if (minutes) app.startFocus(minutes);
    else app.render({ keepScroll: true });
  };
  App.addListener("resume", onForeground);

  // Coming back from Shortcuts: modagir://odak[/sessiz][?errorMessage=…]
  App.addListener("appUrlOpen", ({ url }) => {
    const parsed = new URL(url);
    // The home screen widget (ios/App/ModaGirWidget):
    //   modagir://focus  → the running cassette, or today's strategy at its Dene step (the cassette);
    //   modagir://random → a random strategy, like the home screen's "rastgele bir moda sok".
    if (parsed.host === "focus") {
      app.navigate(getState().session ? "/odak" : "/gunun-stratejisi");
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
    if (parsed.searchParams.has("errorMessage") && session) report(session.startedAt, "shortcut-error");
    app.navigate(parsed.pathname === "/sessiz" ? "/odak/sessiz" : "/odak");
  });

  const minutes = await focusFilterRequest();
  if (minutes) app.startFocus(minutes);
}
