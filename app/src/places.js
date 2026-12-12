// "Özel köşen": photos of quiet places to focus in. The article below offers them before its timer
// starts (views/corner.js); the running timer, the lock and the share card then use the chosen one.
// Photos and licences: assets/mekanlar/KAYNAKLAR.md.
import { t } from "./i18n.js";
import kafe from "../assets/mekanlar/kafe.webp";
import bahce from "../assets/mekanlar/bahce.webp";
import kutuphane from "../assets/mekanlar/kutuphane.webp";
import oda from "../assets/mekanlar/oda.webp";

export const PLACES = [
  { id: "kafe", name: t("Kafe"), photo: kafe },
  { id: "bahce", name: t("Bahçe"), photo: bahce },
  { id: "kutuphane", name: t("Kütüphane"), photo: kutuphane },
  { id: "oda", name: t("Sakin bir oda"), photo: oda },
];
export const placeOf = id => PLACES.find(place => place.id === id) ?? null;

// Named here, not in the content files: downloaded content (remote-content.js) may be older than the app.
const ARTICLES = new Set(["ahmet-serif-izgoren-telefonu-kapat-ozel-kosene-gec"]);
export const hasPlaces = article => ARTICLES.has(article.slug);
