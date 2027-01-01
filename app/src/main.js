import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/dm-sans";
import "./styles/app.css";
import "./styles/deck-controls.css";
import "./styles/series.css";
import "./styles/magazine.css";
import "./styles/saved.css";
import "@fontsource/permanent-marker/400.css";
import "@fontsource/bodoni-moda/500.css"; // the magazine's own serif

import { html, raw } from "./html.js";
import { back, currentPath, navigate, onHashChange, restoreScroll } from "./nav.js";
import { connectBars } from "./navbar.js";
import { t } from "./i18n.js";
import { currentSession, finishSession, isPaused, remainingMs, startEmergency, startSession } from "./timer.js";
import { connectSilence } from "./silence.js";
import { silenceSetupView } from "./views/silence-setup.js";
import { loadState } from "./store.js";
import { App } from "@capacitor/app";
import { connectApp, focusHeading, platform, setSystemBars } from "./device.js";
import { applyAmbience, isAmbience, preloadTapeSound, startDecks } from "./cassette.js";
import { syncMusic } from "./music.js";
import { stationView } from "./views/station.js";
import { strategiesView } from "./views/strategies.js";
import { strategyView } from "./views/strategy.js";
import { articlesView } from "./views/articles.js";
import { articleView } from "./views/article.js";
import { issueView, magazineView } from "./views/magazine.js";
import { refreshMagazine } from "./magazine.js";
import { prepareDownloads } from "./downloads.js";
import { connectSaved } from "./saved.js";
import { savedView } from "./views/saved.js";
import { weekView } from "./views/week.js";
import { syncWeekNotice } from "./week.js";
import { focusView } from "./views/focus.js";
import { cornerView } from "./views/corner.js";
import { doneView } from "./views/done.js";
import { moveView } from "./views/move.js";
import { beatView } from "./views/beat.js";
import { aboutView } from "./views/about.js";
import { remindersView } from "./views/reminders.js";
import { refreshContent, strategyOfDay } from "./content.js";
import { lang, syncLang } from "./i18n.js";
import { getState, onChange, setSetting } from "./store.js";
import { syncWidget } from "./widget.js";
import { connectNews } from "./news.js";
import { scheduleDailyReminder } from "./device.js";
import { feedbackView } from "./views/feedback.js";
import { afterView, calendarView, chooseView, dayView, endView, noteView, seriesView } from "./views/series.js";
import { notFoundView } from "./views/not-found.js";
import { appOnlyView, webShowcase } from "./web-funnel.js";

