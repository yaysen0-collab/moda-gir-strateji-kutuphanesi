// Remote content without an App Store update. The site publishes the same JSON the app bundles
// (prepare-hosting.py → https://modagir.app/content/{tr,en}/{strategies,articles}.json). The app:
//   1. starts with the bundled files, or the last good download (cache), at once and offline;
//   2. checks the site in the background (content.js → refreshContent) and keeps a newer copy;
//   3. on any network error, timeout or bad JSON quietly keeps what it has.
// The cache belongs to one bundle: after an app update the new bundled files win until the next
// successful check. Off in `npm run dev` so local edits to content/ are what you see (?remote=1 turns it on).

export const REMOTE_BASE = "https://modagir.app/content";
const PREFIX = "modagir.content.v1:";
const TIMEOUT_MS = 8000;

export const remoteEnabled = (() => {
  if (!import.meta.env.DEV) return true;
  try { return new URLSearchParams(location.search).has("remote"); } catch { return false; }
})();

/** A short, stable fingerprint of a JSON value (FNV-1a over its text). */
export function fingerprint(value) {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36) + text.length.toString(36);
}

/** The cached copy of `name` ("tr/strategies" …) if it was saved over this bundle and still passes `check`. */
export function readCache(name, bundled, check) {
  try {
    const entry = JSON.parse(localStorage.getItem(PREFIX + name));
    if (!entry || entry.bundle !== fingerprint(bundled) || !check(entry.data)) return null;
    return entry.data;
  } catch {
    return null; // storage blocked, empty or damaged: the bundle is used
  }
}

export function writeCache(name, bundled, data) {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify({ bundle: fingerprint(bundled), savedAt: Date.now(), data }));
  } catch {
    // Storage full or unavailable: the new content is still used for this launch.
  }
}

/** Downloads `name`.json; resolves to the parsed document when it passes `check`, otherwise null. Never throws. */
export async function fetchContent(name, check) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    // no-cache: revalidate with the server each time (a 304 costs almost nothing).
    const response = await fetch(`${REMOTE_BASE}/${name}.json`, { cache: "no-cache", credentials: "omit", signal: controller.signal });
    if (!response.ok) return null;
    const data = await response.json();
    return check(data) ? data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
