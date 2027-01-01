// "Tell me when a new strategy / a new magazine issue arrives": a push notification. Two switches, both off until
// the user turns them on. No account and no list of people: the phone joins a topic in its language
// ("yeni-tr" for strategies, "dergi-tr" for the magazine; also -en, -es) at Firebase Cloud Messaging, and one
// message to the topic reaches everyone in it (send-notification.mjs in the repo root). Turning a switch off leaves
// its topic; with both off the phone's notification token is deleted. In the app only; on Android only in a build made with the
// Firebase file (android/app/google-services.json), which vite.config.js looks for.
import { Capacitor, registerPlugin } from "@capacitor/core";
import { lang, t } from "./i18n.js";
import { getState, setSetting } from "./store.js";
import { refreshContent, strategies } from "./content.js";
import { issueById, refreshMagazine } from "./magazine.js";

// Registered by name, not imported from @capacitor-firebase/messaging: its web half would pull in the Firebase web SDK.
const Push = registerPlugin("FirebaseMessaging");
const isAndroid = Capacitor.getPlatform() === "android";
/** Whether this app can receive pushes at all. Without it the switches and the questions are not shown. */
export const canPush = Capacitor.getPlatform() === "ios" || (isAndroid && __ANDROID_PUSH__);
// Setting name in the store -> topic name.
const TOPICS = { news: `yeni-${lang}`, issues: `dergi-${lang}` };
const KINDS = Object.keys(TOPICS);
const ROUTE = /^\/(?:strateji\/[a-z0-9-]+(?:\/[1-4])?|stratejiler|dergi(?:\/[a-z0-9-]+)?)$/;

const DENIED = t("Notifications are off. You can turn them on in Settings › Taped In › Notifications.");
const ERROR = t("Couldn't turn it on. Check your connection and try again.");
const WEB = t("Reminders work in the Taped In iPhone app.");
export const NEWS_TEXT = {
  news: {
    ask: t("Want to know when a new strategy is added?"),
    on: t("✓ On · we'll let you know when a new strategy arrives."),
    off: t("Off. Turn it on to be notified only when a new strategy is added."),
    denied: DENIED, error: ERROR, web: WEB,
  },
  issues: {
    ask: t("Want to know when a new issue is out?"),
    on: t("✓ On · we'll let you know when a new issue is out."),
    off: t("Off. Turn it on to be notified only when a new issue is out."),
    denied: DENIED, error: ERROR, web: WEB,
  },
};

export const newsOn = kind => Boolean(getState().settings[kind].on);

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

/** `kind`: "news" | "issues". Resolves to "on" | "denied" (notifications not allowed) | "error" | "web". */
export async function turnNewsOn(kind) {
  if (!canPush) return "web";
  const topic = TOPICS[kind];
  try {
    const { receive } = await Push.requestPermissions();
    if (receive !== "granted") return "denied";
    await token();
    // The channel named in AndroidManifest.xml: what the phone's notification settings call these.
    if (isAndroid) await Push.createChannel({ id: "yenilikler", name: t("New strategies and issues"), importance: 3 }).catch(() => {});
    const { topic: old } = getState().settings[kind];
    if (old && old !== topic) await Push.unsubscribeFromTopic({ topic: old }).catch(() => {});
    await Push.subscribeToTopic({ topic });
    setSetting(kind, { on: true, asked: true, topic });
    return "on";
  } catch {
    return "error";
  }
}

export async function turnNewsOff(kind) {
  setSetting(kind, { ...getState().settings[kind], on: false, asked: true });
  if (canPush) await leave(kind);
}

/**
 * Leaves the topic. With every switch off the token goes too: nothing can reach the phone then.
 * Without internet the topic stays noted and the next start tries again (connectNews).
 */
async function leave(kind) {
  const { topic: old } = getState().settings[kind];
  try {
    if (KINDS.some(newsOn)) { // the token is still needed
      if (old) await Push.unsubscribeFromTopic({ topic: old });
    } else {
      if (old) await Push.unsubscribeFromTopic({ topic: old }).catch(() => {});
      if (KINDS.some(newsOn)) return; // turned on again meanwhile
      await Push.deleteToken();
    }
    if (!newsOn(kind)) setSetting(kind, { on: false, asked: true, topic: "" });
  } catch { /* connectNews tries again */ }
}

/** The one-time question on the Strategies and Magazine tabs (news-ask.js). */
export const shouldAskNews = kind => canPush && !getState().settings[kind].asked;
export const dontAskNews = kind => setSetting(kind, { ...getState().settings[kind], asked: true });

/** What a tapped notification opens: it is newer than the app, so it is fetched first and doesn't open as "not found". */
async function arrival(route) {
  const [, section, id] = route.split("/");
  if (!id) return route;
  const known = section === "dergi" ? () => issueById.has(id) : () => strategies.some(s => s.slug === id);
  if (!known()) await (section === "dergi" ? refreshMagazine({ force: true }) : refreshContent({ force: true }));
  return known() ? route : section === "dergi" ? "/dergi" : "/stratejiler";
}

/** Call once at start: opens what a tapped notification is about and follows a language change. */
export async function connectNews({ navigate }) {
  if (!canPush) return;
  Push.addListener("notificationActionPerformed", async ({ notification }) => {
    const route = notification?.data?.route;
    if (ROUTE.test(route ?? "")) navigate(await arrival(route));
  });
  for (const kind of KINDS) {
    const { on, topic: old } = getState().settings[kind];
    if (on && old !== TOPICS[kind]) await turnNewsOn(kind);
    else if (!on && old) await leave(kind); // turned off without internet
  }
}
