// One place for what the About screen, the feedback form and the privacy notes say.
import { version } from "../package.json";
import { BRAND, lang, t } from "./i18n.js";

export const APP_VERSION = version;
export const SUPPORT_EMAIL = "iletisim@modagir.app";

// Optional: a Formspree / webhook URL that accepts a JSON POST. Empty → the form hands the
// message to the mail app (mailto) and copies it to the clipboard. If you set this, update the
// privacy text below and the App Store privacy label (feedback then leaves the device directly).
export const FEEDBACK_ENDPOINT = "";

// Web (browser) build only: where the "Try this strategy in the app" cards send people.
// APP_STORE_URL set → "Open in the App Store" opens the store page (e.g. https://apps.apple.com/app/id…).
// Empty → APP_WAITLIST_URL (a waiting list / download page) is used with "Try it in the app";
// both empty → a "notify me when it's out" e-mail to SUPPORT_EMAIL. The native app never shows these.
export const APP_STORE_URL = "https://apps.apple.com/app/id6837970093";
export const APP_WAITLIST_URL = "";

// The full texts on the web (also the privacy policy URL in App Store Connect).
// English: the site's /en pages (en/privacy.html, en/terms.html). Spanish: es/privacidad.html; the terms are in English.
export const PRIVACY_URL = `https://modagir.app/${{ tr: "gizlilik", es: "es/privacidad" }[lang] ?? "en/privacy"}`;
export const TERMS_URL = lang === "tr" ? "https://modagir.app/kullanim-kosullari" : "https://modagir.app/en/terms";

export const TAGLINE = t("The science of focus · Read and try");

// First-launch card (views/station.js): how Moda Gir differs from a timer, and why it doesn't
// lock other apps. The website's "How it works" says the same (web_templates.py, build-web-pages.py).
export const WELCOME_COMPARE = [
  { name: t("Ordinary timers (Pomodoro / Forest)"), text: t("They keep time once you're already at your desk. If getting started is the hard part, they don't help.") },
  { name: BRAND, us: true, text: t("Not just a timer: short reads on focus research, each with its peer-reviewed source, and a station that turns on Do Not Disturb in one tap so you can try what you read right away.") },
];
export const WELCOME_NO_LOCK =
  t("We don't technically lock other apps. Instead, Do Not Disturb, physical distance and an iOS Shortcut help you get your phone off the desk entirely.");

// Short form, shown on the home screen footer.
export const PRIVACY_SHORT =
  t("Taped In needs no account or sign-in. Every note you write on your cards, your focus history and your preferences stay on your own device; nothing is sent to a server or shared with third parties.");

// Full policy, shown on the About screen (and mirrored in public/gizlilik.html for the store URL).
export const PRIVACY_POLICY = [
  [t("Summary"), t("Taped In asks for no account, login or sign-up. It shows no ads and uses no analytics or tracking tools. The only information that leaves your device is the notification token used if you turn on notifications about new strategies or magazine issues; it doesn't identify you.")],
  [t("What stays on your device"), t("Your card notes, focus session history and preferences (e.g. sound, Do Not Disturb setting) are stored only on this device: in the app's storage on your phone, or in localStorage in a browser. This data is never sent to a server or shared with third parties. Deleting the app or clearing your browser data erases it permanently.")],
  [t("Permissions"), t("Notification permission is used only to let you know when a focus session ends and, if you turn it on, to show your daily focus reminder at the time you choose, the Sunday evening notice of your week or notifications about new strategies and magazine issues; reminders are scheduled on your device, not sent from a server. Adding to your calendar opens your device's own calendar screen or a calendar file; Taped In never reads your calendar.")],
  [t("New strategy and magazine notifications"), t("These notifications are off by default. If you turn them on, a random notification token created for your device and your chosen language are shared with Google Firebase Cloud Messaging and Apple so the notification can be delivered. Your name, email, notes and focus history are never sent, and the token isn't used for ads or tracking. Turning them all off deletes the token.")],
  [t("Content updates"), t("To get new strategies and stories without waiting for an App Store update, the app occasionally downloads content files from modagir.app. These requests carry no account, identity or notes from your device; as with any web request, the site's hosting provider (Google Firebase Hosting) keeps the IP address and request time in short-lived server logs.")],
  [t("Live totals on the home screen"), t("The home screen shows how many people we have written to. To keep the numbers current, the app occasionally asks Google (Google Apps Script) for the three totals. Nothing about you, your notes or your use of the app is sent; as with any web request, Google sees the IP address, device type and request time. We don't record them.")],
  [t("Feedback"), t("When you send the feedback form, your message opens ready to go in your mail app; it only reaches us (with your email address, if you choose) when you tap Send. We use these emails only to reply and to improve the app.")],
  [t("Children"), t("Taped In is not directed at children and does not knowingly collect personal data from anyone.")],
  [t("Website and cookie preferences"), t("This policy covers the iOS app, which uses no analytics or tracking tools. On the modagir.app website, anonymous, cookie-free visit statistics are collected with Umami Analytics only if you tap “Accept” on the cookie notice. Details and the KVKK (Turkish data protection) notice: modagir.app/en/privacy")],
  [t("Contact"), t("Data controller: Taped In (Moda Gir), Adapazarı / Sakarya, Türkiye. For questions and deletion requests: {email}", { email: SUPPORT_EMAIL })],
];
