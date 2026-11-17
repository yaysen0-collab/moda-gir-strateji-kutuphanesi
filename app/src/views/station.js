// Ana Sayfa · Karşılama İstasyonu. The first screen for new users (e.g. from social media):
//   1. "turn off distractions" — set up one-tap Do Not Disturb (compact badge once ready)
//   2. the cassette deck + "put me in a random mode" → a random strategy
//   3. two doors: strategies / original content, and a short intro to the original content
import { html } from "../html.js";
import { articles, byId, strategies } from "../content.js";
import { getState } from "../store.js";
import { currentSession, formatClock, isPaused, remainingMs } from "../timer.js";
import { haptic } from "../device.js";
import { refreshSilenceReady } from "../silence.js";
import { deck, isAmbience, playTapeSound, setAmbience, toggleAmbience } from "../cassette.js";
import { articleCard } from "../cards.js";
import { icon, pattern } from "../art.js";

export const ARTICLES_INTRO =
  "Kurucunun bizzat iletişime geçerek başarılı isimlerden e-posta yoluyla aldığı gerçek odaklanma hikâyeleri ve günlük hayat stratejileri.";

let lastRandom = null;

/** A random strategy, never the same one twice in a row (when there is a choice). */
function randomStrategy() {
  const pool = strategies.length > 1 ? strategies.filter(s => s.slug !== lastRandom) : strategies;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  lastRandom = pick?.slug ?? null;
  return pick;
}

/** One line: icon + one sentence + "Kur →" (or "Aktif ✓" once set up). */
function silenceCard(ready) {
  return html`
    <a class="dnd-pill ${ready ? "is-ready" : ""}" href="#/odak/sessiz">
      <span class="dnd-pill-icon">${icon("moon")}</span>
      <span class="dnd-pill-text">Tek dokunuşla sessize al</span>
      <span class="dnd-state">${ready ? "Aktif ✓" : "Kur →"}</span>
    </a>`;
}

function sessionBanner() {
  const session = currentSession();
  if (!session) return "";
  const strategy = session.strategyId ? byId.get(session.strategyId) : null;
  return html`
    <a class="session-banner" href="#/odak">
      <span class="tape-kicker">${isPaused(session) ? "Duraklatıldı" : "Şerit dönüyor"}</span>
      <strong>${strategy ? strategy.title : "Odak oturumu"}</strong>
      <span class="session-time"><span data-session-time>${formatClock(remainingMs(session))}</span> ${icon("arrow", "dnd-arrow")}</span>
    </a>`;
}

export function stationView() {
  const state = getState();
  const cachedReady = state.settings.dndReady;
  const inserted = isAmbience() || (Boolean(currentSession()) && !isPaused(currentSession()));

  return {
    tab: "ana",
    dark: true,
    html: html`
      <div class="screen station" data-scroll>
        <section class="station-top">
          <header class="home-brand">
            <span class="brand on-dark"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>MODA GİR</span>
          </header>
          <div data-dnd>${silenceCard(cachedReady)}</div>
          ${sessionBanner()}

          <h1 tabindex="-1" data-autofocus>Bugün hangi <em>moda gireceksin?</em></h1>

          <button type="button" class="deck-button" data-ambience-deck data-tape-toggle
            aria-pressed="${isAmbience()}" aria-label="Kaseti tak ya da çıkar: Moda Gir ambiyansı">
            ${deck({ state: inserted ? "playing" : "open", label: "Kaset çalar" })}
            <span class="deck-hint" data-ambience-label data-on="Kaseti çıkar" data-off="Kaseti tak">${isAmbience() ? "Kaseti çıkar" : "Kaseti tak"}</span>
          </button>
          <button type="button" class="random-button" data-random>
            <span class="tape-play" aria-hidden="true">${icon("shuffle", "random-icon")}</span>
            <span><strong>Bugün beni rastgele bir moda sok</strong><small>Havuzdan bir strateji seçilir, hemen başlarsın</small></span>
          </button>
        </section>

        <section class="station-section">
          <h2>Şu an ne yapmak istiyorsun?</h2>
          <div class="doors">
            <a class="door door-strategies" href="#/stratejiler">
              ${pattern("reels")}
              <span class="door-icon">${icon("cassette")}</span>
              <strong>Stratejileri keşfet</strong>
              <small>Adım adım uygulanabilir odaklanma teknikleri.</small>
              <span class="door-meta">${strategies.length} strateji ${icon("arrow", "dnd-arrow")}</span>
            </a>
            <a class="door door-articles" href="#/icerikler">
              ${pattern("wave")}
              <span class="door-icon">${icon("hikaye")}</span>
              <strong>Özgün içerikler</strong>
              <small>${ARTICLES_INTRO}</small>
              <span class="door-meta">${articles.length} okuma ${icon("arrow", "dnd-arrow")}</span>
            </a>
          </div>
        </section>

        ${articles.length ? html`
          <section class="station-section">
            <div class="section-head">
              <h2>Kurucunun seçkisinden</h2>
              <a class="see-all" href="#/icerikler">Tümü ${icon("arrow", "see-all-icon")}</a>
            </div>
            <div class="rail" role="list">
              ${articles.slice(0, 6).map(item => html`<div role="listitem">${articleCard(item, "feature")}</div>`)}
            </div>
          </section>` : ""}
      </div>`,

    mount(root, app) {
      const timers = [];
      let leaving = false;

      // Back on the home screen = the session with that cassette is over: it ejects by itself
      // (shown in, then slides out onto the floor) and the page returns to the paper look.
      if (app.arrived && isAmbience()) {
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        timers.push(setTimeout(() => {
          setAmbience(false);
          root.querySelector("[data-tape-toggle]")?.setAttribute("aria-pressed", "false");
        }, reduce ? 0 : 350));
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
      const tapeButton = root.querySelector("[data-tape-toggle]");
      tapeButton.addEventListener("click", () => {
        toggleAmbience();
        tapeButton.setAttribute("aria-pressed", String(isAmbience()));
      });

      // Update the Do Not Disturb card if the real state differs from the cached one.
      refreshSilenceReady().then(ready => {
        const slot = root.querySelector("[data-dnd]");
        if (slot && ready !== cachedReady) slot.innerHTML = silenceCard(ready).toString();
      }).catch(() => {});

      const time = root.querySelector("[data-session-time]");
      if (time) {
        const interval = setInterval(() => {
          const session = currentSession();
          if (session) time.textContent = formatClock(remainingMs(session));
        }, 1000);
        timers.push(interval);
      }
      return () => timers.forEach(id => { clearTimeout(id); clearInterval(id); });
    },
  };
}
