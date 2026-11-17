// Device features behind one interface. These are the web implementations;
// step 4 swaps in Capacitor plugins (keep-awake, haptics, local notifications,
// filesystem/share) and step 5 adds Do Not Disturb / Focus support.

let wakeLock = null;
let wantAwake = false;

export async function keepAwake(on) {
  wantAwake = on;
  if (!on) {
    await wakeLock?.release().catch(() => {});
    wakeLock = null;
    return;
  }
  if (!("wakeLock" in navigator) || wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => { wakeLock = null; });
  } catch {
    // Denied (battery saver, hidden page). Retried when the page is visible again.
  }
}

// The browser drops the wake lock whenever the page is hidden.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && wantAwake) keepAwake(true);
});

export function haptic(kind = "light") {
  const patterns = { light: 15, success: [30, 60, 30] };
  navigator.vibrate?.(patterns[kind] ?? 15);
}

/** How the app can help silence notifications on this device. */
export function silenceSupport() {
  return { mode: "manual" }; // native: "android-dnd" | "ios-shortcut"
}

const icsText = value => value.replace(/[\\;,]/g, match => "\\" + match).replace(/\r?\n/g, "\\n");
const pad = value => String(value).padStart(2, "0");
const floating = date => `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
const utcStamp = date => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

export function saveCalendarEvent({ title, description, start, minutes }) {
  const end = new Date(start.getTime() + minutes * 60_000);
  const body = [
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
  const url = URL.createObjectURL(new Blob([body], { type: "text/calendar;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: "moda-gir.ics" });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
