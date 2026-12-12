// The strategy library and the original articles (content/*.json), read-only.
// In English, the text fields come from content/en/*.json (matched by id) over the Turkish file.
// The bundled files are the starting point; a newer copy from the site replaces them without an
// App Store update (remote-content.js, refreshContent below). Every document from the cache or
// the network is checked first, item by item, so bad data can never break a screen.
import trData from "@content/strategies.json";
import articleData from "@content/articles.json";
import enStrategies from "@content/en/strategies.json";
import enArticles from "@content/en/articles.json";
import { LOCALE, isEnglish, t } from "./i18n.js";
import { fetchContent, fingerprint, readCache, remoteEnabled, writeCache } from "./remote-content.js";

const isObject = value => value && typeof value === "object" && !Array.isArray(value);

/** `base` with the text in `over` laid on top: objects key by key, lists of objects by position. */
function overlay(base, over) {
  if (over === undefined) return base;
  if (Array.isArray(base) && Array.isArray(over)) {
    return base.every(isObject) ? base.map((item, i) => overlay(item, over[i])) : over;
  }
  if (isObject(base) && isObject(over)) {
    const out = { ...base };
    for (const [key, value] of Object.entries(over)) out[key] = overlay(base[key], value);
    return out;
  }
  return over;
}

/**
 * Items in the app language. A missing English entry keeps the Turkish one (and says so in dev);
 * an English entry that would make the item invalid is ignored.
 */
function localize(items, texts, valid) {
  if (!isEnglish) return items;
  return items.map(item => {
    if (!texts?.[item.id] && import.meta.env.DEV) console.warn(`[i18n] no English content for ${item.id}`);
    const merged = overlay(item, texts?.[item.id]);
    return valid(merged) ? merged : item;
  });
}

// Sounds the app no longer has (library, lo-fi): content naming one plays rain instead.
const RETIRED_SOUNDS = { library: "rain", lofi: "rain" };
const currentSounds = steps => steps?.try?.actions?.some(x => x.type === "ambient" && RETIRED_SOUNDS[x.sound])
  ? { ...steps, try: { ...steps.try, actions: steps.try.actions.map(x => (x.type === "ambient" && RETIRED_SOUNDS[x.sound] ? { ...x, sound: RETIRED_SOUNDS[x.sound] } : x)) } }
  : steps;

const coverFiles = import.meta.glob("@content/kapaklar/*.{jpg,png,webp}", {
  eager: true, query: "?url", import: "default",
});
const coverUrls = Object.fromEntries(
  Object.entries(coverFiles).map(([path, url]) => [path.split("/").pop(), url]),
);
// Original-content cover photos (app/assets/kapaklar/), bundled with the app: an article's
// "cover.src" names one by file name. A cover the bundle lacks (e.g. newer remote content) is skipped.
const photoFiles = import.meta.glob("../assets/kapaklar/*.{jpg,png,webp}", {
  eager: true, query: "?url", import: "default",
});
const photoUrls = Object.fromEntries(
  Object.entries(photoFiles).map(([path, url]) => [path.split("/").pop(), url]),
);
// Strategy cover photos (app/assets/stratejiler/): "photo.src" names one by file name; like the
// articles, downloaded content without the field keeps the photo this app ships for that strategy.
const strategyPhotoFiles = import.meta.glob("../assets/stratejiler/*.{jpg,png,webp}", {
  eager: true, query: "?url", import: "default",
});
const strategyPhotoUrls = Object.fromEntries(
  Object.entries(strategyPhotoFiles).map(([path, url]) => [path.split("/").pop(), url]),
);
const bundledStrategyPhotos = new Map(trData.strategies.filter(s => s?.photo?.src).map(s => [s.id, s.photo.src]));
const strategyPhotoOf = item => {
  const src = typeof item.photo?.src === "string" ? item.photo.src : bundledStrategyPhotos.get(item.id);
  return src ? strategyPhotoUrls[src.split("/").pop()] ?? null : null;
};

