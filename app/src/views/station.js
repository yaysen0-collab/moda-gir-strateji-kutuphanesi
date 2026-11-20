// Ana Sayfa · Karşılama İstasyonu. Not a timer: a station for breaking the moment before you start.
//   1. "turn off distractions" — set up one-tap Do Not Disturb (compact badge once ready)
//   2. three "threshold gates": pick what's blocking you → that strategy
//   3. the cassette deck + "put me in a random mode" → a random strategy
//   4. two doors: strategies / original content, and a short intro to the original content
// The "not a timer" pitch appears only once, as a full-screen card on the very first launch.
import { html } from "../html.js";
import { articles, bySlug, sessionOrigin, strategies } from "../content.js";
import { getState, setSetting } from "../store.js";
import { currentSession, formatClock, isPaused, remainingMs } from "../timer.js";
import { haptic } from "../device.js";
import { dndActive, dndOff, dndOn, refreshSilenceReady, syncDnd } from "../silence.js";
import { deck, isAmbience, playTapeSound, setAmbience, toggleAmbience } from "../cassette.js";
import { articleCard } from "../cards.js";
import { icon, pattern } from "../art.js";

export const ARTICLES_INTRO =
  "Kurucunun bizzat iletişime geçerek başarılı isimlerden e-posta yoluyla aldığı gerçek odaklanma hikâyeleri ve günlük hayat stratejileri.";

const PITCH_TITLE = "Bu bir kronometre değil; masaya oturamadığın, elinin sürekli telefona gittiği o ilk anı kırma istasyonu.";
const PITCH_TEXT = "Kafan mı dağınık? Sana uyan stratejiyi seç, 2 dakikada mantığını çöz ve tek tuşla bildirimleri susturup kasedi tak. Gerisini uygulamaya bırak.";

// Three one-tap doors into the strategy that fits the block the user feels right now.
const GATES = [
  { slug: "iyi-giderken-durma-teknigi", text: "Başlayamıyorum, gözümde büyüyor", hint: "5 dakikalık ilk adım" },
  { slug: "surekli-yari-dikkat-tuzagi", text: "Telefon elimden düşmüyor", hint: "Bildirimleri kapat ve moda gir" },
  { slug: "acik-donguleri-kapat-zeigarnik-etkisi", text: "Kafam çok dolu, nereden başlasam?", hint: "Zihin boşaltma kartı" },
].filter(gate => bySlug.has(gate.slug));

let lastRandom = null;

/** A random strategy, never the same one twice in a row (when there is a choice). */
function randomStrategy() {
  const pool = strategies.length > 1 ? strategies.filter(s => s.slug !== lastRandom) : strategies;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  lastRandom = pick?.slug ?? null;
  return pick;
}

/**
 * Do Not Disturb on/off, one line. Not set up yet → leads to the setup screen ("Kur →").
 * Set up → a toggle: "Rahatsız Etme Modunu Aç", and once on (lime) "Rahatsız Etme Aktif · Kapat".
 */
function silenceCard(ready, active) {
  if (!ready) {
    return html`
      <a class="dnd-pill" href="#/odak/sessiz">
        <span class="dnd-pill-icon">${icon("moon")}</span>
        <span class="dnd-pill-text">Rahatsız Etme Modunu Aç</span>
        <span class="dnd-state">Kur →</span>
      </a>`;
  }
  return html`
    <button type="button" class="dnd-pill dnd-toggle ${active ? "is-on" : ""}" data-dnd-toggle aria-pressed="${String(active)}">
      <span class="dnd-pill-icon">${icon("moon")}</span>
      <span class="dnd-pill-text">${active ? "Rahatsız Etme Aktif · Kapat" : "Rahatsız Etme Modunu Aç"}</span>
      <span class="dnd-switch" aria-hidden="true"><i></i></span>
    </button>`;
}

