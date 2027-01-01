// Home · the welcome station. Not a timer: a station for breaking the moment before you start.
//   1. the red "Acil Durum" button — straight to the running clock
//   2. the cassette deck + "put me in a random mode" → a random strategy
//   3. two doors: strategies / original content, and a short intro to the original content
// The "not a timer" pitch appears only once, as a full-screen card on the very first launch.
import { html } from "../html.js";
import { BRAND, BRAND_MARK, LOCALE, t } from "../i18n.js";
import { articles, randomStrategy, sessionOrigin, strategies } from "../content.js";
import { getState, setSetting } from "../store.js";
import { currentSession, isPaused, sessionClock, startEmergency } from "../timer.js";
import { haptic } from "../device.js";
import { PRIVACY_SHORT, WELCOME_COMPARE, WELCOME_NO_LOCK } from "../app-info.js";
import { dndActive, dndOff } from "../silence.js";
import { deck, deckState, isAmbience, playTapeSound, setAmbience, toggleAmbience } from "../cassette.js";
import { readCard } from "../cards.js";
import { coverMedia, icon, pattern } from "../art.js";
import { webShowcase } from "../web-funnel.js";
import { largeTitle, tabBar } from "../navbar.js";
import { magazineDoor } from "./magazine.js";
import { savedCount } from "../saved.js";
import { weekDoor } from "../week.js";
import { mountOutreach, outreachBlock } from "../outreach.js";
import { KICKER, L, TITLE, doneForToday, goalSet, isRestDay, planName, progressBar, series, seriesDays, tape, todayMinutes } from "../series.js";

/** "Pushing my limits": the way into the series, with today's place in it. */
function seriesDoor() {
  const st = series();
  const days = seriesDays(st);
  const meta = !st ? L({ tr: "Her gün biraz daha uzun odaklan", en: "Focus a little longer each day", es: "Cada día, un poco más de foco" })
    : st.doneAt ? L({ tr: "{n} / {n} tamamlandı", en: "{n} / {n} complete", es: "{n} / {n} completado" }).replaceAll("{n}", days)
    : doneForToday(st) ? L({ tr: "Gün {d} / {n} · bugün tamam", en: "Day {d} / {n} · done for today", es: "Día {d} / {n} · hoy ya está" }).replace("{d}", st.day - 1).replace("{n}", days)
    : isRestDay(st.day, st) ? L({ tr: "Gün {d} / {n} · dinlenme", en: "Day {d} / {n} · rest", es: "Día {d} / {n} · descanso" }).replace("{d}", st.day).replace("{n}", days)
    : st.plan === "own" ? L({ tr: "Gün {d} / {n} · {goal}", en: "Day {d} / {n} · {goal}", es: "Día {d} / {n} · {goal}" }).replace("{d}", st.day).replace("{n}", days)
      .replace("{goal}", goalSet(st) ? (st.goal.length > 42 ? `${st.goal.slice(0, 40).trim()}…` : st.goal) : L({ tr: "bugünkü hedefini yaz", en: "write today's goal", es: "escribe tu meta de hoy" }))
    : L({ tr: "Gün {d} / {n} · bugün {m} dk", en: "Day {d} / {n} · today {m} min", es: "Día {d} / {n} · hoy {m} min" }).replace("{d}", st.day).replace("{n}", days).replace("{m}", todayMinutes(st));
  return html`
    <section class="station-section">
      <a class="series-door" href="#/seri">
        <span class="series-door-tape">${tape({ top: st ? String(days) : "21+", still: true })}</span>
        <span class="series-door-text">
          <small>${st ? planName(st) : KICKER}</small>
          <strong>${TITLE}</strong>
          <span>${meta}</span>
          ${st && !st.doneAt ? progressBar(st) : ""}
        </span>
      </a>
    </section>`;
}

