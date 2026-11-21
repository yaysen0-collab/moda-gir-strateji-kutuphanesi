// Read-only access to the bundled strategy library (content/strategies.json).
import data from "@content/strategies.json";

const coverFiles = import.meta.glob("@content/kapaklar/*.{jpg,png,webp}", {
  eager: true, query: "?url", import: "default",
});
const coverUrls = Object.fromEntries(
  Object.entries(coverFiles).map(([path, url]) => [path.split("/").pop(), url]),
);

export const STEPS = [
  { key: "discover", name: "Keşfet" },
  { key: "understand", name: "Anla" },
  { key: "adapt", name: "Kendine Uyarla", short: "Uyarla" },
  { key: "try", name: "Dene" },
];

export const CATEGORIES = {
  "odaklanma": "Odaklanma",
  "karar-verme": "Karar Verme",
  "ogrenme": "Öğrenme",
  "zaman-yonetimi": "Zaman Yönetimi",
  "disiplin": "Disiplin",
  "yaraticilik": "Yaratıcılık",
};

export function normalize(value) {
  return value.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ı", "i");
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

const FILLER = new Set(["bir", "icin", "daha", "nasil", "ne", "istiyorum", "bana", "mi", "ama"]);

export function search(query, category) {
  const terms = (normalize(query).match(/[\p{L}\p{N}]+/gu) || []).filter(term => !FILLER.has(term));
  return strategies.filter(item =>
    (!category || item.category === category) && terms.every(term => item.searchText.includes(term)));
}

export const paragraphs = body => body.split("\n").map(line => line.trim()).filter(Boolean);

export const reflectAction = item => item.steps.try.actions.find(action => action.type === "reflect");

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

export const ARTICLE_KINDS = { hikaye: "Hikâye", kitap: "Kitap notu", makale: "Makale" };

// "hidden": true olan içerik geçici olarak gösterilmez (content/articles.json).
export const articles = articleData.articles.filter(item => !item.hidden);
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