// Downloaded content made before an article had a photo keeps the photo this app ships for it.
const bundledCovers = new Map(articleData.articles.filter(a => a?.cover?.src).map(a => [a.id, a.cover.src]));
const photoUrlOf = item => {
  const src = typeof item.cover?.src === "string" ? item.cover.src : bundledCovers.get(item.id);
  return src ? photoUrls[src.split("/").pop()] ?? null : null;
};

export const STEPS = [
  { key: "discover", name: t("Keşfet") },
  { key: "understand", name: t("Anla") },
  { key: "adapt", name: t("Kendine Uyarla"), short: t("Uyarla") },
  { key: "try", name: t("Dene") },
];

// Keys are ids in the content and the address (?kategori=…); only the names are translated.
export const CATEGORIES = {
  "odaklanma": t("Odaklanma"),
  "karar-verme": t("Karar Verme"),
  "ogrenme": t("Öğrenme"),
  "zaman-yonetimi": t("Zaman Yönetimi"),
  "disiplin": t("Disiplin"),
  "yaraticilik": t("Yaratıcılık"),
};

export function normalize(value) {
  return value.toLocaleLowerCase(LOCALE).normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i");
}

// Editorial kinds. An older "kitap" (book note) entry in downloaded content is shown as an article.
export const ARTICLE_KINDS = { hikaye: t("Hikâye"), makale: t("Makale") };
const LEGACY_KINDS = { kitap: "makale" };

// ---------------------------------------------------------------- checks (bundle, cache and network alike)
// The same rules as icerik-aktar.py, kept to what the screens rely on. A strategy or article that
// fails is left out (e.g. an action type this app version does not know); a document with none left is refused.
const str = value => typeof value === "string" && value.trim() !== "";
const text = value => typeof value === "string";
const optText = value => value == null || typeof value === "string";
const num = value => typeof value === "number" && Number.isFinite(value);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const COLOR = /^#[0-9a-f]{6}$/i;
const optColor = value => value == null || (typeof value === "string" && COLOR.test(value));
const source = value => value == null || (isObject(value) && optText(value.note) && optText(value.url));
const STEP_KEYS = ["discover", "understand", "adapt", "try"];
const ACTIONS = {
  focus: a => num(a.minutes) && a.minutes >= 1 && a.minutes <= 180,
  calendar: a => str(a.title) && num(a.minutes) && a.minutes > 0 && num(a.dayOffset) && /^\d{2}:\d{2}$/.test(a.time),
  reflect: a => Array.isArray(a.prompts) && a.prompts.length > 0 && a.prompts.every(str),
  silence: () => true,
  gaze: () => true,
  ambient: a => ["rain", "fire", ...Object.keys(RETIRED_SOUNDS)].includes(a.sound),
  move: a => num(a.seconds) && a.seconds > 0,
  "tactile-beat": () => true,
};
const action = a => isObject(a) && str(a.label) && Object.hasOwn(ACTIONS, a.type) && ACTIONS[a.type](a);

function validStrategy(s) {
  return isObject(s) && str(s.id) && SLUG.test(s.slug) && str(s.title) && text(s.summary)
    && Object.hasOwn(CATEGORIES, s.category) && num(s.minutes) && optText(s.person) && optColor(s.accentColor)
    && Array.isArray(s.intents) && s.intents.every(text) && source(s.source)
    && (s.cover == null || (isObject(s.cover) && str(s.cover.src)))
    && isObject(s.steps) && STEP_KEYS.every(key => isObject(s.steps[key]) && str(s.steps[key].title) && text(s.steps[key].body))
    && Array.isArray(s.steps.try.actions) && s.steps.try.actions.length <= 3 && s.steps.try.actions.every(action);
}

