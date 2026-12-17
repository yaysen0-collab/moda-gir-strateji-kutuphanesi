// "Your own corner": photos of quiet places to focus in. The article below offers them before its timer
// starts (views/corner.js); the running timer, the lock and the share card then use the chosen one.
// Photos and licences: assets/places/SOURCES.md.
import { t } from "./i18n.js";
import cafe from "../assets/places/cafe.webp";
import garden from "../assets/places/garden.webp";
import library from "../assets/places/library.webp";
import room from "../assets/places/room.webp";

// The ids are kept in saved sessions and history (store.js), so they stay as they are.
export const PLACES = [
  { id: "kafe", name: t("Café"), photo: cafe },
  { id: "bahce", name: t("Garden"), photo: garden },
  { id: "kutuphane", name: t("Library"), photo: library },
  { id: "oda", name: t("A quiet room"), photo: room },
];
export const placeOf = id => PLACES.find(place => place.id === id) ?? null;

// Named here, not in the content files: downloaded content (remote-content.js) may be older than the app.
const ARTICLES = new Set(["ahmet-serif-izgoren-telefonu-kapat-ozel-kosene-gec"]);
export const hasPlaces = article => ARTICLES.has(article.slug);