function gates() {
  return html`
    <div class="gates" role="list" aria-labelledby="tikanma-baslik">
      ${GATES.map(gate => html`
        <a class="gate" role="listitem" href="#/strateji/${gate.slug}" data-gate>
          <span class="gate-text"><strong>“${gate.text}”</strong><small>${gate.hint}</small></span>
          ${icon("arrow", "gate-arrow")}
        </a>`)}
    </div>`;
}

function welcomeCard() {
  return html`
    <div class="welcome" role="dialog" aria-modal="true" aria-labelledby="karsilama-baslik" data-welcome>
      <div class="welcome-card">
        <span class="brand on-dark"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>MODA GİR</span>
        <h1 id="karsilama-baslik" tabindex="-1">${PITCH_TITLE}</h1>
        <p>${PITCH_TEXT}</p>
        <button type="button" class="button big welcome-ok" data-welcome-ok>Anladım, İstasyonu Aç</button>
      </div>
    </div>`;
}

function sessionBanner() {
  const session = currentSession();
  if (!session) return "";
  const origin = sessionOrigin(session);
  return html`
    <a class="session-banner" href="#/odak">
      <span class="tape-kicker">${isPaused(session) ? "Duraklatıldı" : "Şerit dönüyor"}</span>
      <strong>${origin ? origin.title : "Odak oturumu"}</strong>
      <span class="session-time"><span data-session-time>${formatClock(remainingMs(session))}</span> ${icon("arrow", "dnd-arrow")}</span>
    </a>`;
}

// App Store "Privacy Nutrition Label": Data Not Collected. Keep this text in step with it.
const PRIVACY_TEXT = "Moda Gir hesap veya giriş gerektirmez. Çalışma kartlarına yazdığınız tüm notlar, odak geçmişiniz ve tercihleriniz yalnızca kendi cihazınızda saklanır; hiçbir sunucuya gönderilmez ve üçüncü taraflarla paylaşılmaz.";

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
            <span class="brand on-dark"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>MODA GİR</span>
          </header>
          <div data-dnd>${silenceCard(cachedReady, dndActive())}</div>
          ${sessionBanner()}

          <h1 id="tikanma-baslik" tabindex="-1" data-autofocus>Şu an seni <em>ne tıkıyor?</em></h1>
          ${gates()}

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

        <footer class="station-foot">
          <details class="privacy-note">
            <summary>${icon("lock", "privacy-icon")}Gizlilik ve Veri Güvenliği</summary>
            <p>${PRIVACY_TEXT}</p>
          </details>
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

      // A gate tap = choosing a mode: the cassette goes in on the way to the strategy.
      root.querySelectorAll("[data-gate]").forEach(gate => gate.addEventListener("click", event => {
        if (event.metaKey || event.ctrlKey) return;
        event.preventDefault();
        if (leaving) return;
        leaving = true;
        const target = gate.getAttribute("href").slice(1);
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!isAmbience()) setAmbience(true);
        else { haptic(); playTapeSound("insert"); }
        timers.push(setTimeout(() => app.navigate(target), reduce ? 0 : 600));
      }));


      // Do Not Disturb toggle. The card is repainted from the real state (Android) once known.
      const dndSlot = root.querySelector("[data-dnd]");
      const paintDnd = () => { if (dndSlot) dndSlot.innerHTML = silenceCard(getState().settings.dndReady, dndActive()).toString(); };
      Promise.all([refreshSilenceReady(), syncDnd()]).then(paintDnd).catch(() => {});
      dndSlot?.addEventListener("click", async event => {
        const toggle = event.target.closest("[data-dnd-toggle]");
        if (!toggle || toggle.disabled) return;
        toggle.disabled = true;
        if (dndActive()) {
          await dndOff();
          haptic();
        } else {
          const result = await dndOn();
          if (["needs-permission", "ios-setup", "shortcut-error"].includes(result)) {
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
      return () => timers.forEach(id => { clearTimeout(id); clearInterval(id); });
    },
  };
}
