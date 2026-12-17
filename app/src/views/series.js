// The "Sınırlarımı zorluyorum" screens (series.js holds the plan, the notes and the state):
//   #/seri         intro, or today's place in the series
//   #/seri/sec     who draws the line: the founder's plan (easy / hard) or my own limit
//   #/seri/not/N   the founder's note that opens week N (days 1, 8, 15)
//   #/seri/gun     today's push, its strategy and the start button (or a rest day);
//                  on the own plan: today's goal, its focus time and the reminder hour
//   #/seri/sonra   after the session: how did the limit feel, and today's question
//   #/seri/bitti   the finish: the numbers, the founder's closing note and "write to me"
import { html } from "../html.js";
import { detailBar } from "../navbar.js";
import { bySlug } from "../content.js";
import { currentSession, startSession } from "../timer.js";
import { ask, closeAsk, endRunningSession } from "../ask.js";
import { haptic } from "../device.js";
import { SUPPORT_EMAIL } from "../app-info.js";
import {
  CLOSING_NOTE, DAYS, DEFAULT_REMIND, GOAL_MAX, KICKER, NOTES, OWN_MINUTES, PLAN, PLANS, REST_DAYS, SIGNATURE, TITLE,
  L, askOf, doneForToday, easierMinutes, markNoteSeen, noteDue, planName, planRange, plannedMinutes,
  progressBar, pushOf, recordDay, resetSeries, series, setGoal, startSeries, summary, tape, todayMinutes,
} from "../series.js";

const MIN = L({ tr: "dk", en: "min", es: "min" });
const MIN_UP = L({ tr: "DK", en: "MIN", es: "MIN" });
const go = path => ({ html: "", mount: (root, app) => { app.navigate(path, { replace: true }); } });
const upper = text => text.toLocaleUpperCase(L({ tr: "tr-TR", en: "en-US", es: "es" }));
const lime = (first, second) => html`${first} <br><span class="series-lime">${second}</span>`;
const screen = (body, { fallback = "/" } = {}) => html`
  <div class="series-shell">
    ${detailBar({ fallback, dark: true, overlay: true })}
    <div class="series has-bar" data-scroll>${body}</div>
  </div>`;

/** A paper note card. */
const paper = ({ label, text, sign = "", extra = "" }) => html`
  <div class="series-paper">
    <p class="series-paper-label">${label}</p>
    <p class="series-paper-text">${text}</p>
    ${sign ? html`<p class="series-sign">${sign}</p>` : ""}
    ${extra}
  </div>`;

// ---------------------------------------------------------------- #/seri

export function seriesView() {
  const st = series();
  const days = L({ tr: "21 gün · kurucunun notundan", en: "21 days · from the founder's notes", es: "21 días · con notas personales" });
  let status = "";
  let action;
  if (!st) {
    status = html`<p class="series-lead">${L({
      tr: "21 gün boyunca her gün biraz daha uzun bir odak oturumu, küçük bir zorlama ve bir strateji. Kaçırdığın gün seriyi bozmaz.",
      en: "For 21 days: a slightly longer focus session each day, one small push and one strategy. A missed day won't break the series.",
      es: "Durante 21 días: cada día una sesión de foco un poco más larga, un pequeño reto y una estrategia. Un día perdido no rompe la serie.",
    })}</p>`;
    action = html`<a class="button big series-go" href="#/seri/sec">${L({ tr: "Kaseti tak", en: "Insert the tape", es: "Pon la cinta" })}</a>`;
  } else {
    const rest = REST_DAYS.has(st.day);
    const today = st.doneAt ? L({ tr: "Seri tamamlandı", en: "Series complete", es: "Serie completada" })
      : rest ? L({ tr: "Bugün dinlenme · {plan}", en: "Rest day · {plan}", es: "Día de descanso · {plan}" }).replace("{plan}", planName(st))
      : st.plan === "own" ? (st.goal || L({ tr: "Bugünkü hedefini yaz", en: "Write today's goal", es: "Escribe tu meta de hoy" }))
      : L({ tr: "Bugün {n} dakika · {plan}", en: "Today {n} min · {plan}", es: "Hoy {n} min · {plan}" }).replace("{n}", todayMinutes(st)).replace("{plan}", planName(st));
    status = html`
      <div class="series-progress">
        <div class="series-progress-row">
          <span class="series-hand">${L({ tr: "Gün", en: "Day", es: "Día" })} ${st.doneAt ? DAYS : st.day} / ${DAYS}</span>
          <span>${today}</span>
        </div>
        ${progressBar(st)}
      </div>`;
    action = st.doneAt
      ? html`<a class="button big series-go" href="#/seri/bitti">${L({ tr: "Seri sonunu gör", en: "See the finish", es: "Ver el final" })}</a>`
      : html`<a class="button big series-go" href="#/seri/gun">${L({ tr: "Kaseti tak", en: "Insert the tape", es: "Pon la cinta" })}</a>`;
  }

  return {
    immersive: true,
    dark: true,
    html: screen(html`
      <span class="series-pill">${KICKER}</span>
      <h1 class="series-title series-title--xl" tabindex="-1" data-autofocus>${L({
        tr: lime("Sınırını her gün", "biraz öteye taşı."),
        en: lime("Push your limit", "a bit further every day."),
        es: lime("Empuja tu límite", "un poco más cada día."),
      })}</h1>
      <div class="series-tape-wrap tilt-left">${tape({ top: upper(TITLE), bottom: days })}</div>
      ${status}
      <div class="series-actions">
        ${action}
        ${st ? html`<button type="button" class="series-link" data-reset>${L({ tr: "Seriyi baştan başlat", en: "Start the series over", es: "Empezar la serie de nuevo" })}</button>` : ""}
      </div>`),
    mount(root, app) {
      root.querySelector("[data-reset]")?.addEventListener("click", async () => {
        const sure = await ask({
          title: L({ tr: "Seriyi baştan başlatmak istiyor musun? Bu serideki ilerlemen silinir.", en: "Start the series over? Your progress in this series will be deleted.", es: "¿Empezar la serie de nuevo? Se borrará tu progreso en esta serie." }),
          yes: L({ tr: "Baştan başlat", en: "Start over", es: "Empezar de nuevo" }),
          no: L({ tr: "Vazgeç", en: "Cancel", es: "Cancelar" }),
        });
        if (!sure) return;
        resetSeries();
        haptic();
        app.navigate("/seri/sec", { replace: true });
      });
      return () => closeAsk();
    },
  };
}

