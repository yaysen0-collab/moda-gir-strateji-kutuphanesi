import { html } from "../html.js";
import { byId, reflectAction } from "../content.js";
import { getState } from "../store.js";
import {
  acknowledgeSilence, currentSession, finishSession, focusedToday, formatClock, isPaused,
  pauseSession, remainingMs, resumeSession, startSession,
} from "../timer.js";
import { haptic, keepAwake, platform } from "../device.js";
import { requestSilencePermission } from "../silence.js";

const PRESETS = [5, 10, 25, 50];
const RING = 2 * Math.PI * 46;
const MANUAL_HINT = {
  ios: "Sağ üst köşeden aşağı kaydırıp Kontrol Merkezi'ni aç ve Odak › Rahatsız Etme'yi seç.",
  android: "Ekranın üstünden aşağı kaydırıp hızlı ayarlardan Rahatsız Etme'yi aç.",
  web: "Telefonunda Rahatsız Etme ya da Odak modunu aç.",
};

// silenceState (set by silence.js) → what the card says and offers.
const SILENCE_CARDS = {
  "on": { title: "Rahatsız Etme açık", text: "Oturum bitince ya da duraklatınca kendiliğinden kapanır. Rahatsız Etme ayarlarındaki istisnalar (ör. alarmlar) geçerli kalır.", ok: "Tamam" },
  "already-on": { title: "Rahatsız Etme zaten açık", text: "Sen açtığın için oturum bitince de açık kalacak.", ok: "Tamam" },
  "needs-permission": { title: "Tek dokunuşla sessize al", text: "Moda Gir'in oturum boyunca Rahatsız Etme'yi açıp kapatmasına bir kez izin ver. Açılan ekranda Moda Gir'i işaretleyip geri dön.", action: "İzin ver", ok: "Şimdi değil" },
  "ios-setup": { title: "Bildirimleri sessize al", text: MANUAL_HINT.ios + " Bunu her oturumda otomatik yapmak için bir kez kestirme kurabilirsin.", link: "Nasıl kurulur?", ok: "Açtım" },
  "shortcut": { title: "Odak kestirmen çalıştı", text: "Rahatsız Etme oturum süresince açık kalır.", ok: "Tamam" },
  "shortcut-error": { title: "Kestirme çalışmadı", text: "“Moda Gir Odak” kestirmesi bulunamadı ya da tamamlanamadı. Rahatsız Etme'yi Kontrol Merkezi'nden açabilirsin.", link: "Kurulumu göster", ok: "Tamam" },
  "manual": { title: "Bildirimleri sessize al", text: MANUAL_HINT[platform] ?? MANUAL_HINT.web, ok: "Açtım" },
};

function silenceCard(session) {
  const card = !isPaused(session) && session.silence && !session.silenceSeen && SILENCE_CARDS[session.silenceState];
  if (!card) return "";
  return html`
    <aside class="silence-card" role="status">
      <strong>${card.title}</strong>
      <p>${card.text}</p>
      <div class="row-actions">
        ${card.action ? html`<button type="button" class="button small" data-silence-permission>${card.action}</button>` : ""}
        ${card.link ? html`<a class="button small" href="#/odak/sessiz">${card.link}</a>` : ""}
        <button type="button" class="button small ${card.action || card.link ? "ghost" : ""}" data-silence-ok>${card.ok}</button>
      </div>
    </aside>`;
}

const SETUP_LABEL = {
  android: "Oturum başlarken otomatik aç",
  ios: "Kestirme ve Odak Filtresi kurulumu",
  web: "Telefonda nasıl çalışır?",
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

        <a class="setting-row" href="#/odak/sessiz">
          <span><strong>Rahatsız Etme</strong><small>${SETUP_LABEL[platform] ?? SETUP_LABEL.web}</small></span>
          <span aria-hidden="true">›</span>
        </a>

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

        ${silenceCard(session)}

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
        app.render({ keepScroll: true });
      });
      // Once the user returns from system settings, silence.js retries and updates the card.
      root.querySelector("[data-silence-permission]")?.addEventListener("click", requestSilencePermission);
      const onSilence = () => app.render({ keepScroll: true });
      window.addEventListener("modagir:silence", onSilence);

      return () => {
        clearInterval(interval);
        document.removeEventListener("visibilitychange", onVisible);
        window.removeEventListener("modagir:silence", onSilence);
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