// A view is { html, tab?, immersive?, dark?, mount?(root, app) -> cleanup? }.
// Route handlers get the regex captures, then the query (?kategori=…) as URLSearchParams.
const ROUTES = [
  [/^\/$/, () => stationView()],
  [/^\/stratejiler$/, params => strategiesView(params)],
  [/^\/strateji\/([a-z0-9-]+)(?:\/([1-4]))?$/, (slug, step) => strategyView(slug, Number(step ?? 1))],
  [/^\/icerikler$/, params => articlesView(params)],
  [/^\/icerik\/([a-z0-9-]+)$/, slug => articleView(slug)],
  // The magazine (views/magazine.js): the issues, and one issue's pages.
  [/^\/dergi$/, () => magazineView()],
  [/^\/dergi\/([a-z0-9-]+)(?:\/(\d{1,2}))?$/, (id, page) => issueView(id, Number(page ?? 1))],
  [/^\/kaydettiklerim$/, () => savedView()],
  // The week's tape (views/week.js); which week is explained there.
  [/^\/kaset(?:\/(\d{1,3}|\d{4}-\d\d-\d\d|ornek))?$/, which => (webShowcase ? appOnlyView() : weekView(which))],
  // Focus session, Do Not Disturb setup, the movement tape and the tapping exercise exist only in the iOS app;
  // in a browser these addresses show the "Try it in the app" screen instead.
  [/^\/odak$/, () => (webShowcase ? appOnlyView() : focusView())],
  [/^\/odak\/sessiz$/, () => (webShowcase ? appOnlyView() : silenceSetupView())],
  [/^\/hareket\/([a-z0-9-]+)$/, slug => (webShowcase ? appOnlyView({ back: `#/strateji/${slug}`, backLabel: t("Back to Strategy") }) : moveView(slug))],
  [/^\/ritim\/([a-z0-9-]+)$/, slug => (webShowcase ? appOnlyView({ back: `#/icerik/${slug}`, backLabel: t("Back to Strategy") }) : beatView(slug))],
  // "Choose your corner" before an article's timer, and the card of a strategy marked as tried.
  [/^\/kose\/([a-z0-9-]+)$/, slug => (webShowcase ? appOnlyView({ back: `#/icerik/${slug}`, backLabel: t("Back to Story") }) : cornerView(slug))],
  [/^\/tamam\/([a-z0-9-]+)$/, slug => (webShowcase ? appOnlyView({ back: `#/strateji/${slug}`, backLabel: t("Back to Strategy") }) : doneView(slug))],
  // Daily reminder and Siri / lock screen shortcut (iPhone); the web shows the app card.
  [/^\/hatirlatici$/, () => (webShowcase ? appOnlyView() : remindersView())],
  // The daily reminder and the "Moda Gir" Siri shortcut land here: today's strategy, at its Dene step.
  [/^\/gunun-stratejisi$/, () => ({ html: "", mount: (root, app) => app.navigate(`/strateji/${strategyOfDay().slug}/4`, { replace: true }) })],
  // the "Pushing my limits" series (views/series.js). Its sessions run in the app only.
  [/^\/seri$/, () => (webShowcase ? appOnlyView() : seriesView())],
  [/^\/seri\/takvim$/, () => (webShowcase ? appOnlyView() : calendarView())],
  [/^\/seri\/sec$/, () => (webShowcase ? appOnlyView() : chooseView())],
  [/^\/seri\/not\/([1-3])$/, week => (webShowcase ? appOnlyView() : noteView(Number(week)))],
  [/^\/seri\/gun$/, () => (webShowcase ? appOnlyView() : dayView())],
  [/^\/seri\/sonra$/, () => (webShowcase ? appOnlyView() : afterView())],
  [/^\/seri\/bitti$/, () => (webShowcase ? appOnlyView() : endView())],
  [/^\/hakkinda$/, () => aboutView()],
  [/^\/geri-bildirim$/, () => feedbackView()],
];

