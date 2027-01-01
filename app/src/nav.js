// In-app navigation history, like a native navigation stack.
// Each move records where it came from and how far that screen was scrolled, so Back returns to the
// same list, with the same filter (?kategori=…) and the same scroll position. Back does not use the
// browser history (screens replace their address in places), only this stack; with nothing on it,
// a screen's own fallback is used (e.g. Home after opening a strategy from a notification).
import { BRAND, t } from "./i18n.js";

const MAX = 50;
const stack = [];            // previous addresses, oldest first
const scrolls = new Map();   // address -> scrollTop of each [data-scroll] on that screen
let mode = null;             // "back" | "replace" while such a move is on its way

const hashOf = url => {
  try { return new URL(url).hash.replace(/^#/, "") || "/"; } catch { return "/"; }
};

export const currentPath = () => location.hash.replace(/^#/, "") || "/";

export function navigate(path, { replace = false } = {}) {
  if (replace) {
    if (path === currentPath()) return;
    mode = "replace";
    location.replace(`#${path}`);
  } else {
    location.hash = path;
  }
}

/** Goes back one screen: the last address on the stack that isn't this one, else `fallback`. */
export function back(fallback = "/") {
  const here = currentPath();
  let target = null;
  while (stack.length && target === null) {
    const previous = stack.pop();
    if (previous !== here) target = previous;
  }
  target ??= fallback;
  if (target === here) return false;
  mode = "back";
  location.replace(`#${target}`);
  return true;
}

/**
 * Call on every hashchange, before the old screen is replaced. Saves the old screen's scroll and
 * updates the stack. Returns { from, to, back } (back: restore `to`'s scroll and play the pop animation).
 */
export function onHashChange(event, root) {
  const from = hashOf(event.oldURL);
  const to = currentPath();
  scrolls.set(from, [...root.querySelectorAll("[data-scroll]")].map(el => el.scrollTop));
  const kind = mode;
  mode = null;
  if (kind === "back") return { from, to, back: true };
  if (kind === "replace") return { from, to, back: false };
  // The system back (browser, hardware) to the screen we came from also counts as going back.
  if (stack.length && stack.at(-1) === to) {
    stack.pop();
    return { from, to, back: true };
  }
  if (from !== to) {
    stack.push(from);
    if (stack.length > MAX) stack.shift();
  }
  return { from, to, back: false };
}

/** Puts a screen back where the user left it. */
export function restoreScroll(path, root) {
  const saved = scrolls.get(path);
  if (!saved) return;
  root.querySelectorAll("[data-scroll]").forEach((el, i) => { el.scrollTop = saved[i] ?? 0; });
}

// What the back button says: the title of the screen it returns to (iOS style), else "Back".
const TITLES = () => [
  [/^\/$/, BRAND],
  [/^\/stratejiler(?:\?.*)?$/, t("Strategies")],
  [/^\/icerikler(?:\?.*)?$/, t("Originals (title)")],
  [/^\/hakkinda$/, t("About")],
  [/^\/kaydettiklerim$/, t("Saved")],
  [/^\/dergi$/, t("Magazine (tab)")],
];

export function backLabel(fallback = "/") {
  const here = currentPath();
  const previous = [...stack].reverse().find(path => path !== here) ?? fallback;
  for (const [pattern, title] of TITLES()) if (pattern.test(previous)) return title;
  return t("Back");
}
