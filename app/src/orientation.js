// Screen orientation (phones). The app is portrait; only the focus timer and its lock screen may turn
// sideways (views/focus.js, focus-shield.js). Native side: OrientationPlugin.swift (ios/App/App) and OrientationPlugin.java (android). Tablets and browsers rotate freely
// on their own, so there this does nothing.
import { registerPlugin } from "@capacitor/core";
import { platform } from "./device.js";

const Orientation = registerPlugin("ModaGirOrientation");
const isPhone = () => platform !== "web" && Math.min(screen.width, screen.height) < 700;

/** Whether the "turn the screen" button is useful here. */
export const canRotate = isPhone;

/**
 * "free": follows the phone; "landscape" / "portrait": turns the screen now and keeps it there,
 * also when the phone's own rotation lock is on.
 */
export function setOrientation(mode) {
  if (isPhone()) Orientation.setMode({ mode }).catch(() => {});
}

let holders = 0;
let allowed = "portrait";
let settling = null;
function settle() {
  clearTimeout(settling);
  settling = setTimeout(() => {
    const mode = holders ? "free" : "portrait";
    if (mode !== allowed) setOrientation(allowed = mode);
  }, 0);
}

/**
 * Lets the screen turn until the returned function is called. Screens overlap (the lock opens over the
 * timer, a screen redraws itself), so nothing changes while at least one still allows it.
 */
export function allowTurn() {
  let held = true;
  holders++;
  settle();
  return () => {
    if (!held) return;
    held = false;
    holders--;
    settle();
  };
}

/** The "turn the screen" button: sideways if upright, and back. */
export const turnScreen = () => setOrientation(matchMedia("(orientation: landscape)").matches ? "portrait" : "landscape");
export const TURN_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="9" width="11" height="12" rx="2.2"/><path d="M10 5.5h6.5a3 3 0 0 1 3 3V14M16.8 11.6l2.7 2.7 2.7-2.7"/></svg>';
