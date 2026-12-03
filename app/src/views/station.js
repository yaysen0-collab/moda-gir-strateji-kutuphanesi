// Ana Sayfa · Karşılama İstasyonu. Not a timer: a station for breaking the moment before you start.
//   1. "turn off distractions" — set up one-tap Do Not Disturb (compact badge once ready)
//   2. the cassette deck + "put me in a random mode" → a random strategy
//   3. two doors: strategies / original content, and a short intro to the original content
// The "not a timer" pitch appears only once, as a full-screen card on the very first launch.
import { html } from "../html.js";
import { BRAND_MARK, t } from "../i18n.js";
import { articles, randomStrategy, sessionOrigin, strategies } from "../content.js";
import { getState, setSetting } from "../store.js";
import { currentSession, formatClock, isPaused, remainingMs } from "../timer.js";
import { haptic, platform } from "../device.js";
import { closeFocusGuide, focusReady, openFocusGuide } from "../focus-guide.js";
import { PRIVACY_SHORT, TAGLINE, WELCOME_COMPARE, WELCOME_NO_LOCK } from "../app-info.js";
import { dndActive, dndOff, dndOn, refreshSilenceReady } from "../silence.js";
import { deck, isAmbience, playTapeSound, setAmbience, toggleAmbience } from "../cassette.js";
import { articleCard } from "../cards.js";
import { icon, pattern } from "../art.js";
import { appPill, webShowcase } from "../web-funnel.js";

export const ARTICLES_INTRO =
  t("Başarılı isimlerden alınan gerçek odaklanma hikâyeleri ve günlük hayat stratejileri.");

const PITCH_TITLE = t("Bu bir kronometre değil; masaya oturamadığın, elinin sürekli telefona gittiği o ilk anı kırma istasyonu.");
const PITCH_TEXT = t("Kafan mı dağınık? Sana uyan stratejiyi seç, 2 dakikada mantığını çöz ve tek tuşla bildirimleri susturup kasedi tak. Gerisini uygulamaya bırak.");

/** Daily reminder row under Do Not Disturb: "Kur" until set, then the time (views/reminders.js). */
function reminderRow() {
  const { reminder } = getState().settings;
  return html`
    <a class="dnd-pill dnd-guide reminder-pill ${reminder.on ? "is-ready" : ""}" href="#/hatirlatici">
      <span class="dnd-pill-icon">${icon("bell")}</span>
      <span class="dnd-pill-text">${reminder.on ? t("Günlük odak hatırlatıcısı · {time}", { time: reminder.time }) : t("Günlük Odak Hatırlatıcısı")}</span>
      <span class="dnd-state">${reminder.on ? t("Düzenle") : t("Kur →")}</span>
    </a>`;
}

/**
 * Do Not Disturb, one line.
 * iPhone without the shortcut → never a dead tap: a one-step guide card opens;
 * after "Açtım, Hazırım" the badge stays "✓ Odak modu hazır" (saved on the device).
 * iPhone with the shortcut → a real on/off toggle.
 */
function silenceCard(ready, active) {
  if (!ready) {
    const done = focusReady();
    return html`
      <button type="button" class="dnd-pill dnd-guide ${done ? "is-ready" : ""}" data-focus-guide>
        <span class="dnd-pill-icon">${icon("moon")}</span>
        <span class="dnd-pill-text">${done ? t("✓ Odak modu hazır") : t("Rahatsız Etme Modunu Aç")}</span>
        <span class="dnd-state">${done ? t("Nasıl?") : t("Aç →")}</span>
      </button>`;
  }
  return html`
    <button type="button" class="dnd-pill dnd-toggle ${active ? "is-on" : ""}" data-dnd-toggle aria-pressed="${String(active)}">
      <span class="dnd-pill-icon">${icon("moon")}</span>
      <span class="dnd-pill-text">${active ? t("Rahatsız Etme Aktif · Kapat") : t("Rahatsız Etme Modunu Aç")}</span>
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
        <dl class="compare" aria-label="${t("Moda Gir ile sıradan sayaçların farkı")}">
          ${WELCOME_COMPARE.map(row => html`
            <div class="compare-row ${row.us ? "is-us" : ""}"><dt>${row.name}</dt><dd>${row.text}</dd></div>`)}
        </dl>
        <p class="welcome-note">${WELCOME_NO_LOCK}</p>
        <button type="button" class="button big welcome-ok" data-welcome-ok>${t("Anladım, İstasyonu Aç")}</button>
      </div>
    </div>`;
}

function sessionBanner() {
  const session = currentSession();
  if (!session) return "";
  const origin = sessionOrigin(session);
  return html`
    <a class="session-banner" href="#/odak">
      <span class="tape-kicker">${isPaused(session) ? t("Duraklatıldı") : t("Şerit dönüyor")}</span>
      <strong>${origin ? origin.title : t("Odak oturumu")}</strong>
      <span class="session-time"><span data-session-time>${formatClock(remainingMs(session))}</span> ${icon("arrow", "dnd-arrow")}</span>
    </a>`;
}

// App Store "Privacy Nutrition Label": Data Not Collected. Keep app-info.js in step with it.

