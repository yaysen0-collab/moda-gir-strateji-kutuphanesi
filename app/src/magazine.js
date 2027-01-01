// The Moda Gir magazine (content/magazine.json), newest issue first.
// The app ships the file, then checks https://modagir.app/content/magazine.json in the background
// (remote-content.js), so an issue published on the site appears here without an App Store update.
// Page images are never bundled: they load from the site (assets/images/dergi/…), like the site's own reader,
// or from the phone once the issue is downloaded (downloads.js).
// Turkish shows the Turkish issue; English and Spanish show the English one.
import bundled from "@content/magazine.json";
import { lang } from "./i18n.js";
import { fetchContent, fingerprint, readCache, remoteEnabled, writeCache } from "./remote-content.js";

const SITE = "https://modagir.app/";
const NAME = "magazine";
const PAGE = /^assets\/images\/dergi\/[a-z0-9/-]+\.(?:webp|jpg|png)$/;
const PDF = /^assets\/dergi\/[a-z0-9-]+\.pdf$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const PART = lang === "tr" ? "tr" : "en";

const isText = (value, max) => typeof value === "string" && value.trim() !== "" && value.length <= max;

/** One issue in the app language, or null when it can't be shown. Bad rows and pages are dropped, never shown. */
function readIssue(raw) {
  if (!raw || typeof raw !== "object" || raw.hidden || !SLUG.test(raw.id ?? "")) return null;
  const part = raw[PART];
  if (!part || !isText(part.title, 80) || !isText(part.label, 30)) return null;
  const pages = (Array.isArray(part.pages) ? part.pages : [])
    .filter(page => page && PAGE.test(page.src ?? ""))
    .map(page => ({ src: SITE + page.src, alt: isText(page.alt, 400) ? page.alt : "" }));
  if (!pages.length) return null;
  const contents = (Array.isArray(part.contents) ? part.contents : [])
    .filter(row => row && Number.isInteger(row.page) && row.page >= 1 && row.page <= pages.length && isText(row.title, 80))
    .map(row => ({ page: row.page, title: row.title, about: isText(row.about, 120) ? row.about : "" }));
  return {
    id: raw.id,
    number: Number.isInteger(raw.number) ? raw.number : null,
    label: part.label,
    title: part.title,
    date: isText(part.date, 30) ? part.date : "",
    summary: isText(part.summary, 300) ? part.summary : "",
    pdf: typeof part.pdf === "string" && PDF.test(part.pdf) ? SITE + part.pdf : null,
    cover: pages[0],
    pages,
    contents,
  };
}

const usable = doc => doc && doc.schemaVersion === 1 && Array.isArray(doc.issues) && doc.issues.some(readIssue);

export let issues = [];
export let issueById = new Map();

function build(doc) {
  // Newest first by issue number, whatever the order in the file; issues[0] is the one on the home screen.
  issues = doc.issues.map(readIssue).filter(Boolean).sort((a, b) => (b.number ?? -1) - (a.number ?? -1));
  issueById = new Map(issues.map(issue => [issue.id, issue]));
}

let current = readCache(NAME, bundled, usable) ?? bundled;
build(current);

const RECHECK_MS = 30 * 60_000;
let checking = null;
let checkedAt = 0;

/** Looks for a newer magazine on the site (at most every 30 minutes). Resolves to true when it changed. Never rejects. */
export function refreshMagazine({ force = false } = {}) {
  if (!remoteEnabled) return Promise.resolve(false);
  if (checking) return checking;
  if (!force && Date.now() - checkedAt < RECHECK_MS) return Promise.resolve(false);
  checkedAt = Date.now();
  checking = fetchContent(NAME, usable)
    .then(doc => {
      if (!doc || fingerprint(doc) === fingerprint(current)) return false;
      current = doc;
      build(current);
      writeCache(NAME, bundled, doc);
      return true;
    })
    .catch(() => false)
    .finally(() => { checking = null; });
  return checking;
}
