import { html, raw } from "../html.js";
import { t } from "../i18n.js";
import { ask, closeAsk } from "../ask.js";
import { sessionOrigin } from "../content.js";
import {
  acknowledgeSilence, currentSession, elapsedMs, finishSession, formatClock, formatElapsed, isOpen, isPaused,
  pauseSession, remainingMs, resumeSession,
} from "../timer.js";
import { haptic, keepAwake } from "../device.js";
import { acknowledgeSilenceForGood, dndActive, dndOff, silenceAcknowledged } from "../silence.js";
import { deck, playTapeSound } from "../cassette.js";
import { segmentClock } from "../segments.js";
import { CARD_DIGITS } from "../card-art.js";
import { drawCard, shareCard } from "../share-card.js";
import {
  AWAY_MS, GRACE_MS, closeAwayCard, holdShield, openShield, releaseShield, showAwayCard, watchAway,
} from "../focus-shield.js";

// silenceState (set by silence.js) → one small line under the header, never a big box.
// Status ("shortcut") is shown quietly; a request is a single tap, and once the user has confirmed
// or dismissed it (settings.silenceAck, saved on the device) it is never shown again.
const MOON = '<svg class="silence-pill-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
const DISMISS = html`<button type="button" class="silence-pill-x" data-silence-dismiss aria-label="${t("Bir daha gösterme")}">×</button>`;

function silencePill(session) {
  if (isPaused(session) || !session.silence || session.silenceSeen) return "";
  const state = session.silenceState;
  const moon = raw(MOON);
  if (state === "shortcut") {
    return html`<p class="silence-pill is-on" role="status">${moon}<span>${t("Rahatsız Etme açık")}</span></p>`;
  }
  if (silenceAcknowledged()) return "";
  let action = "";
  if (state === "ios-setup") {
    action = html`<a class="silence-pill-main" href="#/odak/sessiz">${moon}<span>${t("Odak'ı otomatik aç: kestirmeyi kur ›")}</span></a>`;
  } else if (state === "shortcut-error") {
    action = html`<a class="silence-pill-main" href="#/odak/sessiz">${moon}<span>${t("Kestirme çalışmadı · kontrol et ›")}</span></a>`;
  } else if (state === "manual") {
    action = html`<button type="button" class="silence-pill-main" data-silence-ack>${moon}<span>${t("Telefonumu sessize aldım ✓")}</span></button>`;
  }
  if (!action) return "";
  return html`<div class="silence-pill" role="group" aria-label="${t("Bildirimleri sessize al")}">${action}${DISMISS}</div>`;
}

// The result of the session that just ended, shown once on the finish screen.
let lastResult = null;