// Home (welcome station), strategies to try, original reading. No accounts, no empty profile screens.
const TABS = [
  { id: "ana", href: "#/", label: t("Home (tab)"),
    icon: '<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h12V9.5M10 20v-5.5h4V20"/>' },
  { id: "stratejiler", href: "#/stratejiler", label: t("Strategies"),
    icon: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="8.5" cy="11.5" r="2"/><circle cx="15.5" cy="11.5" r="2"/><path d="M10.5 11.5h3M7 18l1.5-3h7L17 18"/>' },
  { id: "icerikler", href: "#/icerikler", label: t("Originals (title)"),
    icon: '<path d="M3 5.5c3-1.2 6-1 9 1.2 3-2.2 6-2.4 9-1.2v13c-3-1.2-6-1-9 1.2-3-2.2-6-2.4-9-1.2z"/><path d="M12 6.7v13.2"/>' },
  { id: "dergi", href: "#/dergi", label: t("Magazine (tab)"),
    icon: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M8.5 7h7M8.5 10h4"/><path d="M8.5 13.5h7V18h-7z"/>' },
];

const viewRoot = document.getElementById("view");
const tabbar = document.getElementById("tabbar");
tabbar.setAttribute("aria-label", t("Main tabs"));
let cleanup = null;
let lastPath = null;


// Other spellings of the About & Support address (old links, the website's hakkimizda.html,
// "#/strateji/hakkinda" from a slug-based link). They open the About screen, never "not found".
const ABOUT_ALIASES = new Set(["hakkinda", "hakkimizda", "hakkinda-destek", "about", "info", "bilgi", "destek", "gizlilik"]);

/** "/Hakkinda/", "/hakkımızda", "/strateji/hakkinda" → "/hakkinda"; other paths lose trailing slashes. */
function normalizePath(route) {
  let clean = route;
  try { clean = decodeURIComponent(route); } catch { /* keep the raw address */ }
  clean = clean.toLocaleLowerCase("tr").replaceAll("ı", "i").replace(/\.html$/, "").replace(/\/+$/, "") || "/";
  if (!clean.startsWith("/")) clean = `/${clean}`;
  const parts = clean.split("/").filter(Boolean);
  const last = parts.at(-1);
  if (parts.length && parts.length <= 2 && ABOUT_ALIASES.has(last) && (parts.length === 1 || /^(strateji|icerik|sayfa)$/.test(parts[0]))) {
    return "/hakkinda";
  }
  return clean;
}

function resolve(path) {
  const [rawRoute, query = ""] = path.split("?");
  const route = normalizePath(rawRoute);
  const params = new URLSearchParams(query);
  for (const [pattern, view] of ROUTES) {
    const match = route.match(pattern);
    if (match) return view(...(match.length > 1 ? match.slice(1) : [params]));
  }
  return notFoundView();
}

/**
 * Renders the current route. `keepScroll` is used for in-place updates (e.g. timer state);
 * `back`: the screen is being returned to (its scroll position comes back, pop animation).
 */
export function render({ keepScroll = false, back: goingBack = false } = {}) {
  const path = currentPath();
  const scrollers = keepScroll ? [...viewRoot.querySelectorAll("[data-scroll]")].map(el => el.scrollTop) : [];
  cleanup?.();
  cleanup = null;

  const view = resolve(path);
  viewRoot.style.transform = ""; // the end of an edge swipe back
  viewRoot.style.transition = "";
  viewRoot.innerHTML = view.html.toString();
  viewRoot.classList.toggle("is-dark", Boolean(view.dark)); // bar colours (navbar.js)
  document.body.classList.toggle("immersive", Boolean(view.immersive));
  setSystemBars(Boolean(view.dark) || isAmbience());
  renderTabs(view.tab);
  if (!keepScroll && path !== lastPath) playEnter(goingBack ? "pop" : view.immersive ? "push" : "fade");
  // `arrived`: the screen was just opened (not an in-place re-render of the same screen).
  const viewCleanup = view.mount?.(viewRoot, { render, navigate, arrived: !keepScroll && path !== lastPath }) ?? null;
  const barsCleanup = connectBars(viewRoot);
  const clockCleanup = view.dark && !view.immersive ? followDarkTop() : null;
  cleanup = () => { barsCleanup(); clockCleanup?.(); viewCleanup?.(); };

  if (keepScroll) {
    viewRoot.querySelectorAll("[data-scroll]").forEach((el, i) => { el.scrollTop = scrollers[i] ?? 0; });
  } else if (goingBack) {
    restoreScroll(path, viewRoot);
    focusHeading(viewRoot);
  } else if (path !== lastPath) {
    // Move focus to the new screen's heading so screen readers announce the change.
    focusHeading(viewRoot);
  }
  lastPath = path;
  syncMusic(); // the cassette's music: some screens need quiet
}

/** The Magazine tab has a dark top over a light page and no bar: once the top has scrolled away, the phone's clock turns dark too. */
function followDarkTop() {
  const scroller = viewRoot.querySelector("[data-scroll]");
  const top = scroller?.querySelector(".magazine-hero");
  if (!top) return null;
  const update = () => setSystemBars(isAmbience() || top.getBoundingClientRect().bottom > 24);
  scroller.addEventListener("scroll", update, { passive: true });
  requestAnimationFrame(update); // a screen returned to may already be scrolled
  return () => scroller.removeEventListener("scroll", update);
}

// Screen change: a short (~200 ms) fade with a slight slide; a pushed screen (strategy, reading,
// focus) comes in from the side. The class is removed when it ends so no transform lingers
// (a transformed ancestor would trap position: fixed overlays). Reduced motion turns it off.
const ENTER = ["enter-push", "enter-fade", "enter-pop"];
function playEnter(kind) {
  viewRoot.classList.remove(...ENTER);
  void viewRoot.offsetWidth; // restart the animation when screens follow each other quickly
  viewRoot.classList.add(`enter-${kind}`);
}
viewRoot.addEventListener("animationend", event => {
  if (event.target === viewRoot) viewRoot.classList.remove(...ENTER);
});

// Only redrawn when the active tab changes, so the active pill animates once, not on every update.
let shownTab;
function renderTabs(active) {
  if (active === shownTab && tabbar.childElementCount) return;
  shownTab = active;
  tabbar.innerHTML = TABS.map(tab => html`
    <a href="${tab.href}" class="tab" ${tab.id === active ? html`aria-current="page"` : ""}>
      <svg viewBox="0 0 24 24" aria-hidden="true">${raw(tab.icon)}</svg>
      <span>${tab.label}</span>
    </a>`).join("");
}

// Links marked data-replace (step navigation) don't pile up history entries,
// so the system back button returns to the library instead of walking steps.
document.addEventListener("click", event => {
  // Back buttons (navbar.js detailBar): one step back in the in-app history, else the link's fallback.
  const backLink = event.target.closest("a[data-nav-back]");
  if (backLink && !event.defaultPrevented) {
    event.preventDefault();
    back(backLink.getAttribute("href").slice(1));
    return;
  }
  const link = event.target.closest("a[data-replace]");
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  navigate(link.getAttribute("href").slice(1), { replace: true });
});

connectSaved();

window.addEventListener("hashchange", event => {
  const move = onHashChange(event, viewRoot); // saves the old screen's scroll before it is replaced
  render({ back: move.back });
});

// Android's own back (the gesture or the button at the bottom). An open card, lock screen or page list decides for
// itself what "back" means (they all listen for Escape); then one screen back, a tab leads to Home, and Home leaves the app.
if (platform === "android") {
  App.addListener("backButton", () => {
    if (document.querySelector(".welcome")) { App.minimizeApp(); return; } // the first-launch card has one way on
    if (overlayOpen() || viewRoot.querySelector(".mag-reader, .beat-screen")) {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      return;
    }
    // A running session keeps running; its own arrow leads back to where it began.
    const leave = viewRoot.querySelector(".focus-run-top a");
    if (leave) { leave.click(); return; }
    const path = currentPath();
    const backLink = viewRoot.querySelector("[data-nav-back]");
    if (backLink) back(backLink.getAttribute("href").slice(1));
    else if (path === "/") App.minimizeApp();
    else if (TABS.some(tab => tab.href === `#${path.split("?")[0]}`)) navigate("/", { replace: true });
    else back("/");
  });
}

// Edge swipe back (iOS; Android has its own gesture): a drag from the left edge of a screen that has a back button follows the
// finger; let go past a third of the width (or with a quick flick) and it goes back, else it settles.
const EDGE = 24;
let swipe = null;
const overlayOpen = () => document.querySelector(".guide, .shield, .gaze, .welcome");
document.addEventListener("touchstart", event => {
  const touch = event.touches[0];
  if (platform === "android" || event.touches.length !== 1 || touch.clientX > EDGE || overlayOpen() || !viewRoot.querySelector("[data-nav-back]")) return;
  swipe = { x: touch.clientX, y: touch.clientY, at: Date.now(), dx: 0, moving: false };
}, { passive: true });
document.addEventListener("touchmove", event => {
  if (!swipe) return;
  const touch = event.touches[0];
  const dx = touch.clientX - swipe.x;
  const dy = touch.clientY - swipe.y;
  if (!swipe.moving) {
    if (Math.abs(dy) > 10 && Math.abs(dy) > dx) { swipe = null; return; } // a vertical scroll
    if (dx < 10) return;
    swipe.moving = true;
    viewRoot.classList.add("is-swiping");
  }
  swipe.dx = Math.max(0, dx);
  viewRoot.style.transform = `translateX(${swipe.dx}px)`;
}, { passive: true });
function endSwipe() {
  if (!swipe) return;
  const { dx, at, moving } = swipe;
  swipe = null;
  if (!moving) return;
  viewRoot.classList.remove("is-swiping");
  const flick = dx > 50 && dx / Math.max(1, Date.now() - at) > 0.5;
  if (dx > innerWidth / 3 || flick) {
    viewRoot.style.transition = "transform .18s ease-out";
    viewRoot.style.transform = `translateX(${innerWidth}px)`;
    const link = viewRoot.querySelector("[data-nav-back]");
    setTimeout(() => {
      if (!link || !back(link.getAttribute("href").slice(1))) { viewRoot.style.transform = ""; viewRoot.style.transition = ""; }
    }, 160);
  } else {
    viewRoot.style.transition = "transform .2s ease";
    viewRoot.style.transform = "";
    setTimeout(() => { viewRoot.style.transition = ""; }, 220);
  }
}
document.addEventListener("touchend", endSwipe);
document.addEventListener("touchcancel", endSwipe);

await loadState();
await prepareDownloads();
// Home screen widget: the running session and the language, kept in step with every change.
syncWidget(getState().session, lang);
onChange(state => syncWidget(state.session, lang));
// The language choice is also kept in native storage: restore it if the web view's storage was cleared.
if (await syncLang()) await new Promise(() => {}); // restarting in the saved language
// The daily reminder carries text: after a language change it is scheduled again in the new language.
{
  const { reminder, reminderLang } = getState().settings;
  if (reminder?.on && reminderLang !== lang) {
    scheduleDailyReminder(reminder.time).then(result => { if (result === "scheduled") setSetting("reminderLang", lang); }).catch(() => {});
  }
}
// The Sunday evening notice carries the week's total: set again at launch and after every session.
{
  let last = getState().history[0]?.endedAt;
  syncWeekNotice();
  onChange(state => {
    if (state.history[0]?.endedAt === last) return;
    last = state.history[0]?.endedAt;
    syncWeekNotice();
  });
}
startDecks();
applyAmbience(); // restore the cassette in/out look from last time
connectApp({ navigate, render, currentPath });
connectNews({ navigate });
// Reopen a running focus session when the app is launched again.
if (currentSession() && currentPath() === "/") history.replaceState(null, "", "#/odak");
render();

// The opening splash (index.html) plays for 1.5 s over the already-rendered screen.
const splash = document.getElementById("splash");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
setTimeout(() => splash?.remove(), reduceMotion ? 250 : 1500);
// Decode the cassette sound in the background so the first tap plays it instantly.
setTimeout(preloadTapeSound, 800);

// Newer strategies / articles from the site, without an App Store update (content.js).
// Checked after the first screen is up, and again when the app comes back to the front.
// Browsing screens redraw at once; a strategy being read, a focus session or a form keeps
// its screen and shows the new content on the next visit.
const LIVE_UPDATE = /^\/(?:stratejiler|icerikler|dergi)?(?:\?.*)?$/;
const checkContent = () => Promise.all([refreshContent(), refreshMagazine()]).then(changed => {
  if (changed.some(Boolean) && LIVE_UPDATE.test(currentPath())) render({ keepScroll: true });
});
setTimeout(checkContent, 1500);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkContent(); });

const showFocus = () => (currentPath() === "/odak" ? render() : navigate("/odak"));
connectSilence({
  navigate,
  render,
  // Home screen widget: straight to the clock, nothing to choose on the way.
  startNow() {
    const session = currentSession();
    // A session that ran out unseen is saved first; one still running (or paused) is simply shown.
    if (session && !isPaused(session) && remainingMs(session) <= 0) finishSession(true);
    if (!currentSession()) startEmergency();
    showFocus();
  },
  // iOS Focus filter: a Focus turned on → start a session when the app opens.
  startFocus(minutes) {
    if (currentSession()) finishSession(false);
    startSession({ minutes, silence: false, keepAwake: true });
    showFocus();
  },
});
