// Full-screen tapping exercise (the "tactile-beat" action of an article, #/ritim/<slug>): a "tik tak"
// that starts steady and then turns irregular, one big pad to tap when it sounds, and a result.
// Look: a watch dial that fills up around the pad, and a tape underneath with a mark for every sound.
// Nothing on the screen moves when a sound plays, and nothing ticks by the second: the eye would take
// it as the cue to tap. Movement is always an answer to a tap; a mark appears once its sound has been
// answered or the time to answer is over.
// Sound, timing and scoring: tactile-beat.js. Only transform / opacity are animated.
import { html, raw } from "../html.js";
import { lang, t } from "../i18n.js";
import { articleBySlug } from "../content.js";
import { formatClock } from "../timer.js";
import { haptic, keepAwake } from "../device.js";
import { back } from "../nav.js";
import { LATE, REGULAR, TOTAL, dropAudio, findLag, judgeLast, prepareAudio, score, startRun } from "../tactile-beat.js";
import { drawBeatCard } from "../beat-card.js";
import { shareCard } from "../share-card.js";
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

/** The dial: `count` marks around a circle, the first at twelve o'clock; every fifth is longer. */
const dial = (count, lit = 0) => raw(`<svg class="beat-dial" viewBox="0 0 320 320" aria-hidden="true" focusable="false">${
  Array.from({ length: count }, (_, i) =>
    `<line${i < lit ? ' class="on"' : ""} x1="160" y1="6" x2="160" y2="${i % 5 ? 16 : 23}" transform="rotate(${(i * 360 / count).toFixed(2)} 160 160)"/>`).join("")}</svg>`);

/** The tape: 45 seconds from left to right, with the change of rhythm marked. */
const tape = marks => html`
  <div class="beat-tape" aria-hidden="true">
    <div class="beat-tape-line" data-tape>${marks}</div>
    <p class="beat-tape-names"><span>${t("Düzenli")}</span><span>${t("Düzensiz")}</span></p>
  </div>`;
const mark = (beat, kind) => `<i class="beat-mark${kind ? ` is-${kind}` : ""}" style="left:${(beat / TOTAL * 100).toFixed(2)}%"></i>`;

