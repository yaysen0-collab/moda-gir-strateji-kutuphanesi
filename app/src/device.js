// Device features behind one interface: Capacitor plugins inside the iPhone and
// Android apps, browser APIs when running as a web page (npm run dev).
import { Capacitor, SystemBars, SystemBarsStyle, registerPlugin } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { KeepAwake } from "@capacitor-community/keep-awake";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { CapacitorCalendar } from "@ebarooni/capacitor-calendar";
import { BRAND, lang, t } from "./i18n.js";

export const isNative = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform(); // "ios" | "android" | "web"

// ---------------------------------------------------------------- keep the screen on

let wakeLock = null;
let wantAwake = false;

/** Whether something already asked to keep the screen on (a running focus session). */
export const keptAwake = () => wantAwake;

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

// ---------------------------------------------------------------- focus

/**
 * Moves focus to a screen's heading (so screen readers announce it), but only when the page
 * already has focus. In an embedded preview (an iframe beside the code editor), focus() on
 * page load would pull the keyboard away from the editor on every live reload.
 */
export function focusHeading(root, selector = "[data-autofocus]") {
  if (!document.hasFocus()) return;
  root.querySelector(selector)?.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- haptics

export function haptic(kind = "light") {
  if (isNative) {
    const done = kind === "success" ? Haptics.notification({ type: NotificationType.Success })
      : kind === "warning" ? Haptics.notification({ type: NotificationType.Warning })
      : Haptics.impact({ style: ImpactStyle.Light });
    done.catch(() => {});
  } else {
    navigator.vibrate?.(kind === "success" ? [30, 60, 30] : kind === "warning" ? [20, 40, 20, 40, 20] : 15);
  }
}

// ---------------------------------------------------------------- system bars

/** `dark` = the screen behind the status bar is dark, so its icons must be light. */
let barsDark = null;
export function setSystemBars(dark) {
  if (!isNative || barsDark === dark) return;
  barsDark = dark;
  SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {});
}
// Android rebuilds the window when the user changes the text size in the settings, and may forget the colour.
if (platform === "android") document.addEventListener("visibilitychange", () => {
  const dark = barsDark;
  if (document.visibilityState !== "visible" || dark === null) return;
  barsDark = null;
  setSystemBars(dark);
});

// ---------------------------------------------------------------- notifications

// Android sorts notifications into channels the user can tune one by one, shows long text only when asked to, and
// would throw the user into its settings for an exact alarm that isn't allowed; on the iPhone nothing is added.
const channels = () => [
  { id: "odak", name: t("End of a focus session"), importance: 4, vibration: true },
  { id: "hatirlatici", name: t("Reminders (channel)"), importance: 3 },
];
async function schedule(notification, { channelId = "hatirlatici", wanted = () => true } = {}) {
  if (platform === "android") {
    const { exact_alarm: exact } = await LocalNotifications.checkExactNotificationSetting().catch(() => ({}));
    notification = { ...notification, channelId, largeBody: notification.body, isExactNotification: exact === "granted" };
    if (!wanted()) return; // cancelled while asking
  }
  await LocalNotifications.schedule({ notifications: [notification] });
}

/** Android 12+: the system screen where alarms on the minute are allowed. Resolves true if it opened. */
export const openAlarmSettings = () => LocalNotifications.changeExactNotificationSetting().then(() => true, () => false);

const FOCUS_NOTIFICATION = 1001;
// Bumped by every schedule/cancel, so a slow schedule (e.g. waiting on the permission
// prompt) can't resurrect a reminder for a session that was paused or ended meanwhile.
let reminderVersion = 0;

/** Asks once, at the moment it's needed (starting a focus session). */
async function notificationsAllowed() {
  let { display } = await LocalNotifications.checkPermissions();
  if (display === "prompt" || display === "prompt-with-rationale") {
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
    await schedule({
      id: FOCUS_NOTIFICATION,
      title: t("Tape finished"),
      body,
      schedule: { at: new Date(endAt), allowWhileIdle: true },
      extra: { route: "/odak" },
    }, { channelId: "odak", wanted: () => version === reminderVersion });
  } catch {
    // The in-app timer still finishes the session; only the reminder is lost.
  }
}