// ---------------------------------------------------------------- #/seri/sec

/** The own goal's reminder hour. */
const remindRow = value => html`
  <label class="series-remind">
    <span class="series-remind-text">
      <strong>${L({ tr: "Hatırlatma saati", en: "Reminder time", es: "Hora del recordatorio" })}</strong>
      <small>${L({ tr: "Bu saate kadar günü kapatmazsan hedefini hatırlatırız.", en: "If the day isn't closed by then, we'll remind you of your goal.", es: "Si a esa hora no has cerrado el día, te recordamos tu meta." })}</small>
    </span>
    <input type="time" value="${value}" data-remind required>
  </label>`;

const choice = { plan: "hard", remindAt: DEFAULT_REMIND };

export function chooseView() {
  const own = choice.plan === "own";
  const preview = { plan: choice.plan };
  const [from, to] = own ? [0, 0] : planRange(preview);
  const option = (id, title, text) => html`
    <button type="button" class="series-option" data-plan="${id}" aria-pressed="${String(id === "own" ? own : !own)}">
      <span class="series-dot" aria-hidden="true"></span>
      <span class="series-option-text"><strong>${title}</strong><small>${text}</small></span>
    </button>`;
  const level = id => html`
    <button type="button" class="series-pick" data-plan="${id}" aria-pressed="${String(choice.plan === id)}">
      <strong>${id === "hard" ? L({ tr: "Zor", en: "Hard", es: "Difícil" }) : L({ tr: "Kolay", en: "Easy", es: "Fácil" })}</strong>
      <small>${PLANS[id][0]} → ${PLANS[id][DAYS - 1]} ${MIN}</small>
    </button>`;

  return {
    immersive: true,
    dark: true,
    html: screen(html`
      <h1 class="series-title" tabindex="-1" data-autofocus>${L({
        tr: lime("Sınırı kim", "çizsin?"), en: lime("Who draws", "the line?"), es: lime("¿Quién marca", "el límite?"),
      })}</h1>
      <div class="series-choices">
        <div class="series-card${own ? "" : " is-on"}">
          ${option("founder", L({ tr: "Kurucunun planı", en: "Founder's plan", es: "Plan guiado" }),
            L({ tr: "Dört kurucu notu ve hazır süreler", en: "Four founder notes and set times", es: "Cuatro notas personales y tiempos fijos" }))}
          ${own ? "" : html`<div class="series-picks">${level("easy")}${level("hard")}</div>`}
        </div>
        <div class="series-card${own ? " is-on" : ""}">
          ${option("own", L({ tr: "Kendi sınırım", en: "My own limit", es: "Mi propio límite" }),
            L({ tr: "Hedefini ve süreni her gün sen yaz", en: "You write your goal and time each day", es: "Tú escribes tu meta y tu tiempo cada día" }))}
          ${own ? html`
            <div class="series-own">
              <p class="series-own-text">${L({
                tr: "Her gün ne yapacağını yaz (“15 sayfa kitap okuyacağım”) ve odak süreni seç. Biz sadece takip ederiz.",
                en: "Each day, write what you'll do (“I'll read 15 pages”) and pick your focus time. We just keep track.",
                es: "Cada día escribe qué harás («Leeré 15 páginas») y elige tu tiempo de foco. Nosotros solo llevamos la cuenta.",
              })}</p>
              ${remindRow(choice.remindAt)}
            </div>` : ""}
        </div>
      </div>
      <div class="series-tape-wrap tilt-left small">${tape({ top: own ? L({ tr: "KENDİ HEDEFİN", en: "YOUR OWN GOAL", es: "TU PROPIA META" }) : `${from} → ${to} ${MIN_UP}`, bottom: `${planName(preview)} · ${L({ tr: "21 gün", en: "21 days", es: "21 días" })}` })}</div>
      <div class="series-actions">
        <button type="button" class="button big series-go" data-begin>${L({ tr: "Bu kasetle başla", en: "Start with this tape", es: "Empieza con esta cinta" })}</button>
      </div>`, { fallback: "/seri" }),
    mount(root, app) {
      const redraw = () => { haptic(); app.render({ keepScroll: true }); };
      root.querySelectorAll("[data-plan]").forEach(b => b.addEventListener("click", () => {
        const id = b.dataset.plan;
        choice.plan = id === "founder" ? (choice.plan === "own" ? "hard" : choice.plan) : id;
        redraw();
      }));
      root.querySelector("[data-remind]")?.addEventListener("change", event => { choice.remindAt = event.target.value || DEFAULT_REMIND; });
      root.querySelector("[data-begin]").addEventListener("click", () => {
        startSeries(choice.plan, { remindAt: choice.remindAt });
        haptic("success");
        app.navigate("/seri/not/1", { replace: true });
      });
    },
  };
}