/** The lock screen's digits shrink into their place on the card. Upright only; sideways the screen is still turning. */
function flyDigits(root, canvas, clock) {
  if (innerWidth > innerHeight || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const card = canvas.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.className = "done-fly";
  layer.innerHTML = segmentClock(clock);
  const width = card.width * CARD_DIGITS.width;
  Object.assign(layer.style, {
    left: `${card.left + card.width * CARD_DIGITS.left}px`, top: `${card.top + card.height * CARD_DIGITS.top}px`, width: `${width}px`,
  });
  root.querySelector(".focus-done").append(layer);
  const box = layer.getBoundingClientRect();
  const dx = innerWidth / 2 - (box.left + box.width / 2);
  const dy = innerHeight * 0.44 - (box.top + box.height / 2);
  canvas.animate([{ opacity: 0 }, { opacity: 0, offset: .45 }, { opacity: 1 }], { duration: 700, easing: "ease-out" });
  layer.animate(
    [{ transform: `translate(${dx}px, ${dy}px) scale(${(innerWidth - 40) / width})` }, { transform: "none" }],
    { duration: 600, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "both" },
  ).finished.then(() => setTimeout(() => layer.remove(), 120), () => layer.remove());
}

/** After a session: its share card, "Paylaş", then back to the strategy or home. No tab, no settings. */
function resultView(result) {
  const origin = sessionOrigin(result);
  const clock = formatElapsed(result.focusedSeconds * 1000);
  const line = result.open ? t("Beklemeden başladın. En zor kısmı buydu.")
    : result.completed ? t("Eşiği geçtin: masaya oturdun ve işe başladın.")
    : t("Masaya oturdun, bu da bir başlangıç. Bir dahaki sefere kaseti sonuna kadar dinle.");
  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="focus-screen focus-done">
        <h1 class="visually-hidden" tabindex="-1" data-autofocus>${t("{time} odaklandın", { time: clock })}</h1>
        <canvas class="done-card" data-card aria-hidden="true"></canvas>
        <p class="done-line">${line}</p>
        <div class="done-actions">
          <button type="button" class="button primary big" data-share disabled>${t("Paylaş")}</button>
          <div class="done-links">
            <a class="done-link" href="#/">${t("Ana sayfa")}</a>
            ${result.open && dndActive()
              ? html`<button type="button" class="done-link" data-dnd-off>${t("Rahatsız Etme'yi kapat")}</button>`
              : origin
              ? html`<a class="done-link" href="${origin.href}">${origin.kind === "article" ? t("İçeriğe dön") : t("Stratejiye dön")}</a>`
              : html`<a class="done-link" href="#/stratejiler">${t("Stratejiler")}</a>`}
          </div>
          <p class="done-error" role="status" data-share-status></p>
        </div>
      </div>`,
    mount(root, app) {
      const canvas = root.querySelector("[data-card]");
      const share = root.querySelector("[data-share]");
      if (result.open) flyDigits(root, canvas, clock);
      drawCard(canvas, { clock, startedAt: result.startedAt, endedAt: result.endedAt, title: origin?.title })
        .then(() => { share.disabled = false; });
      share.addEventListener("click", async () => {
        const status = root.querySelector("[data-share-status]");
        share.disabled = true;
        status.textContent = "";
        haptic();
        try {
          await shareCard(canvas);
        } catch {
          status.textContent = t("Paylaşım ekranı açılamadı. Yeniden dene.");
        }
        share.disabled = false;
      });
      root.querySelector("[data-dnd-off]")?.addEventListener("click", async () => {
        haptic();
        await dndOff();
        app.navigate("/");
      });
    },
  };
}

/** "Acil Durum": the lock screen is the whole screen; opening it ends the session. */
function emergencyView() {
  return {
    immersive: true,
    dark: true,
    html: html`<div class="acil-under"><h1 class="visually-hidden">${t("Acil odak")}</h1></div>`,
    mount(root, app) {
      holdShield();
      const live = () => (isOpen() && remainingMs() > 0 ? currentSession() : null);
      openShield({
        emergency: { seconds: () => elapsedMs() / 1000 },
        line: () => (live() ? formatElapsed(elapsedMs(live())) : null),
        onClose: () => {
          lastResult = finishSession(true);
          haptic("success");
          app.render();
        },
      });
      return () => releaseShield();
    },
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
            aria-label="${t("Oturumu arka planda sürdür ve geri dön")}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
          </a>
          <p class="label">${origin ? origin.title : t("Serbest ritüel")}</p>
          <p class="focus-length">${t("{n} dakikalık kaset", { n: session.minutes })}</p>
          <button type="button" class="icon-button focus-close" data-finish aria-label="${t("Kasedi çıkar ve oturumu bitir")}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
          </button>
        </header>

        ${silencePill(session)}

        <div class="focus-deck">${deck({ state: paused ? "loaded" : "playing", label: paused ? t("Kaset duraklatıldı") : t("Kaset çalıyor") })}</div>

        <div class="timer" role="timer" aria-label="${t("Kasetin kalan süresi")}">
          <p class="clock" data-clock tabindex="-1" data-autofocus>${formatClock(remainingMs(session))}</p>
          <div class="tape-progress" aria-hidden="true"><i data-bar></i></div>
          <p class="ritual-line">${paused
            ? t("Kaset duraklatıldı. Hazır olduğunda devam et; iş masada seni bekliyor.")
            : t("Kasedi taktın, bildirimleri susturdun. Şimdi telefonu masanın kenarına bırak ve sadece önündeki işe geç.")}</p>
        </div>

        <div class="focus-controls ${paused ? "single" : ""}">
          ${paused ? "" : html`
            <button type="button" class="button ghost big focus-lock" data-lock aria-label="${t("Kaset Kilit Modu: tam ekran odak kalkanı")}">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>${t("Kilit")}
            </button>`}
          <button type="button" class="button primary big" data-toggle>${paused ? t("Devam Et") : t("Duraklat")}</button>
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
      root.querySelector("[data-finish]").addEventListener("click", async () => {
        if (ejecting) return;
        const sure = await ask({ title: t("Kasedi şimdi çıkarmak istiyor musun?"), yes: t("Kasedi çıkar"), no: t("Odağa devam et") });
        if (!sure || ejecting || !currentSession()) return; // the session may have ended meanwhile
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
      const onSilence = () => app.render({ keepScroll: true });
      window.addEventListener("modagir:silence", onSilence);

      // Kaset Kilit Modu: the full-screen shield, showing only the time left.
      holdShield();
      const running = () => {
        const live = currentSession();
        return live && !isPaused(live) && remainingMs(live) > 0 ? live : null;
      };
      const openLock = () => openShield({
        title: origin ? origin.title : t("Serbest ritüel"),
        line: () => (running() ? t("{time} kaldı", { time: formatClock(remainingMs(running())) }) : null),
      });
      root.querySelector("[data-lock]")?.addEventListener("click", openLock);

      // Left the app mid-session: on return, a calm card instead of a lock (see focus-shield.js).
      const stopAway = watchAway({
        isActive: () => {
          const live = running();
          return Boolean(live) && Date.now() - (live.activeSince ?? live.startedAt) > GRACE_MS;
        },
        onReturn: away => {
          if (away < AWAY_MS || !running()) return;
          showAwayCard({
            title: t("Kaset seni bekliyor"),
            text: t("Zihnini bölen uygulamayı kapatıp kaldığın yerden devam et. Sayaç durmadı; telefonu bırakmak hâlâ en doğru hamle."),
            ok: t("Kaldığım yerden devam et"),
            lock: openLock,
          });
        },
      });

      return () => {
        closeAsk();
        stopAway();
        releaseShield();
        setTimeout(() => { if (!running()) closeAwayCard(); }, 0);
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
  if (isOpen()) return emergencyView();
  if (currentSession()) return runningView(currentSession());
  const result = lastResult;
  lastResult = null;
  if (result) return resultView(result);
  // Nothing to show: focus is only reached from a strategy's "04 Dene".
  return { html: html``, mount: (root, app) => { app.navigate("/", { replace: true }); } };
}