export async function cancelFocusEnd() {
  if (!isNative) return;
  reminderVersion++;
  await LocalNotifications.cancel({ notifications: [{ id: FOCUS_NOTIFICATION }] }).catch(() => {});
}

// Daily focus reminder: one repeating local notification at the chosen time. Tapping it opens
// "#/gunun-stratejisi", which resolves to that day's strategy at its Dene step (main.js).
const DAILY_NOTIFICATION = 1002;
export const DAILY_ROUTE = "/gunun-stratejisi";

/**
 * Schedules (or replaces) the daily reminder at "HH:MM". Resolves to
 * "scheduled" | "denied" (notifications not allowed) | "web" (browser: not available) | "error".
 */
export async function scheduleDailyReminder(time) {
  if (!isNative) return "web";
  const [hour, minute] = time.split(":").map(Number);
  try {
    await LocalNotifications.cancel({ notifications: [{ id: DAILY_NOTIFICATION }] });
    if (!(await notificationsAllowed())) return "denied";
    await schedule({
      id: DAILY_NOTIFICATION,
      title: t("Taped In · Daily focus"),
      body: t("Today's strategy is ready. Tap to jump straight to the Try step, and let's get through the first 30 seconds together."),
      schedule: { on: { hour, minute }, allowWhileIdle: true },
      extra: { route: DAILY_ROUTE },
    });
    return "scheduled";
  } catch {
    return "error";
  }
}

export async function cancelDailyReminder() {
  if (!isNative) return;
  await LocalNotifications.cancel({ notifications: [{ id: DAILY_NOTIFICATION }] }).catch(() => {});
}

// "Pushing my limits", own goal: one reminder at the chosen time if the day isn't closed by then.
// series.js replaces it whenever the goal, the time or the day changes, and cancels it once the day is closed.
const SERIES_NOTIFICATION = 1003;
let seriesVersion = 0;

/** Resolves to "scheduled" | "denied" | "web" | "error". */
export async function scheduleSeriesReminder(at, title, body) {
  if (!isNative) return "web";
  const version = ++seriesVersion;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: SERIES_NOTIFICATION }] });
    if (!(await notificationsAllowed())) return "denied";
    if (version !== seriesVersion) return "scheduled";
    await schedule({
      id: SERIES_NOTIFICATION,
      title,
      body,
      schedule: { at: new Date(at), allowWhileIdle: true },
      extra: { route: "/seri/gun" },
    }, { wanted: () => version === seriesVersion });
    return "scheduled";
  } catch {
    return "error";
  }
}

export async function cancelSeriesReminder() {
  if (!isNative) return;
  seriesVersion++;
  await LocalNotifications.cancel({ notifications: [{ id: SERIES_NOTIFICATION }] }).catch(() => {});
}

// The week's tape, Sunday evening (week.js replaces it after every session and decides if there is one to announce).
const WEEK_NOTIFICATION = 1004;
let weekVersion = 0;

/** May notifications be shown? Asks the user if they haven't been asked. "granted" | "denied" | "web" | "error" */
export async function askNotifications() {
  if (!isNative) return "web";
  try { return (await notificationsAllowed()) ? "granted" : "denied"; } catch { return "error"; }
}

/** Never asks for permission: it runs in the background of other things. */
export async function scheduleWeekNotice(at, title, body, route) {
  if (!isNative) return;
  const version = ++weekVersion;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: WEEK_NOTIFICATION }] });
    const { display } = await LocalNotifications.checkPermissions();
    if (display !== "granted" || version !== weekVersion) return;
    await schedule({ id: WEEK_NOTIFICATION, title, body, schedule: { at, allowWhileIdle: true }, extra: { route } }, { wanted: () => version === weekVersion });
  } catch {
    // Only the notice is lost; the tape is on the home screen all the same.
  }
}

export async function cancelWeekNotice() {
  if (!isNative) return;
  weekVersion++;
  await LocalNotifications.cancel({ notifications: [{ id: WEEK_NOTIFICATION }] }).catch(() => {});
}