export function stationView() {
  const state = getState();
  const cachedReady = state.settings.dndReady;
  const inserted = isAmbience() || (Boolean(currentSession()) && !isPaused(currentSession()));
  const showWelcome = !state.settings.welcomed;

  return {
    tab: "ana",
    dark: true,
    html: html`
      <div class="screen station" data-scroll>
        <section class="station-top">
          <header class="home-brand">
            <span class="brand on-dark">
              <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>
              <span class="brand-text">${BRAND_MARK}<small class="brand-tagline">${TAGLINE}</small></span>
            </span>
            <a class="icon-button home-info" href="#/hakkinda" aria-label="${t("Hakkında, destek ve geri bildirim")}">${icon("info")}</a>
          </header>
          ${webShowcase ? html`<div>${appPill()}</div>` : html`<div class="station-pills"><div data-dnd>${silenceCard(cachedReady, dndActive())}</div>${reminderRow()}</div>`}
          ${sessionBanner()}

          <h1 class="visually-hidden" tabindex="-1" data-autofocus>${t("Moda Gir ana sayfa")}</h1>

          <button type="button" class="deck-button" data-ambience-deck data-tape-toggle
            aria-pressed="${isAmbience()}" aria-label="${t("Kaseti tak ya da çıkar: Moda Gir ambiyansı")}">
            ${deck({ state: inserted ? "playing" : "open", label: t("Kaset çalar") })}
            <span class="deck-hint" data-ambience-label data-on="${t("Kaseti çıkar")}" data-off="${t("Kaseti tak")}">${isAmbience() ? t("Kaseti çıkar") : t("Kaseti tak")}</span>
          </button>
          <button type="button" class="random-button" data-random>
            <span class="tape-play" aria-hidden="true">${icon("shuffle", "random-icon")}</span>
            <strong>${t("Bugün beni rastgele bir moda sok")}</strong>
          </button>
        </section>

        <section class="station-section">
          <h2>${t("Şu an ne yapmak istiyorsun?")}</h2>
          <div class="doors">
            <a class="door door-strategies" href="#/stratejiler">
              ${pattern("reels")}
              <span class="door-icon">${icon("cassette")}</span>
              <strong>${t("Stratejileri keşfet")}</strong>
              <small>${t("Adım adım uygulanabilir odaklanma teknikleri.")}</small>
              <span class="door-meta">${t("{n} strateji", { n: strategies.length })} ${icon("arrow", "dnd-arrow")}</span>
            </a>
            <a class="door door-articles" href="#/icerikler">
              ${pattern("wave")}
              <span class="door-icon">${icon("hikaye")}</span>
              <strong>${t("Özgün içerikler")}</strong>
              <small>${ARTICLES_INTRO}</small>
              <span class="door-meta">${t("{n} okuma", { n: articles.length })} ${icon("arrow", "dnd-arrow")}</span>
            </a>
          </div>
        </section>

        ${articles.length ? html`
          <section class="station-section">
            <div class="section-head">
              <h2>${t("Kurucunun seçkisinden")}</h2>
              <a class="see-all" href="#/icerikler">${t("Tümü")} ${icon("arrow", "see-all-icon")}</a>
            </div>
            <div class="rail" role="list">
              ${articles.slice(0, 6).map(item => html`<div role="listitem">${articleCard(item, "feature")}</div>`)}
            </div>
          </section>` : ""}

        <footer class="station-foot">
          <details class="privacy-note">
            <summary>${icon("lock", "privacy-icon")}${t("Gizlilik ve Veri Güvenliği")}</summary>
            <p>${PRIVACY_SHORT}</p>
            <a class="privacy-more" href="#/hakkinda">${t("Gizlilik politikasının tamamı ›")}</a>
          </details>
          <nav class="foot-links" aria-label="${t("Destek")}">
            <a href="#/geri-bildirim">${t("Geri Bildirim & İstek Gönder")}</a>
            <a href="#/hakkinda">${t("Hakkında & Destek")}</a>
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



      // Do Not Disturb toggle. The card is repainted once the shortcut setting is read.
      const dndSlot = root.querySelector("[data-dnd]"); // absent on the web (app pill instead)
      const paintDnd = () => { if (dndSlot) dndSlot.innerHTML = silenceCard(getState().settings.dndReady, dndActive()).toString(); };
      if (dndSlot) refreshSilenceReady().then(paintDnd).catch(() => {});
      dndSlot?.addEventListener("click", async event => {
        if (event.target.closest("[data-focus-guide]")) {
          openFocusGuide({
            onReady: () => {
              paintDnd();
              dndSlot.querySelector("[data-focus-guide]")?.focus({ preventScroll: true });
            },
          });
          return;
        }
        const toggle = event.target.closest("[data-dnd-toggle]");
        if (!toggle || toggle.disabled) return;
        toggle.disabled = true;
        if (dndActive()) {
          await dndOff();
          haptic();
        } else {
          const result = await dndOn();
          if (["ios-setup", "shortcut-error"].includes(result)) {
            app.navigate("/odak/sessiz"); // permission or shortcut missing: the setup screen explains
            return;
          }
          haptic("success");
        }
        paintDnd();
        dndSlot.querySelector("[data-dnd-toggle]")?.focus();
      });

      const time = root.querySelector("[data-session-time]");
      if (time) {
        const interval = setInterval(() => {
          const session = currentSession();
          if (session) time.textContent = formatClock(remainingMs(session));
        }, 1000);
        timers.push(interval);
      }
      return () => {
        timers.forEach(id => { clearTimeout(id); clearInterval(id); });
        closeFocusGuide();
      };
    },
  };
}