function validArticle(a) {
  return isObject(a) && str(a.id) && SLUG.test(a.slug) && (Object.hasOwn(ARTICLE_KINDS, a.kind) || Object.hasOwn(LEGACY_KINDS, a.kind)) && str(a.title)
    && text(a.summary) && num(a.minutes) && optText(a.person) && optText(a.role) && optColor(a.accentColor) && source(a.source)
    && optText(a.relatedStrategy) && Array.isArray(a.sections) && a.sections.every(x => isObject(x) && text(x.heading) && text(x.body))
    && (a.try == null || (isObject(a.try) && str(a.try.title) && text(a.try.body) && Array.isArray(a.try.actions) && a.try.actions.every(action)));
}

const listDoc = key => doc => isObject(doc) && doc.schemaVersion === 1 && Array.isArray(doc[key]);
const textsDoc = key => doc => isObject(doc) && doc.schemaVersion === 1 && isObject(doc[key]);
const CHECKS = {
  "tr/strategies": doc => listDoc("strategies")(doc) && doc.strategies.some(validStrategy),
  "tr/articles": listDoc("articles"),
  "en/strategies": textsDoc("strategies"),
  "en/articles": textsDoc("articles"),
};
const BUNDLED = { "tr/strategies": trData, "tr/articles": articleData, "en/strategies": enStrategies, "en/articles": enArticles };

/** Valid items only, the first of any repeated id or slug kept. */
function usable(items, valid) {
  const seen = new Set();
  return items.filter(item => {
    if (!valid(item)) {
      if (import.meta.env.DEV) console.warn(`[content] skipped invalid item ${item?.id ?? "?"}`);
      return false;
    }
    if (seen.has(item.id) || seen.has(item.slug)) return false;
    seen.add(item.id).add(item.slug);
    return true;
  });
}

// ---------------------------------------------------------------- the library in use
// `let` exports are live: when newer content arrives, every module sees it on its next render.
export let strategies = [];
export let bySlug = new Map();
export let byId = new Map();
export let articles = [];
export let articleBySlug = new Map();

function build(files) {
  const nextStrategies = localize(usable(files["tr/strategies"].strategies, validStrategy), files["en/strategies"].strategies, validStrategy)
    .map(item => ({
      ...item,
      steps: currentSounds(item.steps),
      coverUrl: item.cover ? coverUrls[item.cover.src.split("/").pop()] ?? null : null,
      photoUrl: strategyPhotoOf(item),
      searchText: normalize([
        item.title, item.summary, item.person, CATEGORIES[item.category], ...item.intents,
      ].join(" ")),
    }));
  if (!nextStrategies.length) throw new Error("no strategies");
  // "hidden": true olan içerik gösterilmez (content/articles.json).
  const nextArticles = localize(usable(files["tr/articles"].articles.filter(item => !item?.hidden), validArticle), files["en/articles"].articles, validArticle)
    .map(item => ({ ...item, kind: LEGACY_KINDS[item.kind] ?? item.kind, coverUrl: photoUrlOf(item) }));
  strategies = nextStrategies;
  bySlug = new Map(strategies.map(item => [item.slug, item]));
  byId = new Map(strategies.map(item => [item.id, item]));
  articles = nextArticles;
  articleBySlug = new Map(articles.map(item => [item.slug, item]));
}

// Start: the last good download saved over this bundle, otherwise the bundle itself.
const current = {};
for (const name of Object.keys(BUNDLED)) current[name] = readCache(name, BUNDLED[name], CHECKS[name]) ?? BUNDLED[name];
try {
  build(current);
} catch {
  Object.assign(current, BUNDLED);
  build(current);
}

const RECHECK_MS = 30 * 60_000;
let checking = null;
let checkedAt = 0;

/**
 * Looks for newer content on the site (in the background; at most every 30 minutes unless `force`).
 * Resolves to true when the library changed, false otherwise. Never rejects.
 */