/** "Your corner": what the person saved and the week's tape, side by side. */
function corner() {
  const count = savedCount();
  const week = webShowcase ? null : weekDoor(); // sessions run in the app only
  return html`
    <section class="station-section">
      <h2>${t("Your corner")}</h2>
      <div class="mine${week ? "" : " is-single"}">
        <a class="mine-card" href="#/kaydettiklerim">${icon("heart", "mine-icon")}<strong>${t("Saved")}</strong><span>${count ? t("Items: {n}", { n: count }) : t("Keep what you like with the heart")}</span></a>
        ${week ? html`<a class="mine-card" href="${week.href}">${icon("week", "mine-icon")}<strong>${t("The week's tape")}</strong><span>${week.text}</span></a>` : ""}
      </div>
    </section>`;
}

/** The hero's small greeting line, by the time of day. */
export function greeting(hour = new Date().getHours()) {
  if (hour < 5) return t("Good night");
  if (hour < 12) return t("Good morning");
  if (hour < 18) return t("Good afternoon");
  return t("Good evening");
}

/** Today's date for the hero, e.g. "5 Aralık Cumartesi" / "Saturday, December 5". */
export function todayLabel(date = new Date()) {
  return date.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" });
}

export const ARTICLES_INTRO =
  t("Real focus stories from accomplished people, and strategies for everyday life.");

const PITCH_TITLE = t("What does research say about focus? Read it in short pieces, each with its source, and try it at your desk.");
const PITCH_TEXT = t("Every strategy rests on peer-reviewed studies and tells you what they found, and what they didn't. Get the idea in 2 minutes, then silence notifications and insert the tape in one tap.");

/** Only while the app itself has Do Not Disturb on: one tap switches it off again. Otherwise nothing. */
function silenceRow() {
  if (webShowcase || !dndActive()) return "";
  return html`
    <button type="button" class="dnd-pill dnd-toggle is-on" data-dnd-off>
      <span class="dnd-pill-icon">${icon("moon")}</span>
      <span class="dnd-pill-text">${t("Do Not Disturb On · Turn Off")}</span>
      <span class="dnd-switch" aria-hidden="true"><i></i></span>
    </button>`;
}

function welcomeCard() {
  return html`
    <div class="welcome" role="dialog" aria-modal="true" aria-labelledby="karsilama-baslik" data-welcome>
      <div class="welcome-card">
        <span class="brand on-dark"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>${BRAND_MARK}</span>
        <h1 id="karsilama-baslik" tabindex="-1">${PITCH_TITLE}</h1>
        <p>${PITCH_TEXT}</p>
        <dl class="compare" aria-label="${t("How Taped In differs from ordinary timers")}">
          ${WELCOME_COMPARE.map(row => html`
            <div class="compare-row ${row.us ? "is-us" : ""}"><dt>${row.name}</dt><dd>${row.text}</dd></div>`)}
        </dl>
        <p class="welcome-note">${WELCOME_NO_LOCK}</p>
        <button type="button" class="button big welcome-ok" data-welcome-ok>${t("Got It, Open the Station")}</button>
      </div>
    </div>`;
}

function sessionBanner() {
  const session = currentSession();
  if (!session) return "";
  const origin = sessionOrigin(session);
  return html`
    <a class="session-banner" href="#/odak">
      <span class="tape-kicker">${isPaused(session) ? t("Paused") : t("Tape rolling")}</span>
      <strong>${session.open ? t("Emergency focus") : origin ? origin.title : t("Focus session")}</strong>
      <span class="session-time"><span data-session-time>${sessionClock(session)}</span> ${icon("arrow", "dnd-arrow")}</span>
    </a>`;
}

