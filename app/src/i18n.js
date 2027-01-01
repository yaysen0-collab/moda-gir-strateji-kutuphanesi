// Language: Turkish, English or Spanish. Fixed for the whole launch; switching reloads the app.
// Order: ?lang=tr|en|es in the address (testing) → the user's choice (About screen) → the device
// language (Turkish and Spanish devices get their own, every other language gets English).
//
// UI strings are written in English in the code and wrapped in t(): the English text is the key
// (gettext style), so the English app is exactly what the code says. The translations live in
// locales/tr.js and locales/es.js (same keys); locales/en.js only holds English plurals and keys with a
// context in brackets ("Home (tab)"). Placeholders: t("{n} min read", { n: 3 }). An entry may be a
// function of the same values (plurals). Strategy and article texts come from content/{,en/,es/}*.json.
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import ANDROID from "./locales/android.js";
import EN from "./locales/en.js";
import ES from "./locales/es.js";
import TR from "./locales/tr.js";

const isAndroid = Capacitor.getPlatform() === "android";
/** The Android app is in Turkish and English for now; a phone in Spanish gets English. */
export const LANGS = isAndroid ? ["tr", "en"] : ["tr", "en", "es"];
const KEY = "modagir.lang";

const deviceLang = (navigator.languages?.[0] || navigator.language || "tr").toLowerCase();
let queryLang = null; // ?lang= (testing) wins over the saved choice for this launch

function detect() {
  try {
    const query = new URLSearchParams(location.search).get("lang");
    if (LANGS.includes(query)) queryLang = query;
    if (LANGS.includes(query)) {
      localStorage.setItem(KEY, query);
      return query;
    }
    const saved = localStorage.getItem(KEY);
    if (LANGS.includes(saved)) return saved;
  } catch { /* storage blocked: fall back to the device language */ }
  return deviceLang.startsWith("tr") ? "tr" : LANGS.includes("es") && /^es\b/.test(deviceLang) ? "es" : "en";
}

export const lang = detect();
/** The value for this language, for texts with markup that don't go through t(): pick({ tr, en, es }). */
export const pick = values => values[lang];
const isTurkish = lang === "tr";
/** The app's name: "Moda Gir" in Turkish, "Taped In" in every other language. BRAND_MARK is the logo wordmark. */
export const BRAND = isTurkish ? "Moda Gir" : "Taped In";
export const BRAND_MARK = isTurkish ? "MODA GİR" : "TAPED IN";
document.title = BRAND;
// index.html shows the splash before any script runs; give it the wordmark of this language.
const splashWord = document.querySelector(".splash-word");
if (splashWord) splashWord.textContent = BRAND_MARK;
/** BCP 47 locale for dates, times and lower-casing. Spanish follows the phone's region (12 or 24 hour clock). */
export const LOCALE = pick({ tr: "tr-TR", en: "en-US", es: /^es-[a-z]{2}$/.test(deviceLang) ? deviceLang : "es" });
document.documentElement.lang = lang;

/**
 * The choice is kept in localStorage (read synchronously at start) and in Capacitor Preferences in the app
 * (native storage iOS doesn't purge with the web view's data). Call once after start: if Preferences holds a
 * different choice (localStorage was cleared), it is restored and the app restarts in it. Resolves true then.
 */
export async function syncLang() {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    if (queryLang) { await Preferences.set({ key: KEY, value: queryLang }); return false; }
    const { value } = await Preferences.get({ key: KEY });
    if (LANGS.includes(value)) {
      if (value === lang || sessionStorage.getItem(KEY + ".restored")) return false;
      localStorage.setItem(KEY, value);
      if (localStorage.getItem(KEY) !== value) return false; // storage blocked: no reload loop
      sessionStorage.setItem(KEY + ".restored", "1");
      location.reload();
      return true;
    }
    const saved = localStorage.getItem(KEY);
    if (LANGS.includes(saved)) await Preferences.set({ key: KEY, value: saved });
  } catch { /* keep the language of this launch */ }
  return false;
}

/** The user picked a language on the About screen: remember it and restart in it. */
export async function setLang(next) {
  if (!LANGS.includes(next) || next === lang) return;
  try { localStorage.setItem(KEY, next); } catch { /* still switch for this launch */ }
  if (Capacitor.isNativePlatform()) await Preferences.set({ key: KEY, value: next }).catch(() => {});
  const url = new URL(location.href);
  if (url.searchParams.has("lang")) {
    url.searchParams.delete("lang"); // a test ?lang= would otherwise win again
    location.replace(url.href);
  } else {
    location.reload();
  }
}

const fill = (text, vars) => (vars ? text.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match)) : text);

const TEXTS = { ...pick({ tr: TR, en: EN, es: ES }), ...(isAndroid && ANDROID[lang]) };
const missing = new Set();

/** Translates an English UI string (see the note above); a missing translation falls back to English. */
export function t(source, vars) {
  let entry = TEXTS[source];
  if (entry === undefined) {
    if (lang !== "en" && import.meta.env.DEV && !missing.has(source)) {
      missing.add(source);
      console.warn(`[i18n] missing ${lang} text: ${JSON.stringify(source)}`);
    }
    entry = EN[source] ?? source;
  }
  return typeof entry === "function" ? entry(vars ?? {}) : fill(entry, vars);
}

/** Every key used so far without a translation (dev check: `__i18nMissing()` in the console). */
if (import.meta.env.DEV) window.__i18nMissing = () => [...missing];
