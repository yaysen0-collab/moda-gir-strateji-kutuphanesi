// The "Pushing my limits" screens (series.js holds the plan, the notes and the state):
//   #/seri         intro, or today's place in the series with the calendar of closed days
//   #/seri/sec     who draws the line: the founder's plan (easy / hard) or my own limit
//   #/seri/not/N   the founder's note that opens week N (days 1, 8, 15)
//   #/seri/gun     today's push, its strategy and the start button (or a rest day);
//                  on the own plan: write today's goal, then mark it done, use a timer or leave it for later
//   #/seri/sonra   after the session: how did the limit feel, and today's question
//   #/seri/bitti   the finish: the numbers, the founder's closing note and "write to me"
import { html } from "../html.js";
import { detailBar } from "../navbar.js";
import { bySlug } from "../content.js";
import { currentSession, startSession } from "../timer.js";
import { ask, closeAsk, endRunningSession } from "../ask.js";
import { haptic } from "../device.js";
import { calendar, mountCalendar } from "../series-calendar.js";
import { SUPPORT_EMAIL } from "../app-info.js";
import {
  CLOSING_NOTE, DAYS, DEFAULT_REMIND, GOAL_MAX, KICKER, NOTES, OWN_DAYS, OWN_MINUTES, PLANS, SIGNATURE, TITLE,
  L, askOf, clampDays, clearPending, closedDays, doneForToday, easierMinutes, goalSet, isRestDay, markNoteSeen, noteDue, planDay, planName,
  planRange, plannedMinutes, progressBar, pushOf, recordDay, resetSeries, series, seriesDays, setDoneByHand, setGoal, startSeries, summary, tape, todayMinutes,
} from "../series.js";