// ---------------------------------------------------------------- app lifecycle

/**
 * Connects native app events to the router.
 * @param {{ navigate: Function, currentPath: () => string }} app
 */
export function connectApp(app) {
  if (!isNative) return;

  if (platform === "android") for (const channel of channels()) LocalNotifications.createChannel(channel).catch(() => {});
  LocalNotifications.addListener("localNotificationActionPerformed", ({ notification }) => {
    const route = notification.extra?.route;
    if (route) app.navigate(route);
  });
}

// ---------------------------------------------------------------- calendar

const icsText = value => value.replace(/[\\;,]/g, match => "\\" + match).replace(/\r?\n/g, "\\n");
const pad = value => String(value).padStart(2, "0");
const floating = date => `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
const utcStamp = date => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

export function calendarFile({ title, description, start, minutes }) {
  const end = new Date(start.getTime() + minutes * 60_000);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:-//${BRAND}//App//${lang.toUpperCase()}`,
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

/** A Google Calendar "new event" link (works on every platform, opens the app or the web). */
export function googleCalendarUrl({ title, description, start, minutes }) {
  const end = new Date(start.getTime() + minutes * 60_000);
  const params = new URLSearchParams({
    action: "TEMPLATE", text: title, details: description, dates: `${floating(start)}/${floating(end)}`,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** Thrown when the user closed the iOS calendar editor without saving. */
export class CalendarCancelled extends Error {}

/**
 * iOS: opens the built-in Calendar "New Event" editor (EventKitUI), filled in.
 * Works without Google Calendar. Asks for write access once; resolves "native" when saved,
 * throws CalendarCancelled when the user taps Cancel, any other error when it can't open.
 */
async function nativeCalendarEditor({ title, description, start, minutes }) {
  const { result } = await CapacitorCalendar.checkPermission({ scope: "writeCalendar" });
  let state = result;
  if (state !== "granted") ({ result: state } = await CapacitorCalendar.requestWriteOnlyCalendarAccess());
  if (state !== "granted") throw new Error("calendar-permission-denied");
  const { id } = await CapacitorCalendar.createEventWithPrompt({
    title, description,
    startDate: start.getTime(),
    endDate: start.getTime() + minutes * 60_000,
    alerts: [-10],
  });
  if (!id) throw new CalendarCancelled();
  return "native";
}

// Android: the phone's calendar app opens on its "new event" screen, filled in; no calendar permission is needed
// (android/…/NativeCalendarPlugin.java).
const AndroidCalendar = registerPlugin("NativeCalendar");
async function androidCalendarEditor({ title, description, start, minutes }) {
  await AndroidCalendar.insert({ title, description, begin: start.getTime(), end: start.getTime() + minutes * 60_000 });
  return "native";
}

/** iOS fallback: the .ics file goes to the share sheet ("Takvim'e Ekle" / Calendar). */
async function shareCalendarFile(event, body) {
  const { uri } = await Filesystem.writeFile({
    path: "moda-gir.ics", data: body, directory: Directory.Cache, encoding: Encoding.UTF8,
  });
  await Share.share({ title: event.title, files: [uri], dialogTitle: t("Add to calendar") });
  return "shared";
}

/**
 * Starts a real calendar entry and resolves to how it was handed over:
 *   "native"   iOS: saved from the built-in Calendar editor; Android: the calendar app is open, filled in
 *   "shared"   permission denied or no editor; the .ics file went to the share sheet
 *   "download" web: the .ics file was downloaded; opening it adds the event
 * Rejects (CalendarCancelled) if the user cancelled the editor, or if the share sheet was dismissed.
 */
export async function saveCalendarEvent(event) {
  const body = calendarFile(event);
  if (isNative) {
    try {
      return await (platform === "android" ? androidCalendarEditor : nativeCalendarEditor)(event);
    } catch (error) {
      if (error instanceof CalendarCancelled) throw error;
      return shareCalendarFile(event, body);
    }
  }
  const url = URL.createObjectURL(new Blob([body], { type: "text/calendar;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: "moda-gir.ics" });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "download";
}