export function refreshContent({ force = false } = {}) {
  if (!remoteEnabled) return Promise.resolve(false);
  if (checking) return checking;
  if (!force && Date.now() - checkedAt < RECHECK_MS) return Promise.resolve(false);
  checkedAt = Date.now();
  const names = isEnglish ? Object.keys(BUNDLED) : ["tr/strategies", "tr/articles"];
  checking = Promise.all(names.map(async name => {
    const data = await fetchContent(name, CHECKS[name]);
    if (!data || fingerprint(data) === fingerprint(current[name])) return null;
    return [name, data];
  }))
    .then(results => {
      const fresh = results.filter(Boolean);
      if (!fresh.length) return false;
      const previous = { ...current };
      Object.assign(current, Object.fromEntries(fresh));
      try {
        build(current);
      } catch {
        Object.assign(current, previous); // the new files don't make a usable library: keep the old one
        return false;
      }
      for (const [name, data] of fresh) writeCache(name, BUNDLED[name], data);
      return true;
    })
    .catch(() => false)
    .finally(() => { checking = null; });
  return checking;
}

const FILLER = new Set(isEnglish
  ? ["a", "an", "the", "to", "for", "how", "what", "i", "want", "me", "my", "do", "can", "more", "and", "but", "is"]
  : ["bir", "icin", "daha", "nasil", "ne", "istiyorum", "bana", "mi", "ama"]);

export function search(query, category) {
  const terms = (normalize(query).match(/[\p{L}\p{N}]+/gu) || []).filter(term => !FILLER.has(term));
  return strategies.filter(item =>
    (!category || item.category === category) && terms.every(term => item.searchText.includes(term)));
}

export const paragraphs = body => body.split("\n").map(line => line.trim()).filter(Boolean);

export const reflectAction = item => item.steps.try.actions.find(action => action.type === "reflect");

// Source links to a paper (DOI, PubMed, Google Scholar, a journal) read "Araştırmayı İncele";
// biographies, essays and interviews read "Kaynağı İncele". web_sablon.py uses the same rule.
const RESEARCH_HOSTS = /(^|\.)(doi\.org|scholar\.google\.com|pubmed\.ncbi\.nlm\.nih\.gov|ncbi\.nlm\.nih\.gov|jstor\.org|nature\.com|science\.org|pnas\.org|sciencedirect\.com|springer\.com|wiley\.com|sagepub\.com|apa\.org)$/;
export function sourceLinkLabel(url) {
  let host = "";
  try { host = new URL(url).hostname; } catch { /* not a URL */ }
  return RESEARCH_HOSTS.test(host) ? t("Araştırmayı İncele ↗") : t("Kaynağı İncele ↗");
}

/** Today's strategy: the same one all day, the next one tomorrow (the daily reminder opens it). */
export function strategyOfDay(date = new Date()) {
  const day = Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000);
  return strategies[day % strategies.length];
}

let lastRandom = null;

/** A random strategy, never the same one twice in a row (when there is a choice). Home and Stratejiler share it. */
export function randomStrategy() {
  const pool = strategies.length > 1 ? strategies.filter(s => s.slug !== lastRandom) : strategies;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  lastRandom = pick?.slug ?? null;
  return pick;
}

// ---------------------------------------------------------------- özgün içerikler

/**
 * Where a focus session (or its history entry) came from: a strategy's "04 Dene" or an
 * article's own "Dene" card. Returns { title, href, kind } or null for a free session.
 * An article's title is shortened to the part before the colon ("Ritüelsiz Derin Odak").
 */
export function sessionOrigin(session) {
  const strategy = session?.strategyId ? byId.get(session.strategyId) : null;
  if (strategy) return { kind: "strategy", title: strategy.title, href: `#/strateji/${strategy.slug}/4` };
  const article = session?.articleSlug ? articleBySlug.get(session.articleSlug) : null;
  if (article) return { kind: "article", title: article.title.split(":")[0].trim(), href: `#/icerik/${article.slug}` };
  return null;
}
