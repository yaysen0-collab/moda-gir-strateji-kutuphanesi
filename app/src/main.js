import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/dm-sans";
import "./styles/app.css";

import { html, raw } from "./html.js";
import { currentSession, finishSession, startSession } from "./timer.js";
import { connectSilence } from "./silence.js";
import { silenceSetupView } from "./views/silence-setup.js";
import { loadState } from "./store.js";
import { connectApp, setSystemBars } from "./device.js";
import { libraryView } from "./views/library.js";
import { strategyView } from "./views/strategy.js";
import { reflectView } from "./views/reflect.js";
import { focusView } from "./views/focus.js";
import { notebookView } from "./views/notebook.js";
import { notFoundView } from "./views/not-found.js";

// A view is { html, tab?, immersive?, dark?, mount?(root, app) -> cleanup? }.
const ROUTES = [
  [/^\/$/, () => libraryView()],
  [/^\/strateji\/([a-z0-9-]+)\/([1-4])$/, (slug, step) => strategyView(slug, Number(step))],
  [/^\/strateji\/([a-z0-9-]+)\/kart$/, slug => reflectView(slug)],
  [/^\/odak$/, () => focusView()],
  [/^\/odak\/sessiz$/, () => silenceSetupView()],
  [/^\/notlar$/, () => notebookView()],
];

const TABS = [
  { id: "kesfet", href: "#/", label: "Keşfet",
    icon: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>' },
  { id: "odak", href: "#/odak", label: "Odak",
    icon: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/>' },
  { id: "notlar", href: "#/notlar", label: "Notlarım",
    icon: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>' },
];

const viewRoot = document.getElementById("view");
const tabbar = document.getElementById("tabbar");
let cleanup = null;
let lastPath = null;

export const navigate = (path, { replace = false } = {}) => {
  if (replace) location.replace(`#${path}`);
  else location.hash = path;
};

function currentPath() {
  return location.hash.replace(/^#/, "") || "/";
}

function resolve(path) {
  for (const [pattern, view] of ROUTES) {
    const match = path.match(pattern);
    if (match) return view(...match.slice(1));
  }
  return notFoundView();
}

/** Renders the current route. `keepScroll` is used for in-place updates (e.g. timer state). */
export function render({ keepScroll = false } = {}) {
  const path = currentPath();
  const scrollers = keepScroll ? [...viewRoot.querySelectorAll("[data-scroll]")].map(el => el.scrollTop) : [];
  cleanup?.();
  cleanup = null;

  const view = resolve(path);
  viewRoot.innerHTML = view.html.toString();
  document.body.classList.toggle("immersive", Boolean(view.immersive));
  setSystemBars(Boolean(view.dark));
  renderTabs(view.tab);
  cleanup = view.mount?.(viewRoot, { render, navigate }) ?? null;

  if (keepScroll) {
    viewRoot.querySelectorAll("[data-scroll]").forEach((el, i) => { el.scrollTop = scrollers[i] ?? 0; });
  } else if (path !== lastPath) {
    // Move focus to the new screen's heading so screen readers announce the change.
    viewRoot.querySelector("[data-autofocus]")?.focus({ preventScroll: true });
  }
  lastPath = path;
}

function renderTabs(active) {
  const running = Boolean(currentSession());
  tabbar.innerHTML = TABS.map(tab => html`
    <a href="${tab.href}" class="tab" ${tab.id === active ? html`aria-current="page"` : ""}>
      <svg viewBox="0 0 24 24" aria-hidden="true">${raw(tab.icon)}</svg>
      <span>${tab.label}</span>
      ${tab.id === "odak" && running ? html`<i class="tab-dot" aria-hidden="true"></i><span class="visually-hidden">, oturum sürüyor</span>` : ""}
    </a>`).join("");
}

// Links marked data-replace (step navigation) don't pile up history entries,
// so the system back button returns to the library instead of walking steps.
document.addEventListener("click", event => {
  const link = event.target.closest("a[data-replace]");
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  navigate(link.getAttribute("href").slice(1), { replace: true });
});

window.addEventListener("hashchange", () => render());

await loadState();
connectApp({ navigate, render, currentPath });
// Reopen a running focus session when the app is launched again.
if (currentSession() && currentPath() === "/") history.replaceState(null, "", "#/odak");
render();

connectSilence({
  navigate,
  render,
  // iOS Focus filter: a Focus turned on → start a session when the app opens.
  startFocus(minutes) {
    if (currentSession()) finishSession(false);
    startSession({ minutes, silence: false, keepAwake: true });
    if (currentPath() === "/odak") render();
    else navigate("/odak");
  },
});
