// Device features behind one interface: Capacitor plugins inside the iOS/Android
// app, browser APIs when running as a web page (npm run dev).
import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { KeepAwake } from "@capacitor-community/keep-awake";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

export const isNative = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform(); // "ios" | "android" | "web"

// ---------------------------------------------------------------- ekranı açık tutma

let wakeLock = null;
let wantAwake = false;

export async function keepAwake(on) {
  if (wantAwake === on) return;
  wantAwake = on;
  if (isNative) {
    await (on ? KeepAwake.keepAwake() : KeepAwake.allowSleep()).catch(() => {});
    return;
  }
  if (!on) {
    await wakeLock?.release().catch(() => {});
    wakeLock = null;
  } else {
    await requestWebWakeLock();
  }
}

async function requestWebWakeLock() {
  if (!("wakeLock" in navigator) || wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => { wakeLock = null; });
  } catch {
    // Denied (battery saver, hidden page). Retried when the page is visible again.
  }
}

// The browser drops its wake lock whenever the page is hidden.
document.addEventListener("visibilitychange", () => {
  if (!isNative && document.visibilityState === "visible" && wantAwake) requestWebWakeLock();
});

// ---------------------------------------------------------------- dokunsal geri bildirim

export function haptic(kind = "light") {
  if (isNative) {
    const done = kind === "success"
      ? Haptics.notification({ type: NotificationType.Success })
      : Haptics.impact({ style: ImpactStyle.Light });
    done.catch(() => {});
  } else {
    navigator.vibrate?.(kind === "success" ? [30, 60, 30] : 15);
  }
}

// ---------------------------------------------------------------- sistem çubukları

/** `dark` = the screen behind the status bar is dark, so its icons must be light. */
let barsDark = null;
export function setSystemBars(dark) {
  if (!isNative || barsDark === dark) return;
  barsDark = dark;
  SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
}

// ---------------------------------------------------------------- bildirimler

const FOCUS_NOTIFICATION = 1001;
// Bumped by every schedule/cancel, so a slow schedule (e.g. waiting on the permission
// prompt) can't resurrect a reminder for a session that was paused or ended meanwhile.
let reminderVersion = 0;

/** Asks once, at the moment it's needed (starting a focus session, turning on the daily trigger). */
async function notificationsAllowed({ ask = true } = {}) {
  let { display } = await LocalNotifications.checkPermissions();
  if (ask && (display === "prompt" || display === "prompt-with-rationale")) {
    ({ display } = await LocalNotifications.requestPermissions());
  }
  return display === "granted";
}

/** Notifies the user when a focus session ends while the app is in the background. */
export async function scheduleFocusEnd(endAt, body) {
  if (!isNative) return;
  const version = ++reminderVersion;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: FOCUS_NOTIFICATION }] });
    if (!(await notificationsAllowed()) || version !== reminderVersion) return;
    await LocalNotifications.schedule({
      notifications: [{
        id: FOCUS_NOTIFICATION,
        title: "Kaset sona erdi",
        body,
        schedule: { at: new Date(endAt), allowWhileIdle: true },
        extra: { route: "/odak" },
      }],
    });
  } catch {
    // The in-app timer still finishes the session; only the reminder is lost.
  }
}

export async function cancelFocusEnd() {
  if (!isNative) return;
  reminderVersion++;
  await LocalNotifications.cancel({ notifications: [{ id: FOCUS_NOTIFICATION }] }).catch(() => {});
}

// Daily start trigger (see triggers.js): one-shot reminders for the coming days, each with
// its own message, refreshed on every launch. Ids DAILY_BASE … DAILY_BASE + DAILY_DAYS - 1.
const DAILY_BASE = 2000;
export const DAILY_DAYS = 30;
const dailyIds = () => Array.from({ length: DAILY_DAYS }, (_, i) => ({ id: DAILY_BASE + i }));
let dailyVersion = 0;

/**
 * Replaces the scheduled daily reminders with `items` ({ at, title, body, route }).
 * Returns false when notifications are not allowed (or on the web).
 * `ask: false` (app launch) never shows the permission prompt.
 */
export async function scheduleDailyTriggers(items, { ask = true } = {}) {
  if (!isNative) return false;
  const version = ++dailyVersion;
  try {
    await LocalNotifications.cancel({ notifications: dailyIds() });
    if (!(await notificationsAllowed({ ask })) || version !== dailyVersion) return false;
    await LocalNotifications.schedule({
      notifications: items.slice(0, DAILY_DAYS).map((item, i) => ({
        id: DAILY_BASE + i,
        title: item.title,
        body: item.body,
        largeBody: item.body,
        schedule: { at: item.at },
        extra: { route: item.route },
      })),
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelDailyTriggers() {
  if (!isNative) return;
  dailyVersion++;
  await LocalNotifications.cancel({ notifications: dailyIds() }).catch(() => {});
}

// ---------------------------------------------------------------- uygulama yaşam döngüsü

/**
 * Connects native app events to the router.
 * @param {{ navigate: Function, currentPath: () => string }} app
 */
export function connectApp(app) {
  if (!isNative) return;

  // Android back button: leave the strategy/focus screen, then send the app to the background
  // (instead of closing it) so a running focus session keeps its state.
  App.addListener("backButton", ({ canGoBack }) => {
    if (app.currentPath() === "/") App.minimizeApp();
    else if (canGoBack) history.back();
    else app.navigate("/", { replace: true });
  });

  // Tapping a notification opens its screen directly: the focus timer, or a strategy's
  // "04 Dene" section (#/strateji/<slug>/4) for the daily start trigger.
  LocalNotifications.addListener("localNotificationActionPerformed", ({ notification }) => {
    const route = notification.extra?.route;
    if (!route) return;
    if (app.currentPath() === route) app.render();
    else app.navigate(route);
  });
}

// ---------------------------------------------------------------- takvim

const icsText = value => value.replace(/[\\;,]/g, match => "\\" + match).replace(/\r?\n/g, "\\n");
const pad = value => String(value).padStart(2, "0");
const floating = date => `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
const utcStamp = date => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

export function calendarFile({ title, description, start, minutes }) {
  const end = new Date(start.getTime() + minutes * 60_000);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Moda Gir//Uygulama//TR",
    "BEGIN:VEVENT",
    `UID:${crypto.randomUUID()}@modagir.app`,
    `DTSTAMP:${utcStamp(new Date())}`,
    `DTSTART:${floating(start)}`,
    `DTEND:${floating(end)}`,
    `SUMMARY:${icsText(title)}`,
    `DESCRIPTION:${icsText(description)}`,
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}

/** Web: downloads the .ics file. App: writes it to the cache and opens the share sheet. */
export async function saveCalendarEvent(event) {
  const body = calendarFile(event);
  if (isNative) {
    const { uri } = await Filesystem.writeFile({
      path: "moda-gir.ics", data: body, directory: Directory.Cache, encoding: Encoding.UTF8,
    });
    await Share.share({ title: event.title, files: [uri], dialogTitle: "Takvime ekle" });
    return;
  }
  const url = URL.createObjectURL(new Blob([body], { type: "text/calendar;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: "moda-gir.ics" });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
