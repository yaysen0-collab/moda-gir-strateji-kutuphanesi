// The strategy library and the original articles (content/*.json), read-only.
// In English and Spanish, the text fields come from content/{en,es}/*.json (matched by id) over the
// Turkish file; text missing in Spanish is shown in English.
// The bundled files are the starting point; a newer copy from the site replaces them without an
// App Store update (remote-content.js, refreshContent below). Every document from the cache or
// the network is checked first, item by item, so bad data can never break a screen.
import trData from "@content/strategies.json";
import articleData from "@content/articles.json";
import enStrategies from "@content/en/strategies.json";
import enArticles from "@content/en/articles.json";
import esStrategies from "@content/es/strategies.json";
import esArticles from "@content/es/articles.json";
import { LOCALE, pick, t } from "./i18n.js";
import { TITLE as SERIES_TITLE } from "./series.js";
import { getState, setSetting } from "./store.js";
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
 * Items in the app language: each translation file in turn (TEXT_LANGS) is laid over the Turkish item.
 * A missing entry keeps the layer below (and says so in dev); one that would make the item invalid is ignored.
 */
function localize(items, files, key, valid) {
  return TEXT_LANGS.reduce((list, code) => {
    const texts = files[`${code}/${key}`][key];
    return list.map(item => {
      if (!texts?.[item.id] && import.meta.env.DEV) console.warn(`[i18n] no ${code} content for ${item.id}`);
      const merged = overlay(item, texts?.[item.id]);
      return valid(merged) ? merged : item;
    });
  }, items);
}
const TEXT_LANGS = pick({ tr: [], en: ["en"], es: ["en", "es"] });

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
// A photo this build does not ship (content added after the release) is loaded from the site,
// which publishes the same file under assets/images/<folder>/. Offline it simply stays empty.
const SITE_IMAGES = "https://modagir.app/assets/images";
const photoFrom = (bundled, src, folder) => {
  const name = src.split("/").pop();
  return bundled[name] ?? (/^[a-z0-9-]+\.(webp|jpg|png)$/.test(name) ? `${SITE_IMAGES}/${folder}/${name}` : null);
};
const bundledStrategyPhotos = new Map(trData.strategies.filter(s => s?.photo?.src).map(s => [s.id, s.photo.src]));
const strategyPhotoOf = item => {
  const src = typeof item.photo?.src === "string" ? item.photo.src : bundledStrategyPhotos.get(item.id);
  return src ? photoFrom(strategyPhotoUrls, src, "stratejiler") : null;
};

// Downloaded content made before an article had a photo keeps the photo this app ships for it.
const bundledCovers = new Map(articleData.articles.filter(a => a?.cover?.src).map(a => [a.id, a.cover.src]));
const photoUrlOf = item => {
  const src = typeof item.cover?.src === "string" ? item.cover.src : bundledCovers.get(item.id);
  return src ? photoFrom(photoUrls, src, "hikayeler") : null;
};

export const STEPS = [
  { key: "discover", name: t("Discover") },
  { key: "understand", name: t("Understand") },
  { key: "adapt", name: t("Adapt (step)"), short: t("Adapt") },
  { key: "try", name: t("Try") },
];

// Keys are ids in the content and the address (?kategori=…); only the names are translated.
export const CATEGORIES = {
  "odaklanma": t("Focus"),
  "karar-verme": t("Decision-Making"),
  "ogrenme": t("Learning"),
  "zaman-yonetimi": t("Time Management"),
  "disiplin": t("Discipline"),
  "yaraticilik": t("Creativity"),
};

export function normalize(value) {
  return value.toLocaleLowerCase(LOCALE).normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i");
}

// Editorial kinds. An older "kitap" (book note) entry in downloaded content is shown as an article.