const MIN = L({ tr: "dk", en: "min", es: "min" });
const MIN_UP = L({ tr: "DK", en: "MIN", es: "MIN" });
const go = path => ({ html: "", mount: (root, app) => { app.navigate(path, { replace: true }); } });
const DAY = L({ tr: "Gün", en: "Day", es: "Día" });
const daysText = n => L({ tr: "{n} gün", en: "{n} days", es: "{n} días" }).replace("{n}", n);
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
  const button = (href, text) => html`<a class="button big series-go" href="${href}">${text}</a>`;
  let body;
  let action;
  if (!st) {
    body = html`
      <span class="series-pill">${KICKER}</span>
      <h1 class="series-title series-title--xl" tabindex="-1" data-autofocus>${L({
        tr: lime("Sınırını her gün", "biraz öteye taşı."),
        en: lime("Push your limit", "a bit further every day."),
        es: lime("Empuja tu límite", "un poco más cada día."),
      })}</h1>
      ${closedDays().length ? calendar() : html`
        <div class="series-tape-wrap tilt-left">${tape({ top: upper(TITLE), bottom: KICKER })}</div>
        <p class="series-lead">${L({
          tr: "Her gün biraz daha uzun odaklan. Kaçırdığın gün seriyi bozmaz.",
          en: "Focus a little longer each day. A missed day won't break the series.",
          es: "Cada día, un poco más de foco. Un día perdido no rompe la serie.",
        })}</p>`}`;
    action = button("#/seri/sec", L({ tr: "Başla", en: "Start", es: "Empezar" }));
  } else {
    const days = seriesDays(st);
    const closed = !st.doneAt && doneForToday(st);
    const today = st.doneAt ? L({ tr: "Seri tamamlandı", en: "Series complete", es: "Serie completada" })
      : closed ? L({ tr: "Bugünü kapattın", en: "Today is done", es: "Hoy ya está hecho" })
      : isRestDay(st.day, st) ? L({ tr: "Bugün dinlenme", en: "Rest day", es: "Día de descanso" })
      : st.plan === "own" ? (goalSet(st) ? st.goal : L({ tr: "Bugünkü hedefini yaz", en: "Write today's goal", es: "Escribe tu meta de hoy" }))
      : L({ tr: "Bugün {n} dakika", en: "Today {n} min", es: "Hoy {n} min" }).replace("{n}", todayMinutes(st));
    body = html`
      <span class="series-pill">${planName(st)}</span>
      <div class="series-place">
        <h1 class="series-title series-title--xl" tabindex="-1" data-autofocus>${DAY} <span class="series-lime">${st.doneAt ? days : closed ? st.day - 1 : st.day}</span> / ${days}</h1>
        <p class="series-lead">${today}</p>
      </div>
      ${calendar()}`;
    action = st.doneAt ? button("#/seri/bitti", L({ tr: "Seri sonunu gör", en: "See the finish", es: "Ver el final" }))
      : closed ? button("#/", L({ tr: "Ana sayfa", en: "Home", es: "Inicio" }))
      : button("#/seri/gun", st.plan === "own" && !goalSet(st) && !isRestDay(st.day, st)
        ? L({ tr: "Hedefini yaz", en: "Write your goal", es: "Escribe tu meta" })
        : L({ tr: "Bugünü aç", en: "Open today", es: "Abrir hoy" }));
  }

  return {
    immersive: true,
    dark: true,
    html: screen(html`
      ${body}
      <div class="series-actions">
        ${action}
        ${st ? html`<button type="button" class="series-link" data-reset>${L({ tr: "Seriyi baştan başlat", en: "Start the series over", es: "Empezar la serie de nuevo" })}</button>` : ""}
      </div>`),
    mount(root, app) {
      mountCalendar(root);
      root.querySelector("[data-reset]")?.addEventListener("click", async () => {
        const sure = await ask({
          title: L({ tr: "Seriyi baştan başlatmak istiyor musun? Yaptığın günler takvimde kalır.", en: "Start the series over? The days you did stay in the calendar.", es: "¿Empezar la serie de nuevo? Los días que hiciste se quedan en el calendario." }),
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
    <strong>${L({ tr: "Hatırlatma", en: "Reminder", es: "Recordatorio" })}</strong>
    <input type="time" value="${value}" data-remind required>
  </label>`;

const choice = { plan: "hard", days: 30, remindAt: DEFAULT_REMIND };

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
            L({ tr: "21 gün, süreler hazır", en: "21 days, times are set", es: "21 días, tiempos fijos" }))}
          ${own ? "" : html`<div class="series-picks">${level("easy")}${level("hard")}</div>`}
        </div>
        <div class="series-card${own ? " is-on" : ""}">
          ${option("own", L({ tr: "Kendi sınırım", en: "My own limit", es: "Mi propio límite" }),
            L({ tr: "Günü ve hedefi sen seç", en: "You choose the days and the goal", es: "Tú eliges los días y la meta" }))}
          ${own ? html`
            <div class="series-own">
              <label class="series-remind">
                <strong>${L({ tr: "Kaç gün?", en: "How many days?", es: "¿Cuántos días?" })}</strong>
                <input type="number" inputmode="numeric" min="${OWN_DAYS.min}" max="${OWN_DAYS.max}" value="${choice.days}" data-days required>
              </label>
              <div class="series-picks series-picks--3">
                ${OWN_DAYS.picks.map(n => html`<button type="button" class="series-pick" data-days-pick="${n}" aria-pressed="${String(n === choice.days)}"><strong>${n}</strong></button>`)}
              </div>
              ${remindRow(choice.remindAt)}
            </div>` : ""}
        </div>
      </div>
      <div class="series-tape-wrap tilt-left small">${tape({ top: own ? upper(daysText(choice.days)) : `${from} → ${to} ${MIN_UP}`, bottom: own ? planName(preview) : `${planName(preview)} · ${daysText(DAYS)}` })}</div>
      <div class="series-actions">
        <button type="button" class="button big series-go" data-begin>${L({ tr: "Başla", en: "Start", es: "Empezar" })}</button>
      </div>`, { fallback: "/seri" }),
    mount(root, app) {
      const redraw = () => { haptic(); app.render({ keepScroll: true }); };
      root.querySelectorAll("[data-plan]").forEach(b => b.addEventListener("click", () => {
        const id = b.dataset.plan;
        choice.plan = id === "founder" ? (choice.plan === "own" ? "hard" : choice.plan) : id;
        redraw();
      }));
      // Updated in place: a redraw when the number field loses focus would swallow the tap on "start".
      const days = root.querySelector("[data-days]");
      const setDays = value => {
        choice.days = clampDays(value);
        days.value = choice.days;
        root.querySelector(".stape-top").textContent = upper(daysText(choice.days));
        root.querySelectorAll("[data-days-pick]").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.daysPick) === choice.days)));
      };
      days?.addEventListener("focus", () => days.select());
      days?.addEventListener("change", () => setDays(days.value));
      root.querySelectorAll("[data-days-pick]").forEach(b => b.addEventListener("click", () => { haptic(); setDays(b.dataset.daysPick); }));
      root.querySelector("[data-remind]")?.addEventListener("change", event => { choice.remindAt = event.target.value || DEFAULT_REMIND; });
      root.querySelector("[data-begin]").addEventListener("click", () => {
        if (days) setDays(days.value);
        startSeries(choice.plan, { days: choice.days, remindAt: choice.remindAt });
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
      ${st.plan === "own" ? "" : html`<p class="series-meta">${L({ tr: "Bu hafta", en: "This week", es: "Esta semana" })} · ${planName(st)} · ${range(first, first + 6)}</p>`}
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
  const item = bySlug.get(planDay(day).slug);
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
  const head = html`<span class="series-hand series-count">${DAY} ${day} / ${seriesDays(st)}</span>`;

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
        <p class="series-lead">${st.plan === "own" && !isRestDay(day, st)
          ? L({ tr: "Yarın Gün {d}. Hatırlatma {t}.", en: "Tomorrow, Day {d}. Reminder at {t}.", es: "Mañana, Día {d}. Recordatorio a las {t}." }).replace("{d}", day).replace("{t}", st.remindAt || DEFAULT_REMIND)
          : next
          ? L({ tr: "Yarın Gün {d} seni bekliyor: {n} dakika.", en: "Tomorrow, Day {d} is waiting: {n} minutes.", es: "Mañana te espera el Día {d}: {n} minutos." }).replace("{d}", day).replace("{n}", next)
          : L({ tr: "Yarın Gün {d}: dinlenme günü.", en: "Tomorrow, Day {d}: a rest day.", es: "Mañana, Día {d}: día de descanso." }).replace("{d}", day)}</p>
        ${progressBar(st)}
        <div class="series-actions"><a class="button big series-go" href="#/">${L({ tr: "Ana sayfa", en: "Home", es: "Inicio" })}</a></div>`, { fallback: "/seri" }),
    };
  }

  // Rest day: no timer, the week in writing.
  if (isRestDay(day, st)) {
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

  if (st.plan === "own") return goalSet(st) && !editing ? goalView(st) : writeView(st);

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
      ${strategyRow(day)}
      <div class="series-actions">
        <button type="button" class="button big series-go" data-begin="${minutes}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>
          ${L({ tr: "{n} dakikayı başlat", en: "Start {n} minutes", es: "Empezar {n} minutos" }).replace("{n}", minutes)}
        </button>
        ${easier ? html`<button type="button" class="series-link" data-begin="${easier}">${L({ tr: "Bugün {n} dakikada kalayım", en: "Stay at {n} minutes today", es: "Hoy me quedo en {n} minutos" }).replace("{n}", easier)}</button>` : ""}
        <button type="button" class="series-link" data-done>${L({ tr: "Sayaçsız yaptım", en: "I did it without a timer", es: "Lo hice sin temporizador" })}</button>
      </div>`, { fallback: "/seri" }),
    mount(root, app) {
      root.querySelector("[data-done]").addEventListener("click", () => {
        setDoneByHand();
        haptic("success");
        app.navigate("/seri/sonra", { replace: true });
      });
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

/** Own plan: the saved goal is being rewritten. */
let editing = false;
/** How scheduling the reminder went after the last save ("denied": notifications are off). */
let reminder = Promise.resolve("off");

const ownTape = st => html`
  <div class="series-tape-wrap tilt-right small">${tape({ top: `${upper(DAY)} ${st.day} / ${seriesDays(st)}`, still: true })}</div>`;

/** Own plan, step 1: one question, one button. Yesterday's goal is the starting point. */
function writeView(st) {
  return {
    immersive: true,
    dark: true,
    html: screen(html`
      ${ownTape(st)}
      <div class="series-goal">
        <h1 class="series-title" id="series-goal-label" tabindex="-1" data-autofocus>${L({
          tr: lime("Bugün ne", "yapacaksın?"), en: lime("What will you", "do today?"), es: lime("¿Qué harás", "hoy?"),
        })}</h1>
        <textarea rows="2" maxlength="${GOAL_MAX}" data-goal aria-labelledby="series-goal-label"
          placeholder="${L({ tr: "15 sayfa kitap okuyacağım", en: "I'll read 15 pages", es: "Leeré 15 páginas" })}">${st.goal || ""}</textarea>
      </div>
      <div class="series-actions">
        <button type="button" class="button big series-go" data-save>${L({ tr: "Kaydet", en: "Save", es: "Guardar" })}</button>
      </div>`, { fallback: "/seri" }),
    mount(root, app) {
      const goal = root.querySelector("[data-goal]");
      let saved = false;
      goal.addEventListener("input", () => goal.classList.remove("is-empty"));
      root.querySelector("[data-save]").addEventListener("click", () => {
        if (!goal.value.trim()) {
          goal.focus();
          goal.classList.add("is-empty");
          haptic("warning");
          return;
        }
        editing = false;
        saved = true;
        reminder = setGoal({ goal: goal.value });
        haptic("success");
        app.render();
      });
      return () => {
        editing = false;
        // Leaving with a goal typed in keeps it.
        if (!saved && goal.value.trim() && goal.value !== goal.defaultValue) reminder = setGoal({ goal: goal.value });
      };
    },
  };
}

/** Own plan, step 2: the goal is saved. Mark it done or leave it for later; the timer stays folded. */
function goalView(st) {
  let minutes = todayMinutes(st);
  let mode = st.mode === "stopwatch" ? "stopwatch" : "timer";
  let remindAt = st.remindAt || DEFAULT_REMIND;
  const WATCH = L({ tr: "Kronometre", en: "Stopwatch", es: "Cronómetro" });
  const startText = () => (mode === "stopwatch"
    ? L({ tr: "Kronometreyi başlat", en: "Start the stopwatch", es: "Iniciar el cronómetro" })
    : L({ tr: "{n} dakikayı başlat", en: "Start {n} minutes", es: "Empezar {n} minutos" }).replace("{n}", minutes));
  const modeButton = (id, title) => html`
    <button type="button" class="series-mode-option" role="radio" aria-checked="${String(mode === id)}" data-mode="${id}"><strong>${title}</strong></button>`;
  return {
    immersive: true,
    dark: true,
    html: screen(html`
      ${ownTape(st)}
      <h1 class="series-title series-title--push series-goal-set" tabindex="-1" data-autofocus>
        ${st.goal}
        <button type="button" data-edit aria-label="${L({ tr: "Hedefi değiştir", en: "Change the goal", es: "Cambiar la meta" })}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4L16 5l3 3L8 19z"/></svg>
        </button>
      </h1>
      <div class="series-own-box series-own-remind">${remindRow(remindAt)}</div>
      <p class="series-remind-note" data-remind-note hidden>${L({ tr: "Bildirimler kapalı. Ayarlar'dan açabilirsin.", en: "Notifications are off. You can turn them on in Settings.", es: "Las notificaciones están desactivadas. Puedes activarlas en Ajustes." })}</p>
      <details class="series-own-box">
        <summary><span>${L({ tr: "Sayaçla yap", en: "Use a timer", es: "Usar temporizador" })}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>
        <div class="series-own-settings">
          <div class="series-mode" role="radiogroup" aria-label="${L({ tr: "Saat", en: "Clock", es: "Reloj" })}">
            ${modeButton("timer", L({ tr: "Sayaç", en: "Timer", es: "Temporizador" }))}
            ${modeButton("stopwatch", WATCH)}
          </div>
          <div class="series-stepper" data-stepper>
            <span>${L({ tr: "Süre", en: "Time", es: "Tiempo" })}</span>
            <button type="button" class="series-round" data-minutes="-1" aria-label="${L({ tr: "5 dakika azalt", en: "5 minutes less", es: "5 minutos menos" })}">−</button>
            <span class="series-hand" aria-live="polite" data-minutes-value></span>
            <button type="button" class="series-round" data-minutes="1" aria-label="${L({ tr: "5 dakika arttır", en: "5 minutes more", es: "5 minutos más" })}">+</button>
          </div>
          <button type="button" class="button series-timer-go" data-begin>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>
            <span data-begin-label>${startText()}</span>
          </button>
        </div>
      </details>
      <div class="series-actions">
        <button type="button" class="button big series-go" data-done>${L({ tr: "Yaptım", en: "I did it", es: "Lo hice" })}</button>
        <button type="button" class="series-link" data-later>${L({ tr: "Sonra yapacağım", en: "I'll do it later", es: "Lo haré más tarde" })}</button>
      </div>`, { fallback: "/seri" }),
    mount(root, app) {
      const find = selector => root.querySelector(selector);
      const note = find("[data-remind-note]");
      const checkReminder = () => reminder.then(result => { note.hidden = result !== "denied"; });
      const show = () => {
        find("[data-begin-label]").textContent = startText();
        find("[data-minutes-value]").textContent = `${minutes} ${MIN}`;
        find("[data-stepper]").hidden = mode === "stopwatch";
        root.querySelectorAll("[data-mode]").forEach(b => b.setAttribute("aria-checked", String(b.dataset.mode === mode)));
        find('[data-minutes="-1"]').disabled = minutes <= OWN_MINUTES.min;
        find('[data-minutes="1"]').disabled = minutes >= OWN_MINUTES.max;
      };
      const save = changes => {
        show();
        reminder = setGoal(changes);
        checkReminder();
      };
      show();
      checkReminder();
      root.querySelectorAll("[data-minutes]").forEach(button => button.addEventListener("click", () => {
        minutes = Math.min(OWN_MINUTES.max, Math.max(OWN_MINUTES.min, minutes + Number(button.dataset.minutes) * OWN_MINUTES.step));
        haptic();
        save({ minutes });
      }));
      root.querySelectorAll("[data-mode]").forEach(button => button.addEventListener("click", () => {
        mode = button.dataset.mode;
        haptic();
        save({ mode });
      }));
      find("[data-remind]").addEventListener("change", event => {
        remindAt = event.target.value || DEFAULT_REMIND;
        event.target.value = remindAt;
        save({ remindAt });
      });
      find("[data-edit]").addEventListener("click", () => {
        editing = true;
        haptic();
        app.render();
      });
      find("[data-done]").addEventListener("click", () => {
        setDoneByHand();
        haptic("success");
        app.navigate("/seri/sonra", { replace: true });
      });
      find("[data-later]").addEventListener("click", () => {
        haptic();
        app.navigate("/");
      });
      find("[data-begin]").addEventListener("click", async () => {
        if (!await endRunningSession()) return;
        startSession({ minutes, series: st.day, silence: true, keepAwake: true, stopwatch: mode === "stopwatch" });
        haptic();
        app.navigate("/odak");
      });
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
  const byHand = Boolean(st.pending.byHand);
  const done = st.pending.minutes || todayMinutes(st);
  const nextDay = day + 1;
  const nextBase = nextDay <= seriesDays(st) ? plannedMinutes(nextDay, st) : 0;
  const nextText = id => {
    if (id === "missed") return st.plan === "own"
      ? L({ tr: "aynı hedef", en: "same goal", es: "la misma meta" })
      : L({ tr: "{n} dk · bugünü tekrarla", en: "{n} min · repeat today", es: "{n} min · repetir hoy" }).replace("{n}", plannedMinutes(day, st));
    if (nextDay > seriesDays(st)) return L({ tr: "seri biter", en: "the series ends", es: "la serie termina" });
    if (!nextBase) return L({ tr: "dinlenme", en: "rest", es: "descanso" });
    if (st.plan === "own") return L({ tr: "yeni hedef", en: "a new goal", es: "una meta nueva" });
    return id === "easy"
      ? L({ tr: "{n} dk · plana +5", en: "{n} min · plan +5", es: "{n} min · plan +5" }).replace("{n}", nextBase + 5)
      : L({ tr: "{n} dk · plandaki gibi", en: "{n} min · as planned", es: "{n} min · según el plan" }).replace("{n}", nextBase);
  };
  const options = [
    { id: "easy", title: L({ tr: "Rahat geçti", en: "Felt easy", es: "Fue fácil" }), sub: L({ tr: "Biraz daha zorlayabilirim", en: "I could push a bit more", es: "Podía exigirme un poco más" }) },
    { id: "hard", title: L({ tr: "Zorladı ama yaptım", en: "Hard, but I did it", es: "Costó, pero lo hice" }), sub: L({ tr: "Tam sınırımdaydı", en: "Right at my limit", es: "Justo en mi límite" }) },
    { id: "missed", title: L({ tr: "Bugün olmadı", en: "Not today", es: "Hoy no salió" }), sub: L({ tr: "Sorun değil, yarın yeniden", en: "That's okay, try again tomorrow", es: "No pasa nada, mañana otra vez" }) },
  ].filter(o => !byHand || o.id !== "missed");
  if (!options.some(o => o.id === feel)) feel = "hard";
  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="series-shell"><div class="series" data-scroll>
        <div class="series-tape-wrap tilt-left small series-top">${tape({ top: `${upper(L({ tr: "Gün", en: "Day", es: "Día" }))} ${day} ${byHand ? "✓" : `· ${done}:00`}`, bottom: byHand ? st.goal || "" : L({ tr: "kaset sonuna geldi", en: "end of the tape", es: "fin de la cinta" }), still: true })}</div>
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
          ${byHand ? html`<button type="button" class="series-link" data-undo>${L({ tr: "Henüz yapmadım", en: "Not done yet", es: "Aún no lo hice" })}</button>` : ""}
        </div>
      </div></div>`,
    mount(root, app) {
      const next = root.querySelector("[data-next]");
      root.querySelector("[data-undo]")?.addEventListener("click", () => {
        clearPending();
        haptic();
        app.navigate("/seri/gun", { replace: true });
      });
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
  const days = seriesDays(st);
  const subject = encodeURIComponent(L({ tr: "{n} günü bitirdim", en: "I finished {n} days", es: "Terminé {n} días" }).replace("{n}", days));
  const stat = (value, label, hot = false) => html`<div class="series-stat${hot ? " is-hot" : ""}"><strong>${value}</strong><small>${label}</small></div>`;
  return {
    immersive: true,
    dark: true,
    html: screen(html`
      <h1 class="series-title series-title--xl" tabindex="-1" data-autofocus>${L({
        tr: lime("Sınırın", "yer değiştirdi."), en: lime("Your limit", "has moved."), es: lime("Tu límite", "se ha movido."),
      })}</h1>
      <div class="series-tape-wrap tilt-left">${tape({ top: `${days} / ${days}${sum.total ? ` · ${sum.last} ${MIN_UP}` : ""}`, bottom: `${TITLE.toLocaleLowerCase(L({ tr: "tr-TR", en: "en-US", es: "es" }))} · ${planName(st).toLocaleLowerCase()}` })}</div>
      <div class="series-stats">
        ${sum.total ? html`${stat(`${sum.first}→${sum.last}`, L({ tr: "dakika", en: "minutes", es: "minutos" }))}
        ${stat(sum.total, L({ tr: "toplam dakika", en: "total minutes", es: "minutos en total" }), true)}` : ""}
        ${stat(`${sum.days}/${days}`, L({ tr: "gün", en: "days", es: "días" }))}
      </div>
      ${paper({
        label: L({ tr: "Kurucunun kapanış notu", en: "Founder's closing note", es: "Nota de cierre" }),
        text: L(CLOSING_NOTE).replace("{n}", days),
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
