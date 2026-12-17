// "Tell me when a new strategy arrives": a push notification when a strategy is added. Off until the user turns it on.
// No account and no list of people: the phone joins a topic ("yeni-tr" | "yeni-en" | "yeni-es", its language) at
// Firebase Cloud Messaging, and one message to the topic reaches everyone in it (send-notification.mjs in the repo root).
// Turning it off leaves the topic and deletes the phone's notification token. iPhone app only.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { lang } from "./i18n.js";
import { getState, setSetting } from "./store.js";
import { refreshContent, strategies } from "./content.js";

// Registered by name, not imported from @capacitor-firebase/messaging: its web half would pull in the Firebase web SDK.
const Push = registerPlugin("FirebaseMessaging");
const isIos = Capacitor.getPlatform() === "ios";
const topic = `yeni-${lang}`;
const ROUTE = /^\/(?:strateji\/[a-z0-9-]+(?:\/[1-4])?|stratejiler)$/;

export const newsAvailable = isIos;
export const newsOn = () => Boolean(getState().settings.news.on);

/** The token can be asked for only after iOS has answered Apple's registration, a moment after launch. */
async function token() {
  for (let left = 5; ; left--) {
    try {
      return await Push.getToken();
    } catch (error) {
      if (!left) throw error;
      await new Promise(done => setTimeout(done, 900));
    }
  }
}

/** Resolves to "on" | "denied" (notifications not allowed) | "error" | "web". */
export async function turnNewsOn() {
  if (!isIos) return "web";
  try {
    const { receive } = await Push.requestPermissions();
    if (receive !== "granted") return "denied";
    await token();
    const { topic: old } = getState().settings.news;
    if (old && old !== topic) await Push.unsubscribeFromTopic({ topic: old }).catch(() => {});
    await Push.subscribeToTopic({ topic });
    setSetting("news", { on: true, asked: true, topic });
    return "on";
  } catch {
    return "error";
  }
}

export async function turnNewsOff() {
  setSetting("news", { ...getState().settings.news, on: false, asked: true });
  if (isIos) await leave();
}

/** Off for good once the token is gone: nothing can reach the phone. Without internet the topic stays noted and the next start tries again. */
async function leave() {
  const { topic: old } = getState().settings.news;
  if (old) await Push.unsubscribeFromTopic({ topic: old }).catch(() => {});
  if (newsOn()) return; // turned on again meanwhile
  try {
    await Push.deleteToken();
    if (!newsOn()) setSetting("news", { on: false, asked: true, topic: "" });
  } catch { /* connectNews tries again */ }
}

/** The one-time question on the strategies screen (views/strategies.js). */
export const shouldAskNews = () => isIos && !getState().settings.news.asked;
export const dontAskNews = () => setSetting("news", { ...getState().settings.news, asked: true });

/** Call once at start: opens the strategy of a tapped notification and follows a language change. */
export function connectNews({ navigate }) {
  if (!isIos) return;
  Push.addListener("notificationActionPerformed", async ({ notification }) => {
    const route = notification?.data?.route;
    if (!ROUTE.test(route ?? "")) return;
    // The strategy is newer than the app: fetch it first, so it opens instead of "not found".
    const slug = route.split("/")[2];
    const known = () => !slug || strategies.some(s => s.slug === slug);
    if (!known()) await refreshContent({ force: true });
    navigate(known() ? route : "/stratejiler");
  });
  const { on, topic: old } = getState().settings.news;
  if (on && old !== topic) turnNewsOn();
  else if (!on && old) leave(); // turned off without internet
}