// ---------------------------------------------------------------- #/seri/not/N

export function noteView(week) {
  const st = series();
  const note = NOTES[week];
  if (!st || !note) return go("/seri");
  const range = (start, end) => {
    const list = [];
    for (let d = start; d <= end; d++) if (plannedMinutes(d, st)) list.push(plannedMinutes(d, st));
    return list.length ? `${list[0]} → ${list.at(-1)} ${MIN}` : "";
  };
  const first = (week - 1) * 7 + 1;
  const weekWord = L({ tr: `${week}. HAFTA`, en: `WEEK ${week}`, es: `SEMANA ${week}` });
  return {
    immersive: true,
    dark: true,
    html: screen(html`
      <span class="series-pill">${L({ tr: `${week}. hafta açılıyor`, en: `Week ${week} begins`, es: `Empieza la semana ${week}` })}</span>
      <div class="series-tape-wrap tilt-left small">${tape({ top: weekWord, bottom: L({ tr: "kurucunun notu", en: "founder's note", es: "nota personal" }), still: true })}</div>
      <h1 class="series-title" tabindex="-1" data-autofocus>${L(note.title)}</h1>
      ${paper({ label: L({ tr: `Kurucunun notu · ${week}. hafta`, en: `Founder's note · Week ${week}`, es: `Nota personal · Semana ${week}` }), text: L(note.text), sign: SIGNATURE })}
      <p class="series-meta">${L({ tr: "Bu hafta", en: "This week", es: "Esta semana" })} · ${planName(st)} · ${st.plan === "own"
        ? L({ tr: "hedefini ve süreni her gün sen yazarsın", en: "you set your goal and time each day", es: "tú pones tu meta y tu tiempo cada día" })
        : range(first, first + 6)}</p>
      <div class="series-actions">
        <button type="button" class="button big series-go" data-read>${L(note.go)}</button>
      </div>`, { fallback: "/seri" }),
    mount(root, app) {
      root.querySelector("[data-read]").addEventListener("click", () => {
        markNoteSeen(week);
        haptic();
        app.navigate("/seri/gun", { replace: true });
      });
    },
  };
}

// ---------------------------------------------------------------- #/seri/gun

function strategyRow(day) {
  const item = bySlug.get(PLAN[day - 1]?.slug);
  if (!item) return "";
  return html`
    <a class="series-strategy" href="#/strateji/${item.slug}">
      <span class="series-strategy-text">
        <small>${L({ tr: "Bugünün stratejisi", en: "Today's strategy", es: "Estrategia de hoy" })}${item.person ? ` · ${item.person}` : ""}</small>
        <strong>${item.title}</strong>
      </span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
    </a>`;
}
export function dayView() {
  const st = series();
  if (!st) return go("/seri");
  if (st.doneAt) return go("/seri/bitti");
  if (st.pending) return go("/seri/sonra");
  const week = noteDue(st);
  if (week) return go(`/seri/not/${week}`);
  const day = st.day;
  const head = html`<span class="series-pill is-hot">${planName(st)}</span><span class="series-hand series-count">${day} / ${DAYS}</span>`;

  // A session of this series is running: back to its clock.
  if (currentSession()?.series) {
    return {
      immersive: true, dark: true,
      html: screen(html`
        <div class="series-head">${head}</div>
        <div class="series-tape-wrap tilt-right">${tape({ top: `${upper(L({ tr: "Gün", en: "Day", es: "Día" }))} ${day}`, bottom: L({ tr: "kaset dönüyor", en: "the tape is playing", es: "la cinta está sonando" }) })}</div>
        <h1 class="series-title" tabindex="-1" data-autofocus>${st.plan === "own" && st.goal ? st.goal : pushOf(day)}</h1>
        <div class="series-actions"><a class="button big series-go" href="#/odak">${L({ tr: "Sayaca dön", en: "Back to the clock", es: "Volver al reloj" })}</a></div>`, { fallback: "/seri" }),
    };
  }

  // Today's day is done: the next one waits for tomorrow.
  if (doneForToday(st)) {
    const next = todayMinutes(st);
    return {
      immersive: true, dark: true,
      html: screen(html`
        <div class="series-head">${head}</div>
        <div class="series-tape-wrap tilt-right">${tape({ top: `${upper(L({ tr: "Gün", en: "Day", es: "Día" }))} ${day - 1} ✓`, bottom: L({ tr: "bugünlük bu kadar", en: "that's it for today", es: "por hoy, listo" }), still: true })}</div>
        <h1 class="series-title" tabindex="-1" data-autofocus>${L({ tr: lime("Bugünü", "kapattın."), en: lime("Today is", "done."), es: lime("Hoy ya", "está hecho.") })}</h1>
        <p class="series-lead">${st.plan === "own" && !REST_DAYS.has(day)
          ? L({ tr: "Yarın Gün {d}: hedefini yeniden yazarsın. Hatırlatma {t}.", en: "Tomorrow, Day {d}: you'll write your goal again. Reminder at {t}.", es: "Mañana, Día {d}: vuelves a escribir tu meta. Recordatorio a las {t}." }).replace("{d}", day).replace("{t}", st.remindAt || DEFAULT_REMIND)
          : next
          ? L({ tr: "Yarın Gün {d} seni bekliyor: {n} dakika.", en: "Tomorrow, Day {d} is waiting: {n} minutes.", es: "Mañana te espera el Día {d}: {n} minutos." }).replace("{d}", day).replace("{n}", next)
          : L({ tr: "Yarın Gün {d}: dinlenme günü.", en: "Tomorrow, Day {d}: a rest day.", es: "Mañana, Día {d}: día de descanso." }).replace("{d}", day)}</p>
        ${progressBar(st)}
        <div class="series-actions"><a class="button big series-go" href="#/">${L({ tr: "Ana sayfa", en: "Home", es: "Inicio" })}</a></div>`, { fallback: "/seri" }),
    };
  }

  // Rest day: no timer, the week in writing.
  if (REST_DAYS.has(day)) {
    return {
      immersive: true, dark: true,
      html: screen(html`
        <div class="series-head">${head}</div>
        <div class="series-tape-wrap tilt-right small">${tape({ top: `${upper(L({ tr: "Gün", en: "Day", es: "Día" }))} ${day}`, bottom: L({ tr: "dinlenme", en: "rest", es: "descanso" }), still: true })}</div>
        <h1 class="series-title" tabindex="-1" data-autofocus>${L({ tr: lime("Bugün", "dinlen."), en: lime("Today,", "rest."), es: lime("Hoy,", "descansa.") })}</h1>
        <p class="series-lead">${pushOf(day)}</p>
        <label class="series-answer">
          <span>${L({ tr: "Günün sorusu", en: "Question of the day", es: "Pregunta del día" })} · ${askOf(day)}</span>
          <textarea rows="3" maxlength="600" data-answer placeholder="${L({ tr: "Birkaç satır yeter (isteğe bağlı)", en: "A few lines are enough (optional)", es: "Bastan unas líneas (opcional)" })}"></textarea>
        </label>
        ${strategyRow(day)}
        <div class="series-actions">
          <button type="button" class="button big series-go" data-rest>${L({ tr: "Haftayı kapat", en: "Close the week", es: "Cerrar la semana" })}</button>
        </div>`, { fallback: "/seri" }),
      mount(root, app) {
        root.querySelector("[data-rest]").addEventListener("click", () => {
          recordDay("rest", root.querySelector("[data-answer]").value.trim());
          haptic("success");
          app.navigate("/seri", { replace: true });
        });
      },
    };
  }

  if (st.plan === "own") return ownDay(st, head);

  const minutes = todayMinutes(st);
  const easier = easierMinutes(st);
  const sub = st.bonus
    ? L({ tr: "dünden +{n}", en: "+{n} from yesterday", es: "+{n} desde ayer" }).replace("{n}", st.bonus)
    : L({ tr: "kurucunun notundan", en: "from the founder's notes", es: "con notas personales" });
  return {
    immersive: true,
    dark: true,
    html: screen(html`
      <div class="series-head">${head}</div>
      <div class="series-tape-wrap tilt-right">${tape({ top: `${upper(L({ tr: "Gün", en: "Day", es: "Día" }))} ${day} · ${minutes} ${MIN_UP}`, bottom: sub })}</div>
      <p class="series-kicker">${L({ tr: "Bugünün zorlaması", en: "Today's push", es: "El reto de hoy" })}</p>
      <h1 class="series-title series-title--push" tabindex="-1" data-autofocus>${pushOf(day)}</h1>
      ${paper({ label: L({ tr: `Günün sorusu · ${day}. gün`, en: `Question of the day · Day ${day}`, es: `Pregunta del día · Día ${day}` }), text: askOf(day),
        extra: html`<p class="series-paper-hint">${L({ tr: "Oturumdan sonra bir satırla cevaplayabilirsin.", en: "You can answer in one line after the session.", es: "Puedes responder en una línea después de la sesión." })}</p>` })}
      ${strategyRow(day)}
      <div class="series-actions">
        <button type="button" class="button big series-go" data-begin="${minutes}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>
          ${L({ tr: "{n} dakikayı başlat", en: "Start {n} minutes", es: "Empezar {n} minutos" }).replace("{n}", minutes)}
        </button>
        ${easier ? html`<button type="button" class="series-link" data-begin="${easier}">${L({ tr: "Bugün {n} dakikada kalayım", en: "Stay at {n} minutes today", es: "Hoy me quedo en {n} minutos" }).replace("{n}", easier)}</button>` : ""}
      </div>`, { fallback: "/seri" }),
    mount(root, app) {
      root.querySelectorAll("[data-begin]").forEach(button => button.addEventListener("click", async () => {
        if (!await endRunningSession()) return;
        startSession({ minutes: Number(button.dataset.begin), series: day, silence: true, keepAwake: true });
        haptic();
        app.navigate("/odak");
      }));
      return () => closeAsk();
    },
  };
}

/** Own plan, work day: the goal they write, the focus time they pick, the reminder hour, then start. */
function ownDay(st, head) {
  const day = st.day;
  const minutes = todayMinutes(st);
  const dayUp = upper(L({ tr: "Gün", en: "Day", es: "Día" }));
  const WATCH_UP = L({ tr: "KRONOMETRE", en: "STOPWATCH", es: "CRONÓMETRO" });
  let mode = st.mode === "stopwatch" ? "stopwatch" : "timer";
  const startText = (m, n) => (m === "stopwatch"
    ? L({ tr: "Kronometreyi başlat", en: "Start the stopwatch", es: "Iniciar el cronómetro" })
    : L({ tr: "{n} dakikayı başlat", en: "Start {n} minutes", es: "Empezar {n} minutos" }).replace("{n}", n));
  const modeButton = (id, title, sub) => html`
    <button type="button" class="series-mode-option" role="radio" aria-checked="${String(mode === id)}" data-mode="${id}">
      <strong>${title}</strong><small>${sub}</small>
    </button>`;
  return {
    immersive: true,
    dark: true,
    html: screen(html`
      <div class="series-head">${head}</div>
      <div class="series-tape-wrap tilt-right">${tape({ top: `${dayUp} ${day} · ${mode === "stopwatch" ? WATCH_UP : `${minutes} ${MIN_UP}`}`, bottom: st.goal || L({ tr: "kendi hedefin", en: "your own goal", es: "tu propia meta" }) })}</div>
      <div class="series-goal">
        <h1 class="series-kicker" id="series-goal-label" tabindex="-1" data-autofocus>${L({ tr: "Bugünkü hedefin", en: "Today's goal", es: "Tu meta de hoy" })}</h1>
        <textarea rows="2" maxlength="${GOAL_MAX}" data-goal aria-labelledby="series-goal-label"
          placeholder="${L({ tr: "Örn. 15 sayfa kitap okuyacağım", en: "E.g. I'll read 15 pages", es: "Ej.: Leeré 15 páginas" })}">${st.goal || ""}</textarea>
      </div>
      <div class="series-own-box">
        <div class="series-mode" role="radiogroup" aria-label="${L({ tr: "Saat", en: "Clock", es: "Reloj" })}">
          ${modeButton("timer", L({ tr: "Sayaç", en: "Timer", es: "Temporizador" }), L({ tr: "Süreyi sen seç, geriye sayar", en: "Pick the time, it counts down", es: "Eliges el tiempo y cuenta atrás" }))}
          ${modeButton("stopwatch", L({ tr: "Kronometre", en: "Stopwatch", es: "Cronómetro" }), L({ tr: "İleri sayar, bitince durdurursun", en: "Counts up, stop it when you're done", es: "Cuenta hacia arriba; lo paras al terminar" }))}
        </div>
        <div class="series-stepper" data-stepper ${mode === "stopwatch" ? "hidden" : ""}>
          <span>${L({ tr: "Odak süresi", en: "Focus time", es: "Tiempo de foco" })}</span>
          <button type="button" class="series-round" data-minutes="-1" aria-label="${L({ tr: "5 dakika azalt", en: "5 minutes less", es: "5 minutos menos" })}">−</button>
          <span class="series-hand" aria-live="polite" data-minutes-value>${minutes} ${MIN}</span>
          <button type="button" class="series-round" data-minutes="1" aria-label="${L({ tr: "5 dakika arttır", en: "5 minutes more", es: "5 minutos más" })}">+</button>
        </div>
        ${remindRow(st.remindAt || DEFAULT_REMIND)}
        <p class="series-remind-note" data-remind-note hidden>${L({ tr: "Bildirimler kapalı; hatırlatma gelmez. Ayarlar'dan açabilirsin.", en: "Notifications are off, so no reminder will come. You can turn them on in Settings.", es: "Las notificaciones están desactivadas; no llegará el recordatorio. Puedes activarlas en Ajustes." })}</p>
      </div>
      ${paper({ label: L({ tr: `Günün sorusu · ${day}. gün`, en: `Question of the day · Day ${day}`, es: `Pregunta del día · Día ${day}` }), text: askOf(day),
        extra: html`<p class="series-paper-hint">${L({ tr: "Oturumdan sonra bir satırla cevaplayabilirsin.", en: "You can answer in one line after the session.", es: "Puedes responder en una línea después de la sesión." })}</p>` })}
      <div class="series-actions">
        <button type="button" class="button big series-go" data-begin>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>
          <span data-begin-label>${startText(mode, minutes)}</span>
        </button>
      </div>`, { fallback: "/seri" }),
    mount(root, app) {
      const goal = root.querySelector("[data-goal]");
      const value = root.querySelector("[data-minutes-value]");
      const label = root.querySelector("[data-begin-label]");
      const note = root.querySelector("[data-remind-note]");
      let current = minutes;
      // The cassette label follows the goal and the time as they are typed.
      const label0 = root.querySelector(".stape");
      const retape = () => {
        const top = `${dayUp} ${day} · ${mode === "stopwatch" ? WATCH_UP : `${current} ${MIN_UP}`}`;
        const bottom = goal.value.trim() || L({ tr: "kendi hedefin", en: "your own goal", es: "tu propia meta" });
        label0.querySelector(".stape-top").textContent = top;
        label0.querySelector(".stape-bottom").textContent = bottom;
        label0.setAttribute("aria-label", `${top} · ${bottom}`);
        label0.style.setProperty("--fit-top", Math.min(1, 14 / top.length).toFixed(2));
        label0.style.setProperty("--fit-bottom", Math.min(1, 28 / bottom.length).toFixed(2));
      };
      const save = async changes => {
        const result = await setGoal(changes);
        note.hidden = result !== "denied";
      };
      const show = () => {
        value.textContent = `${current} ${MIN}`;
        label.textContent = startText(mode, current);
        root.querySelector("[data-stepper]").hidden = mode === "stopwatch";
        root.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-checked", String(b.dataset.mode === mode)));
        root.querySelector('[data-minutes="-1"]').disabled = current <= OWN_MINUTES.min;
        root.querySelector('[data-minutes="1"]').disabled = current >= OWN_MINUTES.max;
        retape();
      };
      show();
      root.querySelectorAll("[data-minutes]").forEach(button => button.addEventListener("click", () => {
        current = Math.min(OWN_MINUTES.max, Math.max(OWN_MINUTES.min, current + Number(button.dataset.minutes) * OWN_MINUTES.step));
        show();
        haptic();
        save({ minutes: current });
      }));
      root.querySelectorAll("[data-mode]").forEach(button => button.addEventListener("click", () => {
        mode = button.dataset.mode;
        show();
        haptic();
        save({ mode });
      }));
      goal.addEventListener("change", () => save({ goal: goal.value }));
      root.querySelector("[data-remind]").addEventListener("change", event => save({ remindAt: event.target.value }));
      root.querySelector("[data-begin]").addEventListener("click", async () => {
        if (!goal.value.trim()) {
          goal.focus();
          goal.classList.add("is-empty");
          haptic("warning");
          return;
        }
        if (!await endRunningSession()) return;
        await save({ goal: goal.value, minutes: current, mode });
        startSession({ minutes: current, series: day, silence: true, keepAwake: true, stopwatch: mode === "stopwatch" });
        haptic();
        app.navigate("/odak");
      });
      goal.addEventListener("input", () => { goal.classList.remove("is-empty"); retape(); });
      return () => closeAsk();
    },
  };
}

// ---------------------------------------------------------------- #/seri/sonra

let feel = "hard";

export function afterView() {
  const st = series();
  if (!st?.pending) return go("/seri");
  const day = st.day;
  const done = st.pending.minutes || todayMinutes(st);
  const nextDay = day + 1;
  const nextBase = nextDay <= DAYS ? plannedMinutes(nextDay, st) : 0;
  const nextText = id => {
    if (id === "missed") return L({ tr: "{n} dk · bugünü tekrarla", en: "{n} min · repeat today", es: "{n} min · repetir hoy" }).replace("{n}", plannedMinutes(day, st));
    if (id === "easy" && st.plan === "own" && nextDay <= DAYS && nextBase) return L({ tr: "süreyi biraz arttırabilirsin", en: "you could add a little time", es: "puedes sumar un poco de tiempo" });
    if (nextDay > DAYS) return L({ tr: "seri biter", en: "the series ends", es: "la serie termina" });
    if (!nextBase) return L({ tr: "yarın dinlenme", en: "rest tomorrow", es: "mañana descansas" });
    if (st.plan === "own") return L({ tr: "hedefini yeniden yazarsın", en: "you write your goal again", es: "vuelves a escribir tu meta" });
    return id === "easy"
      ? L({ tr: "{n} dk · plana +5", en: "{n} min · plan +5", es: "{n} min · plan +5" }).replace("{n}", nextBase + 5)
      : L({ tr: "{n} dk · plandaki gibi", en: "{n} min · as planned", es: "{n} min · según el plan" }).replace("{n}", nextBase);
  };
  const options = [
    { id: "easy", title: L({ tr: "Rahat geçti", en: "Felt easy", es: "Fue fácil" }), sub: L({ tr: "Biraz daha zorlayabilirim", en: "I could push a bit more", es: "Podía exigirme un poco más" }) },
    { id: "hard", title: L({ tr: "Zorladı ama yaptım", en: "Hard, but I did it", es: "Costó, pero lo hice" }), sub: L({ tr: "Tam sınırımdaydı", en: "Right at my limit", es: "Justo en mi límite" }) },
    { id: "missed", title: L({ tr: "Bugün olmadı", en: "Not today", es: "Hoy no salió" }), sub: L({ tr: "Sorun değil, yarın yeniden", en: "That's okay, try again tomorrow", es: "No pasa nada, mañana otra vez" }) },
  ];
  if (!options.some(o => o.id === feel)) feel = "hard";
  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="series-shell"><div class="series" data-scroll>
        <div class="series-tape-wrap tilt-left small series-top">${tape({ top: `${upper(L({ tr: "Gün", en: "Day", es: "Día" }))} ${day} · ${done}:00`, bottom: L({ tr: "kaset sonuna geldi", en: "end of the tape", es: "fin de la cinta" }), still: true })}</div>
        <h1 class="series-title is-center" tabindex="-1" data-autofocus>${L({
          tr: lime("Sınırını", "nasıl buldun?"), en: lime("How did your", "limit feel?"), es: lime("¿Cómo sentiste", "tu límite?"),
        })}</h1>
        <div class="series-feel" role="radiogroup" aria-label="${L({ tr: "Bugünkü oturum", en: "Today's session", es: "La sesión de hoy" })}">
          ${options.map(o => html`
            <button type="button" class="series-feel-option" role="radio" aria-checked="${String(o.id === feel)}" data-feel="${o.id}">
              <span class="series-option-text"><strong>${o.title}</strong><small>${o.sub}</small></span>
              <span class="series-dot" aria-hidden="true"></span>
            </button>`)}
        </div>
        <p class="series-next"><span>${L({ tr: "Yarın", en: "Tomorrow", es: "Mañana" })}</span><span class="series-hand" data-next>${nextText(feel)}</span></p>
        <label class="series-answer">
          <span>${L({ tr: "Günün sorusu", en: "Question of the day", es: "Pregunta del día" })} · ${askOf(day)}</span>
          <textarea rows="2" maxlength="600" data-answer placeholder="${L({ tr: "Bir satır yeter (isteğe bağlı)", en: "One line is enough (optional)", es: "Basta con una línea (opcional)" })}"></textarea>
        </label>
        <div class="series-actions">
          <button type="button" class="button big series-go" data-save>${L({ tr: "Kaydet", en: "Save", es: "Guardar" })}</button>
        </div>
      </div></div>`,
    mount(root, app) {
      const next = root.querySelector("[data-next]");
      root.querySelectorAll("[data-feel]").forEach(button => button.addEventListener("click", () => {
        feel = button.dataset.feel;
        root.querySelectorAll("[data-feel]").forEach(b => b.setAttribute("aria-checked", String(b === button)));
        next.textContent = nextText(feel);
        haptic();
      }));
      root.querySelector("[data-save]").addEventListener("click", () => {
        const finished = recordDay(feel, root.querySelector("[data-answer]").value.trim());
        feel = "hard";
        haptic("success");
        app.navigate(finished ? "/seri/bitti" : "/seri", { replace: true });
      });
    },
  };
}

// ---------------------------------------------------------------- #/seri/bitti

export function endView() {
  const st = series();
  if (!st?.doneAt) return go("/seri");
  const sum = summary(st);
  const subject = encodeURIComponent(L({ tr: "21 günü bitirdim", en: "I finished 21 days", es: "Terminé 21 días" }));
  const stat = (value, label, hot = false) => html`<div class="series-stat${hot ? " is-hot" : ""}"><strong>${value}</strong><small>${label}</small></div>`;
  return {
    immersive: true,
    dark: true,
    html: screen(html`
      <h1 class="series-title series-title--xl" tabindex="-1" data-autofocus>${L({
        tr: lime("Sınırın", "yer değiştirdi."), en: lime("Your limit", "has moved."), es: lime("Tu límite", "se ha movido."),
      })}</h1>
      <div class="series-tape-wrap tilt-left">${tape({ top: `21 / 21 · ${sum.last} ${MIN_UP}`, bottom: `${TITLE.toLocaleLowerCase(L({ tr: "tr-TR", en: "en-US", es: "es" }))} · ${planName(st).toLocaleLowerCase()}` })}</div>
      <div class="series-stats">
        ${stat(`${sum.first}→${sum.last}`, L({ tr: "dakika", en: "minutes", es: "minutos" }))}
        ${stat(sum.total, L({ tr: "toplam dakika", en: "total minutes", es: "minutos en total" }), true)}
        ${stat(`${sum.days}/${DAYS}`, L({ tr: "gün", en: "days", es: "días" }))}
      </div>
      ${paper({
        label: L({ tr: "Kurucunun kapanış notu", en: "Founder's closing note", es: "Nota de cierre" }),
        text: L(CLOSING_NOTE),
        sign: SIGNATURE,
        extra: html`<a class="series-mail" href="mailto:${SUPPORT_EMAIL}?subject=${subject}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>
          ${L({ tr: "Kurucuya yaz", en: "Write to the founder", es: "Escríbeme" })}</a>`,
      })}
      <div class="series-actions">
        <a class="button big series-go" href="#/">${L({ tr: "Ana sayfa", en: "Home", es: "Inicio" })}</a>
        <button type="button" class="series-link" data-again>${L({ tr: "Yeni bir kaset başlat", en: "Start a new tape", es: "Empezar otra cinta" })}</button>
      </div>`, { fallback: "/" }),
    mount(root, app) {
      root.querySelector("[data-again]").addEventListener("click", () => {
        resetSeries();
        haptic();
        app.navigate("/seri/sec", { replace: true });
      });
    },
  };
}
