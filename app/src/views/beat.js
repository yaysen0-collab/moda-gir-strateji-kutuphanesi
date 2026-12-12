// Full-screen tapping exercise (the "tactile-beat" action, #/ritim/<slug>): a "tik tak" that starts
// steady and then turns irregular, one big pad to tap when it sounds, and a short result.
// Sound, timing and scoring: tactile-beat.js. Only transform / opacity are animated.
import { html } from "../html.js";
import { t } from "../i18n.js";
import { bySlug } from "../content.js";
import { formatClock } from "../timer.js";
import { haptic, keepAwake } from "../device.js";
import { back } from "../nav.js";
import { REGULAR, TOTAL, dropAudio, findLag, judgeLast, prepareAudio, score, startRun } from "../tactile-beat.js";
import { notFoundView } from "./not-found.js";

// Under the pad: what the last tap was, so a missing green ring is never a riddle.
const HINT = t("Yeşil yanarsa sesi yakaladın");
const FEEDBACK = {
  hit: t("Yakaladın"),
  early: t("Erken bastın · önce sesi bekle"),
  late: t("Geç kaldın · sesi duyar duymaz bas"),
};
const PHASE_STEADY = t("1. Aşama · Düzenli Ritim");
const PHASE_IRREGULAR = t("2. Aşama · Düzensiz Ritim — Sese Bağlı Kal");

