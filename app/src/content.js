// Read-only access to the bundled strategy library (content/strategies.json).
import data from "@content/strategies.json";

const coverFiles = import.meta.glob("@content/kapaklar/*.{jpg,png,webp}", {
  eager: true, query: "?url", import: "default",
});
const coverUrls = Object.fromEntries(
  Object.entries(coverFiles).map(([path, url]) => [path.split("/").pop(), url]),
);

export const STEPS = [
  { key: "discover", num: "01", name: "Keşfet" },
  { key: "understand", num: "02", name: "Anla" },
  { key: "adapt", num: "03", name: "Kendine Uyarla", short: "Uyarla" },
  { key: "try", num: "04", name: "Dene" },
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

// ---------------------------------------------------------------- özgün içerikler (content/articles.json)
import articleData from "@content/articles.json";

export const ARTICLE_KINDS = { hikaye: "Hikâye", kitap: "Kitap notu", makale: "Makale" };

export const articles = articleData.articles;
export const articleBySlug = new Map(articles.map(item => [item.slug, item]));