// ---------------------------------------------------------------- checks (bundle, cache and network alike)
// The same rules as check-content.py, kept to what the screens rely on. A strategy or article that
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
  return isObject(a) && str(a.id) && SLUG.test(a.slug) && str(a.title)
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
  "es/strategies": textsDoc("strategies"),
  "es/articles": textsDoc("articles"),
};
const BUNDLED = {
  "tr/strategies": trData, "tr/articles": articleData, "en/strategies": enStrategies, "en/articles": enArticles,
  "es/strategies": esStrategies, "es/articles": esArticles,
};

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
  const nextStrategies = localize(usable(files["tr/strategies"].strategies, validStrategy), files, "strategies", validStrategy)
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
  // Content marked "hidden": true is not shown (content/articles.json).
  const nextArticles = localize(usable(files["tr/articles"].articles.filter(item => !item?.hidden), validArticle), files, "articles", validArticle)
    .map(item => ({ ...item, coverUrl: photoUrlOf(item) }));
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
  const names = ["tr", ...TEXT_LANGS].flatMap(code => [`${code}/strategies`, `${code}/articles`]);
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

const FILLER = new Set(pick({
  en: ["a", "an", "the", "to", "for", "how", "what", "i", "want", "me", "my", "do", "can", "more", "and", "but", "is"],
  es: ["un", "una", "el", "la", "los", "las", "de", "del", "para", "por", "como", "que", "quiero", "me", "mi", "y", "pero", "mas"],
  tr: ["bir", "icin", "daha", "nasil", "ne", "istiyorum", "bana", "mi", "ama"],
}));

export function search(query, category) {
  const terms = (normalize(query).match(/[\p{L}\p{N}]+/gu) || []).filter(term => !FILLER.has(term));
  return strategies.filter(item =>
    (!category || item.category === category) && terms.every(term => item.searchText.includes(term)));
}

/** Newest first, by the day each piece was added; on the same day the later one in the file. For the lists only:
 *  the file's own order still decides the founder's picks and the strategy of the day. */
export const newestFirst = list => list.map((item, i) => ({ item, i, added: optText(item.added) ? item.added ?? "" : "" }))
  .sort((a, b) => b.added.localeCompare(a.added) || b.i - a.i).map(row => row.item);

export const paragraphs = body => body.split("\n").map(line => line.trim()).filter(Boolean);

export const reflectAction = item => item.steps.try.actions.find(action => action.type === "reflect");

// Source links to a paper (DOI, PubMed, Google Scholar, a journal) read "View the Research";
// biographies, essays and interviews read "View the Source". web_templates.py uses the same rule.
const RESEARCH_HOSTS = /(^|\.)(doi\.org|scholar\.google\.com|pubmed\.ncbi\.nlm\.nih\.gov|ncbi\.nlm\.nih\.gov|jstor\.org|nature\.com|science\.org|pnas\.org|sciencedirect\.com|springer\.com|wiley\.com|sagepub\.com|apa\.org)$/;
export function sourceLinkLabel(url) {
  let host = "";
  try { host = new URL(url).hostname; } catch { /* not a URL */ }
  return RESEARCH_HOSTS.test(host) ? t("View the Research ↗") : t("View the Source ↗");
}

/** Today's strategy: the same one all day, the next one tomorrow (the daily reminder opens it). */
export function strategyOfDay(date = new Date()) {
  const day = Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000);
  return strategies[day % strategies.length];
}

/**
 * A random strategy that was not among the last picks (half the library), so each tap brings a new one.
 * The picks are saved: the widget usually starts the app from scratch. Home, Stratejiler and the widget share it.
 */
export function randomStrategy() {
  const recent = getState().settings.recentRandom.slice(0, Math.floor(strategies.length / 2));
  const pool = strategies.filter(s => !recent.includes(s.slug));
  const pick = pool[Math.floor(Math.random() * pool.length)];
  if (pick) setSetting("recentRandom", [pick.slug, ...recent]);
  return pick;
}

// ---------------------------------------------------------------- original stories

/**
 * Where a focus session (or its history entry) came from: a strategy's "04 Dene" or an
 * article's own "Dene" card. Returns { title, href, kind } or null for a free session.
 * An article's title is shortened to the part before the colon ("Deep Focus Without Rituals").
 */
export function sessionOrigin(session) {
  const strategy = session?.strategyId ? byId.get(session.strategyId) : null;
  if (strategy) return { kind: "strategy", title: strategy.title, href: `#/strateji/${strategy.slug}/4` };
  const article = session?.articleSlug ? articleBySlug.get(session.articleSlug) : null;
  if (article) return { kind: "article", title: article.title.split(":")[0].trim(), href: `#/icerik/${article.slug}` };
  if (session?.series) return { kind: "series", title: SERIES_TITLE, href: "#/seri/gun" };
  return null;
}
