import { html } from "../html.js";
import { byId, reflectAction } from "../content.js";
import { getState } from "../store.js";
import {
  acknowledgeSilence, currentSession, finishSession, focusedToday, formatClock, isPaused,
  pauseSession, remainingMs, resumeSession, startSession,
} from "../timer.js";
import { haptic, keepAwake, platform } from "../device.js";

const PRESETS = [5, 10, 25, 50];
const RING = 2 * Math.PI * 46;
const SILENCE_HINT = {
  ios: "Sağ üst köşeden aşağı kaydırıp Kontrol Merkezi'ni aç ve Odak › Rahatsız Etme'yi seç.",
  android: "Ekranın üstünden aşağı kaydırıp hızlı ayarlardan Rahatsız Etme'yi aç.",
  web: "Telefonunda Rahatsız Etme ya da Odak modunu aç.",
};

// The result of the session that just ended, shown once on the finish screen.
let lastResult = null;

function idleView() {
  const state = getState();
  const today = focusedToday(state.history);
  const result = lastResult;
  lastResult = null;
  const resultStrategy = result?.strategyId ? byId.get(result.strategyId) : null;

  return {
    tab: "odak",
    html: html`
      <div class="screen" data-scroll>
        ${result ? html`
          <section class="focus-result" aria-live="polite">
            <p class="label">${result.completed ? "Oturum tamamlandı" : "Oturum bitirildi"}</p>
            <h1 tabindex="-1" data-autofocus>${result.focusedMinutes} dakika odaklandın.</h1>
            ${resultStrategy ? html`
              <p>${resultStrategy.title} için ilk adımı attın. Neler fark ettiğini not etmek ister misin?</p>
              <div class="row-actions">
                ${reflectAction(resultStrategy) ? html`<a class="button primary" href="#/strateji/${resultStrategy.slug}/kart">Not yaz</a>` : ""}
                <a class="button ${reflectAction(resultStrategy) ? "ghost" : "primary"}" href="#/strateji/${resultStrategy.slug}/4">Stratejiye dön</a>
              </div>` : ""}
          </section>` : html`
          <section class="intro">
            <h1 tabindex="-1" data-autofocus>Moda gir.</h1>
            <p>Bir süre seç, telefonu kenara bırak ve tek bir işe odaklan.</p>
          </section>`}

        <section class="presets" aria-label="Hızlı başlat">
          ${PRESETS.map(minutes => html`
            <button type="button" class="preset" data-minutes="${minutes}">
              <strong>${minutes}</strong><span>dakika</span>
            </button>`)}
        </section>

        <section class="stat">
          <p class="label">Bugün</p>
          <p><strong>${today}</strong> dakika odak · ${state.history.filter(e => e.endedAt >= new Date().setHours(0, 0, 0, 0)).length} oturum</p>
        </section>
      </div>`,

    mount(root, app) {
      root.querySelector(".presets").addEventListener("click", event => {
        const button = event.target.closest("[data-minutes]");
        if (!button) return;
        startSession({ minutes: Number(button.dataset.minutes), silence: true, keepAwake: true });
        haptic();
        app.render();
      });
    },
  };
}

function runningView(session) {
  const strategy = session.strategyId ? byId.get(session.strategyId) : null;
  const paused = isPaused(session);

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="focus-screen ${paused ? "is-paused" : ""}">
        <header class="focus-top">
          <a class="icon-button" href="${strategy ? `#/strateji/${strategy.slug}/4` : "#/"}"
            aria-label="Oturumu arka planda sürdür ve geri dön">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
          </a>
          <p class="label">${strategy ? strategy.title : "Serbest odak"}</p>
          <p class="focus-length">${session.minutes} dakikalık oturum</p>
        </header>

        ${session.silence && !session.silenceSeen ? html`
          <aside class="silence-card">
            <strong>Bildirimleri sessize al</strong>
            <p>${SILENCE_HINT[platform] ?? SILENCE_HINT.web}</p>
            <button type="button" class="button small" data-silence-ok>Açtım</button>
          </aside>` : ""}

        <div class="timer" role="timer" aria-label="Kalan süre">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle class="track" cx="50" cy="50" r="46"/>
            <circle class="progress" cx="50" cy="50" r="46" stroke-dasharray="${RING}" data-ring/>
          </svg>
          <p class="clock" data-clock tabindex="-1" data-autofocus>${formatClock(remainingMs(session))}</p>
          <p class="clock-state">${paused ? "Duraklatıldı" : "Odaktasın"}</p>
        </div>

        <div class="focus-controls">
          <button type="button" class="button ghost" data-finish>Bitir</button>
          <button type="button" class="button primary big" data-toggle>${paused ? "Devam et" : "Duraklat"}</button>
        </div>
      </div>`,

    mount(root, app) {
      const clock = root.querySelector("[data-clock]");
      const ring = root.querySelector("[data-ring]");
      const total = session.minutes * 60_000;

      const paint = left => {
        clock.textContent = formatClock(left);
        ring.style.strokeDashoffset = String(RING * (1 - left / total));
      };
      // Only called asynchronously (interval / visibility), never during mount.
      const tick = () => {
        const live = currentSession();
        if (!live) return;
        const left = remainingMs(live);
        paint(left);
        if (left <= 0 && !isPaused(live)) {
          lastResult = finishSession(true);
          haptic("success");
          app.render();
        }
      };
      paint(remainingMs(session));
      const interval = setInterval(tick, 250);
      const onVisible = () => { if (document.visibilityState === "visible") tick(); };
      document.addEventListener("visibilitychange", onVisible);
      if (session.keepAwake && !paused) keepAwake(true);

      root.querySelector("[data-toggle]").addEventListener("click", () => {
        if (isPaused()) resumeSession(); else pauseSession();
        haptic();
        app.render();
      });
      root.querySelector("[data-finish]").addEventListener("click", () => {
        if (!confirm("Oturumu şimdi bitirmek istiyor musun?")) return;
        lastResult = finishSession(false);
        app.render();
      });
      root.querySelector("[data-silence-ok]")?.addEventListener("click", () => {
        acknowledgeSilence();
        app.render();
      });

      return () => {
        clearInterval(interval);
        document.removeEventListener("visibilitychange", onVisible);
        keepAwake(false);
      };
    },
  };
}

export function focusView() {
  const session = currentSession();
  // A session that ran out while the app was closed or on another screen.
  if (session && !isPaused(session) && remainingMs(session) <= 0) {
    lastResult = finishSession(true);
    haptic("success");
    return idleView();
  }
  return session ? runningView(session) : idleView();
}
