// Home screen widget (iOS WidgetKit, ios/App/ModaGirWidget): the app shares the running session and
// its language through the App Group (WidgetBridgePlugin.swift); the widget draws the running time itself.
// Sent only when something the widget shows changes. On the web, or on an app build without the
// plugin, this does nothing.
import { Capacitor, registerPlugin } from "@capacitor/core";

const Widget = registerPlugin("ModaGirWidget");
let last = null;

/** `session`: the store's session (or null); `lang`: "tr" | "en" | "es". */
export function syncWidget(session, lang) {
  if (!Capacitor.isNativePlatform()) return;
  const paused = session?.pausedRemaining != null;
  const data = {
    startedAt: session?.open ? Math.round(session.startedAt / 1000) : 0, // "Acil Durum": counts up, no end
    endsAt: session && !session.open && !paused ? Math.round(session.endAt / 1000) : 0,
    pausedSeconds: session && paused ? Math.ceil(session.pausedRemaining / 1000) : 0,
    lang,
  };
  const key = JSON.stringify(data);
  if (key === last) return;
  last = key;
  Widget.update(data).catch(() => { last = null; });
}