export function beatView(slug) {
  const item = articleBySlug.get(slug);
  if (!item?.try?.actions.some(a => a.type === "tactile-beat")) return notFoundView();
  const articlePath = `/icerik/${item.slug}`;

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="focus-screen beat-screen" data-state="starting">
        <h1 class="visually-hidden" tabindex="-1" data-autofocus>${item.try.actions[0].label}</h1>
        <header class="focus-top beat-top">
          <p class="beat-clock" role="timer" aria-label="${t("Kalan süre")}" data-clock>${formatClock(TOTAL * 1000)}</p>
          <a class="icon-button focus-close" href="#${articlePath}" data-close aria-label="${t("Egzersizi kapat ve stratejiye dön")}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
          </a>
        </header>

        <div class="beat-stage" data-stage>
          <div class="beat-intro">
            <p class="beat-phase" data-phase>${PHASE_STEADY}</p>
            <p class="beat-reminder">${t("Tahmin etme; ritim değişse bile sesi duyduğun an dokun.")}</p>
          </div>
          <div class="beat-face">
            ${dial(TOTAL)}
            <div class="beat-pad-wrap">
              <i class="beat-wave" aria-hidden="true" data-wave></i>
              <i class="beat-wave" aria-hidden="true" data-wave></i>
              <button type="button" class="beat-pad" data-pad>
                <span class="beat-bars" aria-hidden="true" data-bars><i></i><i></i><i></i><i></i><i></i></span>
                <span>${t("Sesi Duyunca Dokun")}</span>
              </button>
              <i class="beat-glow" aria-hidden="true" data-glow></i>
            </div>
          </div>
          <p class="beat-feedback" data-feedback>${HINT}</p>
          ${tape("")}
        </div>

        <section class="beat-panel" data-panel hidden></section>
      </div>`,

    mount(root) {
      const $ = name => root.querySelector(`[data-${name}]`);
      const screen = root.querySelector(".beat-screen");
      const [clock, phase, pad, glow, panel, stage, feedback, line] = ["clock", "phase", "pad", "glow", "panel", "stage", "feedback", "tape"].map($);
      const waves = root.querySelectorAll("[data-wave]");
      const bars = $("bars").children;
      const seconds = root.querySelectorAll(".beat-dial line");
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let gone = false;
      let run = null;
      let taps = [];
      let lag = 0;
      let nextBeat = 0;  // the next sound to be heard
      let nextMark = 0;  // the next sound whose window is still open
      let lit = 0;
      let ticker = 0;

      const animate = (element, frames, options) => {
        element.getAnimations().forEach(a => a.cancel());
        if (calm && frames.every(f => f.opacity == null)) return;
        element.animate(calm ? frames.map(({ opacity }) => ({ opacity })) : frames, { easing: "ease-out", ...options });
      };

      const halt = () => {
        clearInterval(ticker);
        run?.stop();
        run = null;
        keepAwake(false);
      };
      const leave = () => back(articlePath);

      const showPanel = (state, content) => {
        halt();
        screen.dataset.state = state;
        stage.hidden = true;
        clock.hidden = true;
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
        const { beats } = run;
        const r = score(beats, taps, lag);
        const caught = new Set(r.matched.values());
        haptic("success");
        showPanel("done", html`
          <div class="beat-face beat-result">
            ${dial(TOTAL, Math.round(r.percent / 100 * TOTAL))}
            <h2 class="beat-score" tabindex="-1" aria-label="${t("%{n} Eşleşme", { n: r.percent })}"><b>${t("%{n}", { n: r.percent })}</b><span>${t("Eşleşme")}</span></h2>
          </div>
          ${tape(raw(beats.map(beat => mark(beat, caught.has(beat) ? "hit" : "miss")).join("")))}
          <dl class="beat-facts">
            <div><dd>${r.hits} / ${r.total}</dd><dt>${t("ses yakalandı")}</dt></div>
            <div><dd>${r.missed}</dd><dt>${t("vuruş kaçtı")}</dt></div>
            <div><dd>${lag || r.reaction == null ? "—" : `${r.reaction} ms`}</dd><dt>${lag ? t("Kulaklık gecikmesi nedeniyle ölçülemedi") : t("ortalama tepki süresi")}</dt></div>
            <div><dd>${r.extra}</dd><dt>${t("erken ya da boş dokunuş")}</dt></div>
          </dl>
          <div class="focus-controls beat-again">
            <button type="button" class="button ghost" data-share disabled>${t("Paylaş")}</button>
            <button type="button" class="button primary" data-again>${t("Tekrar Dene")}</button>
            <button type="button" class="button ghost" data-leave>${t("Stratejiye Dön")}</button>
          </div>
          <p class="done-error" role="status" data-share-status></p>`);
        offerCard({ ...r, reaction: lag ? null : r.reaction, beats, caught, at: Date.now() });
      };

      /** "Paylaş": the result as a picture, drawn beforehand so the tap itself opens the share sheet. */
      const offerCard = result => {
        const share = panel.querySelector("[data-share]");
        const status = panel.querySelector("[data-share-status]");
        const canvas = document.createElement("canvas");
        drawBeatCard(canvas, result).then(() => { share.disabled = false; });
        share.addEventListener("click", async () => {
          share.disabled = true;
          status.textContent = "";
          haptic();
          try {
            await shareCard(canvas, lang === "tr" ? "moda-gir-ritim.png" : "taped-in-rhythm.png");
          } catch {
            status.textContent = t("Paylaşım ekranı açılamadı. Yeniden dene.");
          }
          share.disabled = false;
        });
      };

      const message = (title, text, label) => html`
        <div class="beat-message">
          <span class="beat-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
          <h2 tabindex="-1">${title}</h2>
          <p>${text}</p>
        </div>
        ${buttons(label)}`;

      const interrupted = () => {
        if (!run) return;
        showPanel("stopped", message(t("Egzersiz durdu"),
          t("Ses kesildiği ya da uygulamadan çıktığın için ölçüm yarım kaldı. Baştan başlayabilirsin."), t("Tekrar Dene")));
      };

      /** Marks on the tape follow the score: lime once caught, short once the time to answer is over, unseen until then. */
      const paintMarks = now => {
        const caught = new Set(score(run.beats, taps, lag).matched.values());
        for (; nextMark < nextBeat && now > run.beats[nextMark] + LATE + lag; nextMark++);
        [...line.children].forEach((element, i) => {
          element.className = `beat-mark${caught.has(run.beats[i]) ? " is-hit" : i < nextMark ? " is-miss" : ""}`;
        });
      };

      const tick = () => {
        const now = run.now();
        if (now >= TOTAL) { finish(); return; }
        clock.textContent = formatClock((TOTAL - Math.max(0, now)) * 1000);
        const label = now < REGULAR ? PHASE_STEADY : PHASE_IRREGULAR;
        if (phase.textContent !== label) phase.textContent = label;
        while (lit < now) seconds[lit++]?.classList.add("on");
        if (now >= run.beats[nextBeat]) {
          for (; now >= run.beats[nextBeat]; nextBeat++) line.insertAdjacentHTML("beforeend", mark(run.beats[nextBeat]));
          paintMarks(now);
        } else if (nextMark < nextBeat && now > run.beats[nextMark] + LATE + lag) {
          paintMarks(now);
        }
      };

      const begin = async () => {
        halt();
        taps = [];
        lag = nextBeat = nextMark = lit = 0;
        panel.hidden = true;
        stage.hidden = clock.hidden = false;
        seconds.forEach(second => second.classList.remove("on"));
        line.replaceChildren();
        clock.textContent = formatClock(TOTAL * 1000);
        phase.textContent = PHASE_STEADY;
        feedback.textContent = HINT;
        delete feedback.dataset.kind;
        screen.dataset.state = "starting";
        const started = await startRun();
        if (gone) { started?.stop(); return; }
        if (!started) { // opened without a tap (a link, a reload): sound needs one first
          showPanel("ready", message(t("Sesi aç ve başla"),
            t("Telefonunun sesini aç ya da kulaklığını tak. 45 saniye boyunca duyduğun her vuruşta dokun."), t("Başla")));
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
          animate(pad, [{ transform: "scale(.95)" }, { transform: "scale(.95)", offset: 0.35 }, { transform: "scale(1)" }], { duration: 220 });
          animate(glow, [{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: 420 });
          waves.forEach((wave, i) => animate(wave, [{ transform: "scale(1)", opacity: 0.7 - i * 0.3 }, { transform: `scale(${1.16 + i * 0.16})`, opacity: 0 }], { duration: 460 + i * 160 }));
          [...bars].forEach((bar, i) => animate(bar, [{ transform: "scaleY(1)" }, { transform: `scaleY(${[2, 3.2, 4.2, 2.8, 1.8][i]})`, offset: 0.2 }, { transform: "scaleY(1)" }], { duration: 340 }));
          haptic();
        } else {
          animate(pad, [{ transform: "scale(.985)" }, { transform: "scale(1)" }], { duration: 120 });
        }
        paintMarks(run.now());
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
