import { html, raw } from "../html.js";
import { sessionOrigin } from "../content.js";
import {
  acknowledgeSilence, currentSession, finishSession, formatClock, isPaused,
  pauseSession, remainingMs, resumeSession,
} from "../timer.js";
import { haptic, keepAwake, platform } from "../device.js";
import { acknowledgeSilenceForGood, openDndSettings, requestSilencePermission, silenceAcknowledged } from "../silence.js";
import { deck, playTapeSound } from "../cassette.js";

// silenceState (set by silence.js) → one small line under the header, never a big box.
// Status ("on") is shown quietly; a request is a single tap, and once the user has confirmed
// or dismissed it (settings.silenceAck, saved on the device) it is never shown again.
const MOON = '<svg class="silence-pill-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
const DISMISS = html`<button type="button" class="silence-pill-x" data-silence-dismiss aria-label="Bir daha gösterme">×</button>`;

function silencePill(session) {
  if (isPaused(session) || !session.silence || session.silenceSeen) return "";
  const state = session.silenceState;
  const moon = raw(MOON);
  if (state === "on" || state === "already-on" || state === "shortcut") {
    return html`<p class="silence-pill is-on" role="status">${moon}<span>Rahatsız Etme açık</span></p>`;
  }
  if (silenceAcknowledged()) return "";
  let action = "";
  if (state === "needs-permission") {
    action = html`<button type="button" class="silence-pill-main" data-silence-permission>${moon}<span>Rahatsız Etme'ye bir kez izin ver ›</span></button>`;
  } else if (state === "ios-setup") {
    action = html`<a class="silence-pill-main" href="#/odak/sessiz">${moon}<span>Odak'ı otomatik aç: kestirmeyi kur ›</span></a>`;
  } else if (state === "shortcut-error") {
    action = html`<a class="silence-pill-main" href="#/odak/sessiz">${moon}<span>Kestirme çalışmadı · kontrol et ›</span></a>`;
  } else if (state === "manual" && platform === "android") {
    action = html`<button type="button" class="silence-pill-main" data-silence-settings>${moon}<span>Rahatsız Etme ayarlarını aç ›</span></button>`;
  } else if (state === "manual") {
    action = html`<button type="button" class="silence-pill-main" data-silence-ack>${moon}<span>Telefonumu sessize aldım ✓</span></button>`;
  }
  if (!action) return "";
  return html`<div class="silence-pill" role="group" aria-label="Bildirimleri sessize al">${action}${DISMISS}</div>`;
}

// The result of the session that just ended, shown once on the finish screen.
let lastResult = null;

/** After a session: a short result, then back to the strategy or home. No tab, no settings. */
function resultView(result) {
  const origin = sessionOrigin(result);
  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="focus-screen focus-done">
        <div class="focus-deck">${deck({ state: "loaded", label: "Kaset durdu" })}</div>
        <section class="timer">
          <p class="label">${result.completed ? "Kaset sona erdi" : "Kasedi erken çıkardın"}</p>
          <h1 class="clock" tabindex="-1" data-autofocus>${result.focusedMinutes ? `${result.focusedMinutes} dk` : "<1 dk"}</h1>
          <p class="clock-state">${result.completed && origin ? `Eşiği geçtin: ${origin.title} için ilk adımı attın.` : result.completed ? "Eşiği geçtin: masaya oturdun ve işe başladın." : "Masaya oturdun, bu da bir başlangıç. Bir dahaki sefere kaseti sonuna kadar dinle."}</p>
        </section>
        <div class="focus-controls">
          <a class="button ghost" href="#/">Ana sayfa</a>
          ${origin
            ? html`<a class="button primary big" href="${origin.href}">${origin.kind === "article" ? "İçeriğe dön" : "Stratejiye dön"}</a>`
            : html`<a class="button primary big" href="#/stratejiler">Stratejiler</a>`}
        </div>
      </div>`,
  };
}

function runningView(session) {
  const origin = sessionOrigin(session);
  const paused = isPaused(session);

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="focus-screen ${paused ? "is-paused" : ""}">
        <header class="focus-top">
          <a class="icon-button" href="${origin ? origin.href : "#/"}"
            aria-label="Oturumu arka planda sürdür ve geri dön">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
          </a>
          <p class="label">${origin ? origin.title : "Serbest ritüel"}</p>
          <p class="focus-length">${session.minutes} dakikalık kaset</p>
          <button type="button" class="icon-button focus-close" data-finish aria-label="Kasedi çıkar ve oturumu bitir">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
          </button>
        </header>

        ${silencePill(session)}

        <div class="focus-deck">${deck({ state: paused ? "loaded" : "playing", label: paused ? "Kaset duraklatıldı" : "Kaset çalıyor" })}</div>

        <div class="timer" role="timer" aria-label="Kasetin kalan süresi">
          <p class="clock" data-clock tabindex="-1" data-autofocus>${formatClock(remainingMs(session))}</p>
          <div class="tape-progress" aria-hidden="true"><i data-bar></i></div>
          <p class="ritual-line">${paused
            ? "Kaset duraklatıldı. Hazır olduğunda devam et; iş masada seni bekliyor."
            : "Kasedi taktın, bildirimleri susturdun. Şimdi telefonu masanın kenarına bırak ve sadece önündeki işe geç."}</p>
        </div>

        <div class="focus-controls single">
          <button type="button" class="button primary big" data-toggle>${paused ? "Devam Et" : "Duraklat"}</button>
        </div>
      </div>`,

    mount(root, app) {
      const clock = root.querySelector("[data-clock]");
      const bar = root.querySelector("[data-bar]");
      const total = session.minutes * 60_000;

      const paint = left => {
        clock.textContent = formatClock(left);
        bar.style.transform = `scaleX(${1 - left / total})`;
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
      // × → confirm → the tape ejects on screen, then straight back to where the session began
      // (the strategy's Dene, or the article); no summary screen in between.
      let ejecting = false;
      root.querySelector("[data-finish]").addEventListener("click", () => {
        if (ejecting || !confirm("Kasedi şimdi çıkarmak istiyor musun?")) return;
        ejecting = true;
        finishSession(false);
        clearInterval(interval);
        root.querySelector(".deck")?.setAttribute("data-state", "open");
        playTapeSound("eject");
        haptic();
        const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
        setTimeout(() => app.navigate(origin ? origin.href.slice(1) : "/", { replace: true }), reduce ? 0 : 700);
      });
      // Silence pill: "sessize aldım" / × are remembered on the device, so the hint never returns.
      const forgetHint = () => {
        acknowledgeSilenceForGood();
        acknowledgeSilence();
        haptic();
        app.render({ keepScroll: true });
      };
      root.querySelector("[data-silence-ack]")?.addEventListener("click", forgetHint);
      root.querySelector("[data-silence-dismiss]")?.addEventListener("click", forgetHint);
      root.querySelector("[data-silence-settings]")?.addEventListener("click", () => openDndSettings());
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
  }
  if (currentSession()) return runningView(currentSession());
  const result = lastResult;
  lastResult = null;
  if (result) return resultView(result);
  // Nothing to show: focus is only reached from a strategy's "04 Dene".
  return { html: html``, mount: (root, app) => { app.navigate("/", { replace: true }); } };
}
