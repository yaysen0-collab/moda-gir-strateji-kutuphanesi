// Screen orientation (iPhone). The app is portrait; only the "Acil Durum" lock screen may turn sideways
// (focus-shield.js). Native side: ios/App/App/OrientationPlugin.swift. iPads and browsers rotate freely
// on their own, so there this does nothing.
import { registerPlugin } from "@capacitor/core";
import { platform } from "./device.js";

const Orientation = registerPlugin("ModaGirOrientation");
const isPhone = () => platform === "ios" && Math.min(screen.width, screen.height) < 700;

/** Whether the "turn the screen" button is useful here. */
export const canRotate = isPhone;

/**
 * "free": follows the phone; "landscape" / "portrait": turns the screen now and keeps it there,
 * also when the iPhone's own rotation lock is on.
 */
export function setOrientation(mode) {
  if (isPhone()) Orientation.setMode({ mode }).catch(() => {});
}