/** "Acil Durum", beside the title: one tap, no choices; the lock screen opens and counts up. Not while a session runs. */
function emergencyButton() {
  if (webShowcase || currentSession()) return "";
  return html`
    <button type="button" class="emergency-button" data-emergency>
      <svg class="emergency-siren" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 1.8v2.4M4.3 4.6 6 6.3M19.7 4.6 18 6.3M1.8 11.6h2.4M19.8 11.6h2.4"/>
        <path class="is-solid" d="M6.6 17v-4.6a5.4 5.4 0 0 1 10.8 0V17z"/><path d="M4.6 20.4h14.8"/>
      </svg>
      <span class="emergency-text"><strong>${t("Emergency")}</strong><small>${t("Focus now")}</small></span>
    </button>`;
}

// App Store "Privacy Nutrition Label": Data Not Collected. Keep app-info.js in step with it.

export function stationView() {
  const state = getState();
  const inserted = isAmbience() || (Boolean(currentSession()) && !isPaused(currentSession()));
  const showWelcome = !state.settings.welcomed;
  // The strategies door shows a strategy photo, like the Originals door below it.
  const doorPhoto = (strategies.find(s => s.photoUrl?.includes("uzaga-bak")) ?? strategies.find(s => s.photoUrl))?.photoUrl ?? null;

  return {
    tab: "ana",
    dark: true,
    html: html`
      <div class="screen station" data-scroll>
        ${tabBar({ title: BRAND, overlay: true })}
        <section class="station-top">
          <header class="hero-head">
            <div class="hero-name">
              ${largeTitle(BRAND)}
              <p class="hero-greeting">${greeting()}</p>
            </div>
            ${emergencyButton()}
          </header>
          ${silenceRow()}
          ${sessionBanner()}
          <div class="deck-button" data-ambience-deck data-tape-toggle>
            ${deck({ state: inserted ? deckState() : "open", controls: true, label: t("Tape deck") })}
            <button type="button" class="deck-hint" aria-pressed="${String(isAmbience())}" aria-label="${t("Insert or eject the tape: Taped In ambience")}" data-ambience-label data-on="${t("Eject tape")}" data-off="${t("Insert tape")}">${isAmbience() ? t("Eject tape") : t("Insert tape")}</button>
          </div>
          <div class="hero-cta">
            <p class="hero-question">${t("Which mode are you in today?")}</p>
            <button type="button" class="random-button" data-random>
              <span class="tape-play" aria-hidden="true">${icon("shuffle", "random-icon")}</span>
              <strong>${t("Put me in a random mode today")}</strong>
            </button>
          </div>
        </section>

        ${outreachBlock()}

        ${seriesDoor()}

        ${corner()}

        ${magazineDoor()}

        <section class="station-section">
          <h2>${t("What do you want to do right now?")}</h2>
          <div class="doors">
            <a class="door door-strategies${doorPhoto ? " has-photo" : ""}" href="#/stratejiler">
              ${doorPhoto ? html`<span class="cover-media"><img class="cover-photo" src="${doorPhoto}" alt="" decoding="async"></span>` : pattern("reels")}
              <span class="door-icon">${icon("cassette")}</span>
              <strong>${t("Explore strategies")}</strong>
              <small>${t("Research-based focus techniques, each with its source.")}</small>
              <span class="door-meta">${t("{n} strategies", { n: strategies.length })} ${icon("arrow", "dnd-arrow")}</span>
            </a>
            <a class="door door-articles${articles[0]?.coverUrl ? " has-photo" : ""}" href="#/icerikler" style="${articles[0] ? `--accent-c:${articles[0].accentColor ?? "#4936b9"}` : ""}">
              ${articles[0]?.coverUrl ? coverMedia(articles[0], "door") : pattern("wave")}
              <span class="door-icon">${icon("hikaye")}</span>
              <strong>${t("Originals")}</strong>
              <small>${ARTICLES_INTRO}</small>
              <span class="door-meta">${t("{n} reads", { n: articles.length })} ${icon("arrow", "dnd-arrow")}</span>
            </a>
          </div>
        </section>

        ${articles.length ? html`
          <section class="station-section">
            <div class="section-head">
              <h2>${t("Founder's picks")}</h2>
              <a class="see-all" href="#/icerikler">${t("All")} ${icon("arrow", "see-all-icon")}</a>
            </div>
            <div class="rail" role="list">
              ${articles.slice(0, 6).map(item => html`<div role="listitem">${readCard(item, "spot")}</div>`)}
            </div>
          </section>` : ""}

        <footer class="station-foot">
          <nav class="inset-list" aria-label="${t("Support")}">
            <a class="inset-row" href="#/geri-bildirim">
              <span class="inset-icon">${icon("hikaye")}</span><span class="inset-label">${t("Send Feedback & Requests")}</span>${icon("arrow", "inset-chevron")}
            </a>
            <a class="inset-row" href="#/hakkinda">
              <span class="inset-icon">${icon("info")}</span><span class="inset-label">${t("About & Support")}</span>${icon("arrow", "inset-chevron")}
            </a>
            <details class="inset-row privacy-note">
              <summary><span class="inset-icon">${icon("lock")}</span><span class="inset-label">${t("Privacy & Data Security")}</span></summary>
              <div class="inset-more">
                <p>${PRIVACY_SHORT}</p>
                <a class="privacy-more" href="#/hakkinda">${t("Full privacy policy ›")}</a>
              </div>
            </details>
          </nav>
        </footer>
      </div>
      ${showWelcome ? welcomeCard() : ""}`,

    mount(root, app) {
      const timers = [];
      let leaving = false;

      // Back on the home screen = the session with that cassette is over: it ejects by itself
      // (shown in, then slides out onto the floor) and the page returns to the paper look.
      if (app.arrived && isAmbience()) {
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        timers.push(setTimeout(() => setAmbience(false), reduce ? 0 : 350));
      }

      const goRandom = () => {
        if (leaving) return;
        const pick = randomStrategy();
        if (!pick) return;
        leaving = true;
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        // Entering a mode = inserting the cassette: it stays in (saved), so the strategy
        // opens in the "Moda Gir" ambience and the deck is still loaded when you come back.
        if (!isAmbience()) {
          setAmbience(true);
          timers.push(setTimeout(() => app.navigate(`/strateji/${pick.slug}`), reduce ? 0 : 750));
        } else {
          haptic();
          playTapeSound("insert");
          timers.push(setTimeout(() => app.navigate(`/strateji/${pick.slug}`), reduce ? 0 : 450));
        }
      };
      root.querySelectorAll("[data-random]").forEach(button => button.addEventListener("click", goRandom));
      root.querySelector("[data-tape-toggle]").addEventListener("click", toggleAmbience);

      root.querySelector("[data-emergency]")?.addEventListener("click", () => {
        if (leaving) return;
        leaving = true;
        startEmergency();
        app.navigate("/odak");
      });

      // First launch: the pitch as one full-screen card, dismissed for good.
      const welcome = root.querySelector("[data-welcome]");
      if (welcome) {
        requestAnimationFrame(() => welcome.querySelector("h1")?.focus({ preventScroll: true }));
        welcome.querySelector("[data-welcome-ok]").addEventListener("click", () => {
          setSetting("welcomed", true);
          haptic();
          welcome.remove();
          root.querySelector("[data-autofocus]")?.focus({ preventScroll: true });
        });
      }

      root.querySelector("[data-dnd-off]")?.addEventListener("click", async event => {
        const row = event.currentTarget;
        row.disabled = true;
        await dndOff();
        haptic();
        row.remove();
      });

      const time = root.querySelector("[data-session-time]");
      if (time) {
        const interval = setInterval(() => {
          const session = currentSession();
          if (session) time.textContent = sessionClock(session);
        }, 1000);
        timers.push(interval);
      }
      const outreachCleanup = mountOutreach(root);
      return () => {
        outreachCleanup();
        timers.forEach(id => { clearTimeout(id); clearInterval(id); });
      };
    },
  };
}
