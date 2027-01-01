// Magazine issues kept on the phone, to read without a connection. The page images go into the app's own
// Library folder (Library/dergi/<issue>/…); store.js `downloads` notes which ones are there. In the app only:
// in the browser preview the button works, but the pages still come from the site.
import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { isNative, platform } from "./device.js";
import { getState, update } from "./store.js";

const FOLDER = "dergi";
const IMAGES = "/assets/images/dergi/";
const fileOf = src => src.split(IMAGES)[1].replaceAll("/", "_");

let base = ""; // the folder's address inside the web view
const busy = new Map(); // issue id -> pages fetched so far
const watchers = new Set();
const tell = id => watchers.forEach(fn => fn(id));

/** Calls `fn(issueId)` while an issue is being downloaded, and when it is done or removed. Returns a stop function. */
export function onDownload(fn) {
  watchers.add(fn);
  return () => watchers.delete(fn);
}

/** Once, before the first screen (main.js). The app's folder moves with every update, so its address is asked for each time. */
export async function prepareDownloads() {
  // A stored page that can't be read any more comes from the site instead.
  document.addEventListener("error", event => {
    const { remote } = event.target.dataset ?? {};
    if (!remote || event.target.src === remote) return;
    event.stopImmediatePropagation();
    event.target.src = remote;
  }, true);
  if (!isNative) return;
  try {
    const { uri } = await Filesystem.getUri({ path: FOLDER, directory: Directory.Library });
    base = Capacitor.convertFileSrc(uri).replace(/\/$/, "");
  } catch { /* the pages come from the site */ }
}

/** Where a page image is shown from: the phone if it is there, else the site. */
export function pageUrl(src) {
  if (!base) return src;
  const home = Object.entries(getState().downloads).find(([, list]) => list.includes(src));
  return home ? `${base}/${home[0]}/${fileOf(src)}` : src;
}

/** "done" | "busy" | "none". An issue whose pages changed on the site since counts as not downloaded. */
export function downloadState(issue) {
  if (busy.has(issue.id)) return "busy";
  const list = getState().downloads[issue.id] ?? [];
  return issue.pages.every(page => list.includes(page.src)) ? "done" : "none";
}
export const pagesFetched = issue => busy.get(issue.id) ?? 0;

/** Resolves to true when every page is on the phone. Goes on when the screen is left. */
export async function downloadIssue(issue) {
  if (busy.has(issue.id)) return true;
  busy.set(issue.id, 0);
  tell(issue.id);
  const list = issue.pages.map(page => page.src);
  try {
    // Android's download doesn't make the folder itself. It fails if the folder is there already: that is fine.
    if (platform === "android") await Filesystem.mkdir({ path: `${FOLDER}/${issue.id}`, directory: Directory.Library, recursive: true }).catch(() => {});
    for (const [i, src] of list.entries()) {
      if (isNative) {
        await Filesystem.downloadFile({ url: src, path: `${FOLDER}/${issue.id}/${fileOf(src)}`, directory: Directory.Library, readTimeout: 30_000 });
      } else {
        await fetch(src, { mode: "no-cors" });
      }
      busy.set(issue.id, i + 1);
      tell(issue.id);
    }
    // The other language's pages of the same issue stay, if they were downloaded too.
    update(s => { s.downloads[issue.id] = [...new Set([...(s.downloads[issue.id] ?? []), ...list])]; });
    return true;
  } catch {
    return false;
  } finally {
    busy.delete(issue.id);
    tell(issue.id);
  }
}

export async function removeIssue(id) {
  update(s => { delete s.downloads[id]; });
  tell(id);
  if (isNative) await Filesystem.rmdir({ path: `${FOLDER}/${id}`, directory: Directory.Library, recursive: true }).catch(() => {});
}