export function beatView(slug) {
  const item = bySlug.get(slug);
  if (!item?.steps.try.actions.some(a => a.type === "tactile-beat")) return notFoundView();
  const strategyPath = `/strateji/${item.slug}/4`;

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="focus-screen beat-screen" data-state="starting">
        <h1 class="visually-hidden" tabindex="-1" data-autofocus>${item.title}</h1>
        <header class="focus-top beat-top">
          <div class="beat-status" data-status>
            <p class="clock beat-clock" role="timer" aria-label="${t("Kalan süre")}" data-clock>${formatClock(TOTAL * 1000)}</p>
            <p class="beat-phase" data-phase>${PHASE_STEADY}</p>
          </div>
          <a class="icon-button focus-close" href="#${strategyPath}" data-close aria-label="${t("Egzersizi kapat ve stratejiye dön")}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
          </a>
        </header>

        <div class="beat-stage" data-stage>
          <p class="beat-reminder">${t("Tahmin etme; ritim değişse bile sesi duyduğun an dokun.")}</p>
          <div class="beat-pad-wrap">
            <i class="beat-wave" aria-hidden="true" data-wave></i>
            <i class="beat-glow" aria-hidden="true" data-glow></i>
            <button type="button" class="beat-pad" data-pad>${t("Sesi Duyunca Dokun")}</button>
          </div>
          <p class="beat-feedback" data-feedback>${HINT}</p>
        </div>

        <section class="beat-panel" data-panel hidden></section>
      </div>`,

    mount(root) {
      const $ = name => root.querySelector(`[data-${name}]`);
      const screen = root.querySelector(".beat-screen");
      const [clock, phase, pad, wave, glow, panel, stage, status, feedback] = ["clock", "phase", "pad", "wave", "glow", "panel", "stage", "status", "feedback"].map($);
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let gone = false;
      let run = null;
      let taps = [];
      let lag = 0;
      let nextBeat = 0;
      let ticker = 0;

      const animate = (element, frames, duration) => {
        element.getAnimations().forEach(a => a.cancel());
        element.animate(calm ? frames.map(({ opacity }) => ({ opacity: opacity ?? 1 })) : frames, { duration, easing: "ease-out" });
      };

      const halt = () => {
        clearInterval(ticker);
        run?.stop();
        run = null;
        keepAwake(false);
      };
      const leave = () => back(strategyPath);

      const showPanel = (state, content) => {
        halt();
        screen.dataset.state = state;
        stage.hidden = true;
        status.hidden = true;
        panel.hidden = false;
        panel.innerHTML = String(content);
        panel.querySelector("h2").focus({ preventScroll: true });
        panel.querySelector("[data-again]").addEventListener("click", () => { haptic(); prepareAudio(); begin(); });
        panel.querySelector("[data-leave]").addEventListener("click", leave);
      };
      const buttons = label => html`
        <div class="focus-controls single">
          <button type="button" class="button primary big" data-again>${label}</button>
          <button type="button" class="button ghost" data-leave>${t("Stratejiye Dön")}</button>
        </div>`;

      const finish = () => {
        const r = score(run.beats, taps, lag);
        haptic("success");
        showPanel("done", html`
          <div class="beat-card">
            <h2 class="beat-score" tabindex="-1">${t("%{n} Eşleşme", { n: r.percent })}</h2>
            <dl class="beat-facts">
              <div><dt>${t("Yakalanan vuruş")}</dt><dd>${t("{x} / {y} ses yakalandı", { x: r.hits, y: r.total })}</dd></div>
              <div><dt>${t("Kaçan vuruş")}</dt><dd>${t("{n} vuruş kaçtı", { n: r.missed })}</dd></div>
              <div><dt>${t("Ortalama tepki süresi")}</dt><dd>${lag ? t("Kulaklık gecikmesi nedeniyle ölçülemedi") : r.reaction == null ? "—" : `${r.reaction} ms`}</dd></div>
              <div><dt>${t("Erken ya da boş dokunuş")}</dt><dd>${r.extra}</dd></div>
            </dl>
          </div>
          ${buttons(t("Tekrar Dene"))}`);
      };

      const interrupted = () => {
        if (!run) return;
        showPanel("stopped", html`
          <div class="beat-card">
            <h2 tabindex="-1">${t("Egzersiz durdu")}</h2>
            <p>${t("Ses kesildiği ya da uygulamadan çıktığın için ölçüm yarım kaldı. Baştan başlayabilirsin.")}</p>
          </div>
          ${buttons(t("Tekrar Dene"))}`);
      };

      const tick = () => {
        const now = run.now();
        if (now >= TOTAL) { finish(); return; }
        clock.textContent = formatClock((TOTAL - Math.max(0, now)) * 1000);
        const label = now < REGULAR ? PHASE_STEADY : PHASE_IRREGULAR;
        if (phase.textContent !== label) phase.textContent = label;
        // Sound wave, at the moment the beat is heard.
        if (now >= run.beats[nextBeat]) {
          while (now >= run.beats[nextBeat]) nextBeat++;
          animate(wave, [{ transform: "scale(1)", opacity: 0.75 }, { transform: "scale(1.28)", opacity: 0 }], 480);
        }
      };

      const begin = async () => {
        halt();
        taps = [];
        lag = 0;
        nextBeat = 0;
        panel.hidden = true;
        stage.hidden = status.hidden = false;
        clock.textContent = formatClock(TOTAL * 1000);
        phase.textContent = PHASE_STEADY;
        feedback.textContent = HINT;
        delete feedback.dataset.kind;
        screen.dataset.state = "starting";
        const started = await startRun();
        if (gone) { started?.stop(); return; }
        if (!started) { // opened without a tap (a link, a reload): sound needs one first
          showPanel("ready", html`
            <div class="beat-card">
              <h2 tabindex="-1">${t("Sesi aç ve başla")}</h2>
              <p>${t("Telefonunun sesini aç ya da kulaklığını tak. 45 saniye boyunca duyduğun her vuruşta dokun.")}</p>
            </div>
            ${buttons(t("Başla"))}`);
          return;
        }
        run = started;
        run.onInterrupt(interrupted);
        screen.dataset.state = "running";
        keepAwake(true);
        pad.focus({ preventScroll: true });
        ticker = setInterval(tick, 16);
      };

      const tap = event => {
        if (!run) return;
        const at = run.now(Math.max(0, performance.now() - event.timeStamp));
        if (at < -0.1) return; // the quiet lead-in
        taps.push(at);
        lag ||= findLag(taps);
        const result = judgeLast(run.beats, taps, lag);
        feedback.textContent = FEEDBACK[result];
        feedback.dataset.kind = result;
        if (result === "hit") {
          animate(pad, [{ transform: "scale(.95)" }, { transform: "scale(.95)", offset: 0.35 }, { transform: "scale(1)" }], 220);
          animate(glow, [{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], 380);
          haptic();
        } else {
          animate(pad, [{ transform: "scale(.985)" }, { transform: "scale(1)" }], 120);
        }
      };
      pad.addEventListener("pointerdown", event => { event.preventDefault(); tap(event); });
      pad.addEventListener("keydown", event => {
        if (event.key !== " " && event.key !== "Enter") return;
        event.preventDefault();
        if (!event.repeat) tap(event);
      });
      pad.addEventListener("contextmenu", event => event.preventDefault());

      $("close").addEventListener("click", event => { event.preventDefault(); leave(); });
      const onKey = event => { if (event.key === "Escape") leave(); };
      const onHide = () => { if (document.visibilityState === "hidden") interrupted(); };
      document.addEventListener("keydown", onKey);
      document.addEventListener("visibilitychange", onHide);
      begin();

      return () => {
        gone = true;
        halt();
        dropAudio();
        document.removeEventListener("keydown", onKey);
        document.removeEventListener("visibilitychange", onHide);
      };
    },
  };
}
