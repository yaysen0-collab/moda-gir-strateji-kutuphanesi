// Language: Turkish (source) or English. Fixed for the whole launch; switching reloads the app.
// Order: ?lang=tr|en in the address (testing) → the user's choice (About screen) → the device
// language (Turkish devices get Turkish, every other language gets English).
//
// UI strings are written in Turkish in the code and wrapped in t(): the Turkish text is the key
// (gettext style), so the Turkish app is exactly what the code says. English lives in
// locales/en.js. Placeholders: t("{n} dk okuma", { n: 3 }). An English entry may be a function
// of the same values (plurals). Strategy and article texts come from content/en/*.json.
import EN from "./locales/en.js";

export const LANGS = ["tr", "en"];
const KEY = "modagir.lang";

function detect() {
  try {
    const query = new URLSearchParams(location.search).get("lang");
    if (LANGS.includes(query)) {
      localStorage.setItem(KEY, query);
      return query;
    }
    const saved = localStorage.getItem(KEY);
    if (LANGS.includes(saved)) return saved;
  } catch { /* storage blocked: fall back to the device language */ }
  const device = (navigator.languages?.[0] || navigator.language || "tr").toLowerCase();
  return device.startsWith("tr") ? "tr" : "en";
}

export const lang = detect();
export const isEnglish = lang === "en";
/** The app's name: "Moda Gir" in Turkish, "Taped In" in English. BRAND_MARK is the logo wordmark. */
export const BRAND = isEnglish ? "Taped In" : "Moda Gir";
export const BRAND_MARK = isEnglish ? "TAPED IN" : "MODA GİR";
document.title = BRAND;
// index.html shows the splash before any script runs; give it the wordmark of this language.
const splashWord = document.querySelector(".splash-word");
if (splashWord) splashWord.textContent = BRAND_MARK;
/** BCP 47 locale for dates, times and lower-casing. */
export const LOCALE = isEnglish ? "en-US" : "tr-TR";
document.documentElement.lang = lang;

/** The user picked a language on the About screen: remember it and restart in it. */
export function setLang(next) {
  if (!LANGS.includes(next) || next === lang) return;
  try { localStorage.setItem(KEY, next); } catch { /* still switch for this launch */ }
  const url = new URL(location.href);
  if (url.searchParams.has("lang")) {
    url.searchParams.delete("lang"); // a test ?lang= would otherwise win again
    location.replace(url.href);
  } else {
    location.reload();
  }
}

const fill = (text, vars) => (vars ? text.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match)) : text);

const missing = new Set();

/** Translates a Turkish UI string (see the note above). */
export function t(source, vars) {
  if (!isEnglish) return fill(source, vars);
  const entry = EN[source];
  if (entry === undefined) {
    if (import.meta.env.DEV && !missing.has(source)) {
      missing.add(source);
      console.warn(`[i18n] missing English text: ${JSON.stringify(source)}`);
    }
    return fill(source, vars);
  }
  return typeof entry === "function" ? entry(vars ?? {}) : fill(entry, vars);
}

/** Every key used so far without an English text (dev check: `__i18nMissing()` in the console). */
if (import.meta.env.DEV) window.__i18nMissing = () => [...missing];
