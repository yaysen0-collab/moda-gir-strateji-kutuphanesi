import { html } from "../html.js";
import { byId } from "../content.js";
import {
  acknowledgeSilence, currentSession, finishSession, formatClock, isPaused,
  pauseSession, remainingMs, resumeSession,
} from "../timer.js";
import { haptic, keepAwake, platform } from "../device.js";
import { requestSilencePermission } from "../silence.js";
import { deck } from "../cassette.js";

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

// The result of the session that just ended, shown once on the finish screen.
let lastResult = null;

/** After a session: a short result, then back to the strategy or home. No tab, no settings. */
function resultView(result) {
  const strategy = result?.strategyId ? byId.get(result.strategyId) : null;
  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="focus-screen focus-done">
        <div class="focus-deck">${deck({ state: "loaded", label: "Kaset durdu" })}</div>
        <section class="timer">
          <p class="label">${result.completed ? "Kaset sona erdi" : "Kasedi erken çıkardın"}</p>
          <h1 class="clock" tabindex="-1" data-autofocus>${result.focusedMinutes ? `${result.focusedMinutes} dk` : "<1 dk"}</h1>
          <p class="clock-state">${result.completed && strategy ? `Eşiği geçtin: ${strategy.title} için ilk adımı attın.` : result.completed ? "Eşiği geçtin: masaya oturdun ve işe başladın." : "Masaya oturdun, bu da bir başlangıç. Bir dahaki sefere kaseti sonuna kadar dinle."}</p>
        </section>
        <div class="focus-controls">
          <a class="button ghost" href="#/">Ana sayfa</a>
          ${strategy
            ? html`<a class="button primary big" href="#/strateji/${strategy.slug}/4">Stratejiye dön</a>`
            : html`<a class="button primary big" href="#/stratejiler">Stratejiler</a>`}
        </div>
      </div>`,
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
          <p class="label">${strategy ? strategy.title : "Serbest ritüel"}</p>
          <p class="focus-length">${session.minutes} dakikalık kaset</p>
        </header>

        ${silenceCard(session)}

        <div class="focus-deck">${deck({ state: paused ? "loaded" : "playing", label: paused ? "Kaset duraklatıldı" : "Kaset çalıyor" })}</div>

        <div class="timer" role="timer" aria-label="Kasetin kalan süresi">
          <p class="clock" data-clock tabindex="-1" data-autofocus>${formatClock(remainingMs(session))}</p>
          <div class="tape-progress" aria-hidden="true"><i data-bar></i></div>
          <p class="ritual-line">${paused
            ? "Kaset duraklatıldı. Hazır olduğunda devam et; iş masada seni bekliyor."
            : "Kasedi taktın, bildirimleri susturdun. Şimdi telefonu masanın kenarına bırak ve sadece önündeki işe geç."}</p>
        </div>

        <div class="focus-controls">
          <button type="button" class="button ghost" data-finish>Kasedi çıkar</button>
          <button type="button" class="button primary big" data-toggle>${paused ? "Devam et" : "Duraklat"}</button>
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
      root.querySelector("[data-finish]").addEventListener("click", () => {
        if (!confirm("Kasedi şimdi çıkarmak istiyor musun?")) return;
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
  }
  if (currentSession()) return runningView(currentSession());
  const result = lastResult;
  lastResult = null;
  if (result) return resultView(result);
  // Nothing to show: focus is only reached from a strategy's "04 Dene".
  return { html: html``, mount: (root, app) => { app.navigate("/", { replace: true }); } };
}
