// Home screen widget (iOS WidgetKit, ios/App/ModaGirWidget; Android, android/…/ModaGirWidget.java): the app shares
// the running session and its language (WidgetBridgePlugin.swift, WidgetPlugin.java); the widget draws the running time itself.
// Sent only when something the widget shows changes. On the web, or on an app build without the
// plugin, this does nothing.
import { Capacitor, registerPlugin } from "@capacitor/core";

const Widget = registerPlugin("ModaGirWidget");
let last = null;

/** Android only: { can: this launcher can add it from inside the app, added: it is on the home screen }. */
export const widgetStatus = () => Widget.status().catch(() => ({ can: false, added: false }));
/** Android only: the system's own "add to home screen" card. */
export const addWidget = () => Widget.add().then(() => true, () => false);

/** `session`: the store's session (or null); `lang`: "tr" | "en" | "es". */
export function syncWidget(session, lang) {
  if (!Capacitor.isNativePlatform()) return;
  const watch = Boolean(session?.stopwatch || session?.open); // counts up: a stopwatch or "Acil Durum"
  const paused = session?.pausedRemaining != null || (watch && session.pausedElapsed != null);
  const data = {
    // "Acil Durum" and a stopwatch count up, with no end.
    startedAt: watch && !paused ? Math.round((session.runFrom ?? session.startedAt) / 1000) : 0,
    endsAt: session && !watch && !paused ? Math.round(session.endAt / 1000) : 0,
    pausedSeconds: session && paused ? Math.ceil((watch ? session.pausedElapsed : session.pausedRemaining) / 1000) : 0,
    lang,
  };
  const key = JSON.stringify(data);
  if (key === last) return;
  last = key;
  Widget.update(data).catch(() => { last = null; });
}
