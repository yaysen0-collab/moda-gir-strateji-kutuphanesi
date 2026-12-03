// Read-only access to the bundled strategy library (content/strategies.json).
// In English, the text fields come from content/en/*.json (matched by id) over the Turkish file.
import trData from "@content/strategies.json";
import enStrategies from "@content/en/strategies.json";
import enArticles from "@content/en/articles.json";
import { LOCALE, isEnglish, t } from "./i18n.js";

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

/** Items in the app language. A missing English entry keeps the Turkish one (and says so in dev). */
function localize(items, texts) {
  if (!isEnglish) return items;
  return items.map(item => {
    if (!texts[item.id] && import.meta.env.DEV) console.warn(`[i18n] no English content for ${item.id}`);
    return overlay(item, texts[item.id]);
  });
}

const data = { ...trData, strategies: localize(trData.strategies, enStrategies.strategies) };

const coverFiles = import.meta.glob("@content/kapaklar/*.{jpg,png,webp}", {
  eager: true, query: "?url", import: "default",
});
const coverUrls = Object.fromEntries(
  Object.entries(coverFiles).map(([path, url]) => [path.split("/").pop(), url]),
);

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

export const strategies = data.strategies.map(item => ({
  ...item,
  coverUrl: item.cover ? coverUrls[item.cover.src.split("/").pop()] ?? null : null,
  searchText: normalize([
    item.title, item.summary, item.person, CATEGORIES[item.category], ...item.intents,
  ].join(" ")),
}));

export const bySlug = new Map(strategies.map(item => [item.slug, item]));
export const byId = new Map(strategies.map(item => [item.id, item]));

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

// ---------------------------------------------------------------- özgün içerikler (content/articles.json)
import articleData from "@content/articles.json";

export const ARTICLE_KINDS = { hikaye: t("Hikâye"), kitap: t("Kitap notu"), makale: t("Makale") };

// "hidden": true olan içerik geçici olarak gösterilmez (content/articles.json).
export const articles = localize(articleData.articles.filter(item => !item.hidden), enArticles.articles);
export const articleBySlug = new Map(articles.map(item => [item.slug, item]));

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
