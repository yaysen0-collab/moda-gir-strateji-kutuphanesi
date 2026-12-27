// "Pushing my limits" (#/seri): a series from the founder's notes. Every seventh day is a rest day
// without a timer. The founder wrote four notes (weeks 1-3 and the close); every session ends with one
// short question. Two ways in: the founder's plan (21 days, easy 15 → 45 min or hard 25 → 60 min, with
// a push and a strategy per day) or the user's own limit: they choose how many days, write a goal every
// work day ("I'll read 15 pages") and mark it done, with or without a timer; we only keep track, and remind them of the
// goal at their chosen hour if the day isn't closed by then. The series
// follows order, not the calendar: a missed day doesn't break it; at most one day is completed per day.
// Everything stays on the device (store.js `series`).
import { html, raw } from "./html.js";
import { lang } from "./i18n.js";
import { getState, update } from "./store.js";
import { cancelSeriesReminder, scheduleSeriesReminder } from "./device.js";
import { isFilming, seriesNow } from "./filming.js";

/** The text of this language from { tr, en, es }. */
export const L = values => values[lang] ?? values.en;

/** Length of the founder's plan, and of an own series saved before the length could be chosen. */
export const DAYS = 21;
/** Own limit: how many days the series may last. */
export const OWN_DAYS = { min: 3, max: 365, picks: [21, 30, 50] };
export const clampDays = value => clamp(Math.round(Number(value)) || DAYS, OWN_DAYS.min, OWN_DAYS.max);
/** How many days this series lasts. */
export const seriesDays = (state = series()) => (state?.plan === "own" && state.days ? clampDays(state.days) : DAYS);
/** Every seventh day is a rest day, except the last day of the series. */
export const isRestDay = (day, state = series()) => day % 7 === 0 && day < seriesDays(state);
/** Day → week whose founder's note opens that day. */
export const NOTE_DAYS = { 1: 1, 8: 2, 15: 3 };

export const PLANS = {
  easy: [15, 15, 20, 20, 25, 25, 0, 25, 30, 30, 35, 35, 40, 0, 40, 40, 45, 45, 45, 45, 45],
  hard: [25, 30, 30, 35, 35, 40, 0, 40, 45, 45, 50, 50, 55, 0, 55, 55, 60, 60, 60, 60, 60],
};
/** Own goal: the focus time they pick each day, and the default reminder hour. */
export const OWN_MINUTES = { min: 5, max: 180, step: 5, first: 25 };
export const DEFAULT_REMIND = "20:00";
export const GOAL_MAX = 80;
const MAX_MINUTES = 180;

export const TITLE = L({ tr: "Sınırlarımı zorluyorum", en: "Pushing my limits", es: "Forzando mis límites" });
export const KICKER = L({ tr: "Kurucunun notundan", en: "From the founder's notes", es: "Con notas personales" });
export const SIGNATURE = L({ tr: "— Moda Gir kurucusu", en: "— Taped In founder", es: "— Quien creó Taped In" });

// One entry per day: the strategy that goes with it, today's push, and the question asked after the session.
export const PLAN = [
  { slug: "once-malzemeyi-topla-sonra-yola-cik",
    push: { tr: "Başlamadan her şeyi masaya topla; oturumda tarayıcı yok.", en: "Put everything on the desk before you start; no browser during the session.", es: "Reúne todo en la mesa antes de empezar; nada de navegador durante la sesión." } },
  { slug: "telefonun-sessiz-varligi-beyin-gocu-etkisi",
    push: { tr: "Telefon başka bir odada.", en: "Your phone stays in another room.", es: "El móvil se queda en otra habitación." },
    ask: { tr: "Telefon başka odadayken onu kaç kez aradın?", en: "How many times did you reach for your phone while it was in another room?", es: "¿Cuántas veces buscaste el móvil mientras estaba en otra habitación?" } },
  { slug: "dikkat-dagiticiya-20-saniye-engel-koy",
    push: { tr: "En çok açtığın uygulamaya 20 saniyelik bir engel koy.", en: "Put a 20-second barrier in front of the app you open most.", es: "Pon una barrera de 20 segundos a la app que más abres." },
    ask: { tr: "Engel koyduğun uygulamayı açmak istediğinde ne yaptın?", en: "What did you do when you wanted to open the app you blocked?", es: "¿Qué hiciste cuando quisiste abrir la app que bloqueaste?" } },
  { slug: "dunya-uyanmadan-once-basla-sessiz-sabah-blogu",
    push: { tr: "Telefonu açmadan önce günün en ağır işiyle başla.", en: "Start the day's hardest task before you open your phone.", es: "Empieza la tarea más difícil del día antes de abrir el móvil." },
    ask: { tr: "Bugün telefonu açmadan önce ne yaptın?", en: "What did you do today before opening your phone?", es: "¿Qué hiciste hoy antes de abrir el móvil?" } },
  { slug: "yeni-bir-uyaran-geldiginde-bes-dakika-bekle",
    push: { tr: "Aklına gelen “şuna bir bakayım”ı not et, 5 dakika beklet.", en: "Write down every “let me just check” and make it wait 5 minutes.", es: "Anota cada «voy a mirar un momento» y hazlo esperar 5 minutos." },
    ask: { tr: "Beklettiğin “şuna bir bakayım”lardan kaçı 5 dakika sonra hâlâ önemliydi?", en: "How many of those “let me just check”s still mattered 5 minutes later?", es: "¿Cuántos de esos «voy a mirar» seguían importando 5 minutos después?" } },
  { slug: "sureyi-sikistir-odagi-keskinlestir",
    push: { tr: "İşe dar bir süre ver ve o sürede bitir.", en: "Give the task a tight deadline and finish within it.", es: "Dale a la tarea un plazo corto y termínala dentro de él." },
    ask: { tr: "Dar süre seni hızlandırdı mı, yoksa sıkıştırdı mı?", en: "Did the tight deadline speed you up or squeeze you?", es: "¿El plazo corto te aceleró o te agobió?" } },
  { slug: "acik-donguleri-kapat-zeigarnik-etkisi",
    push: { tr: "Sayaç yok. Haftayı yaz: neyi aştım, nerede koptum, neyi değiştireceğim?", en: "No timer. Write up the week: what did I push past, where did I slip, what will I change?", es: "Sin temporizador. Escribe la semana: qué superé, dónde me solté, qué voy a cambiar." },
    ask: { tr: "Bu hafta neyi aştın, nerede koptun?", en: "What did you push past this week, and where did you slip?", es: "¿Qué superaste esta semana y dónde te soltaste?" } },
  { slug: "dikkat-kalintisini-temizle-ve-geri-don",
    push: { tr: "İki iş arasında 1 dakikalık geçiş ritüeli yap.", en: "Do a 1-minute transition ritual between two tasks.", es: "Haz un ritual de transición de 1 minuto entre dos tareas." } },
  { slug: "zihnini-kagida-aktararak-gorsel-hafizani-devreye-sok",
    push: { tr: "Başlamadan zihnindekileri kağıda boşalt.", en: "Empty your head onto paper before you start.", es: "Vacía tu cabeza en un papel antes de empezar." },
    ask: { tr: "Kağıda boşalttıklarından hangisi seni en çok meşgul ediyordu?", en: "Of what you put on paper, what was weighing on you most?", es: "De lo que pasaste al papel, ¿qué te ocupaba más la cabeza?" } },
  { slug: "zihnini-yoran-sesi-birak-isitsel-maskeleme",
    push: { tr: "Ortamın sesini sen seç: yağmur ya da sabit bir uğultu.", en: "Choose your sound: rain or a steady hum.", es: "Elige tu sonido: lluvia o un zumbido constante." },
    ask: { tr: "Hangi ses seni işin içinde tuttu?", en: "Which sound kept you in the work?", es: "¿Qué sonido te mantuvo en el trabajo?" } },
  { slug: "eger-o-zaman-tetikleyicisi-kur",
    push: { tr: "“Eğer … olursa, … yapacağım” cümleni kur.", en: "Write your “If …, then I will …” sentence.", es: "Escribe tu frase «Si …, entonces haré …»." },
    ask: { tr: "Bugün kurduğun “eğer… o zaman…” cümlesi işe yaradı mı?", en: "Did your “if… then…” sentence work today?", es: "¿Funcionó hoy tu frase «si… entonces…»?" } },
  { slug: "girdileri-kes-dusuncelerine-bosluk-ac-cevrimdisi-kurali",
    push: { tr: "Yarım gün haber ve sosyal medya yok.", en: "Half a day with no news and no social media.", es: "Medio día sin noticias ni redes sociales." },
    ask: { tr: "Yarım gün haber okumayınca aklına ne geldi?", en: "What came to mind during half a day without news?", es: "¿Qué se te ocurrió en medio día sin noticias?" } },
  { slug: "gorevi-degil-zamanini-takvime-muhurle-zaman-bloklama",
    push: { tr: "Oturumu takvimine saatiyle yaz ve o saatte başla.", en: "Put the session in your calendar with a time, and start at that time.", es: "Pon la sesión en tu calendario con hora y empieza a esa hora." },
    ask: { tr: "Takvimdeki saatine sadık kalabildin mi?", en: "Did you stick to the time in your calendar?", es: "¿Respetaste la hora de tu calendario?" } },
  { slug: "gozunu-uzaga-cevirerek-zihinsel-yorgunlugu-sifirla",
    push: { tr: "Sayaç yok. Uzağa bak, yürü; haftayı üç soruyla yaz.", en: "No timer. Look into the distance, take a walk; write up the week in three questions.", es: "Sin temporizador. Mira a lo lejos, camina; escribe la semana con tres preguntas." },
    ask: { tr: "İki haftada sınırın nereye taşındı?", en: "In two weeks, where has your limit moved?", es: "En dos semanas, ¿hasta dónde se movió tu límite?" } },
  { slug: "odagini-tek-bir-mekana-muhurle-baglama-bagli-bellek",
    push: { tr: "Oturum hep aynı yerde; orada başka iş yok.", en: "The session always happens in the same place, and nothing else happens there.", es: "La sesión siempre en el mismo lugar; allí no se hace nada más." } },
  { slug: "uc-dakikalik-tempolu-hareketle-odak-yakiti-pompala",
    push: { tr: "Ortada 3 dakika tempolu hareket, sonra devam.", en: "Halfway through, 3 minutes of brisk movement, then carry on.", es: "A mitad, 3 minutos de movimiento enérgico y sigue." },
    ask: { tr: "Hareket arasından sonra odağın nasıl döndü?", en: "How did your focus come back after the movement break?", es: "¿Cómo volvió tu foco después de moverte?" } },
  { slug: "nefesle-zihinsel-daginikligi-sifirla-fizyolojik-ic-cekis",
    push: { tr: "Başlamadan 60 saniye nefesle sıfırla.", en: "Reset with 60 seconds of breathing before you start.", es: "Antes de empezar, reinicia con 60 segundos de respiración." },
    ask: { tr: "Nefesten önce ve sonra zihnin nasıldı?", en: "How was your mind before and after the breathing?", es: "¿Cómo estaba tu mente antes y después de respirar?" } },
  { slug: "gelecekteki-kendini-simdiden-bagla-on-taahhut",
    push: { tr: "Yarınki oturumu bugünden birine söyle.", en: "Tell someone today about tomorrow's session.", es: "Cuéntale hoy a alguien tu sesión de mañana." },
    ask: { tr: "Yarınki oturumunu kime söyledin?", en: "Who did you tell about tomorrow's session?", es: "¿A quién le contaste tu sesión de mañana?" } },
  { slug: "sesli-dusunerek-zihnindeki-sisi-dagit",
    push: { tr: "Takıldığın yeri sesli anlat, sonra devam et.", en: "Explain out loud where you're stuck, then carry on.", es: "Explica en voz alta dónde te atascas y sigue." },
    ask: { tr: "Sesli anlatınca takıldığın yer çözüldü mü?", en: "Did explaining it out loud unstick you?", es: "¿Explicarlo en voz alta te desatascó?" } },
  { slug: "iyi-giderken-durma-teknigi",
    push: { tr: "İyi giderken dur; yarının ilk adımını yaz.", en: "Stop while it's going well; write down tomorrow's first step.", es: "Para cuando vaya bien; escribe el primer paso de mañana." },
    ask: { tr: "Yarının ilk adımı olarak ne yazdın?", en: "What did you write down as tomorrow's first step?", es: "¿Qué escribiste como primer paso de mañana?" } },
  { slug: "en-kuvvetli-aninda-hamle-yap",
    push: { tr: "Kendi rekorun: hazırlan, en kuvvetli saatinde başla.", en: "Your own record: prepare, and start at your strongest hour.", es: "Tu propio récord: prepárate y empieza en tu hora más fuerte." } },
];

/** Asked on the founder's note days, which have no question of their own. */
const GENERAL_ASK = { tr: "Bugün seni ne zorladı, neyi aştın?", en: "What pushed you today, and what did you get past?", es: "¿Qué te costó hoy y qué superaste?" };
/** Own limit: questions that fit any goal, one per work day of the week. */
const OWN_ASKS = [
  GENERAL_ASK,
  { tr: "Dikkatini en çok ne dağıttı?", en: "What distracted you most?", es: "¿Qué te distrajo más?" },
  { tr: "Başlamak ne kadar zor geldi?", en: "How hard was it to start?", es: "¿Cuánto te costó empezar?" },
  { tr: "En iyi odaklandığın an hangisiydi?", en: "When were you most focused?", es: "¿En qué momento tuviste más foco?" },
  { tr: "Yarın neyi farklı yaparsın?", en: "What would you do differently tomorrow?", es: "¿Qué harías distinto mañana?" },
  { tr: "Bugün kendinde ne fark ettin?", en: "What did you notice about yourself today?", es: "¿Qué notaste hoy en ti?" },
];
/** The plan entry of a day. An own series can outlast the plan: its rest days reuse days 7 and 14. */
export const planDay = (day, state = series()) =>
  (isRestDay(day, state) ? PLAN[day % 14 === 0 ? 13 : 6] : PLAN[(day - 1) % PLAN.length]);
export function askOf(day, state = series()) {
  if (isRestDay(day, state)) return L(PLAN[day === 14 ? 13 : 6].ask);
  if (state?.plan === "own") return L(OWN_ASKS[(day - 1) % 7] ?? GENERAL_ASK);
  return L(PLAN[day - 1].ask ?? GENERAL_ASK);
}
export const pushOf = (day, state = series()) => L(planDay(day, state).push);

// The founder's own words. Week notes open days 1, 8 and 15; the closing note is on the finish screen.
export const NOTES = {
  1: {
    title: { tr: "Küçük kendine bir söz ver.", en: "Make a promise to little you.", es: "Promételo a tu yo pequeño." },
    text: {
      tr: "Yaptığım şeylerden biri, 7 yaşındaki halime bir söz vermek. Ona baktığımda her gün “Sana sözüm var ve bu söz için uğraşıyorum” diyorum. Sen de küçük kendine verdiğin sözler için çabalamaktan vazgeçme.",
      en: "One thing I do is keep a promise to my 7-year-old self. Every day I look at that child and say, “I made you a promise, and I’m working for it.” Don’t give up on the promises you made to your younger self.",
      es: "Algo que hago es cumplir una promesa a mi yo de 7 años. Cada día miro a esa versión de mí y le digo: «Te hice una promesa y trabajo por ella». No dejes de luchar por las promesas que le hiciste a tu yo pequeño.",
    },
    go: { tr: "Sözü verdim, başlayalım", en: "Promise made. Let’s go.", es: "Promesa hecha. Vamos." },
  },
  2: {
    title: { tr: "Tek bir şansın var.", en: "You only get one shot.", es: "Solo tienes una oportunidad." },
    text: {
      tr: "Sadece bir şansın varken elinden gelen her şeyi yaparsın; başka şansın olduğunu düşünme. Hayata bir kere geldin ve bu hayat için elinden gelenden daha fazlasını yapmalısın.",
      en: "When you only have one chance, you do everything you can; don’t think you’ll get another. You came into this life once, and you should do more than your best for it.",
      es: "Cuando solo tienes una oportunidad, haces todo lo que puedes; no pienses que tendrás otra. Viniste a esta vida una sola vez y por ella deberías hacer más que lo mejor que puedas.",
    },
    go: { tr: "2. haftaya başla", en: "Start week 2", es: "Empezar la semana 2" },
  },
  3: {
    title: { tr: "Kaybetsen bile devam et.", en: "Even if you lose it, keep going.", es: "Aunque la pierdas, sigue." },
    text: {
      tr: "Başarı küçük bir adımla başladı ve katlanarak devam ediyor. “Motivasyonunu kaybetme” demeyeceğim; onu kaybetsen bile devam et.",
      en: "Success started with one small step and keeps compounding. I won’t tell you “don’t lose your motivation”; even if you lose it, keep going.",
      es: "El éxito empezó con un paso pequeño y sigue multiplicándose. No te diré «no pierdas la motivación»; aunque la pierdas, sigue.",
    },
    go: { tr: "3. haftaya başla", en: "Start week 3", es: "Empezar la semana 3" },
  },
};
export const CLOSING_NOTE = {
  tr: "Bu sadece bir başlangıçtı. Sınırlarını {n} gün zorlayabildiysen, seni daha fazlasını yapmaya davet ediyorum. Başardıysan bana kısa bir not yaz; bu beni çok mutlu eder.",
  en: "This was only the beginning. If you could push your limits for {n} days, I invite you to do even more. If you made it, write me a short note; it would make me very happy.",
  es: "Esto fue solo el comienzo. Si pudiste forzar tus límites durante {n} días, te invito a hacer aún más. Si lo lograste, escríbeme una nota breve; me hará muy feliz.",
};

// ---------------------------------------------------------------- state

/** The series in progress (or finished), or null. */
export const series = () => getState().series ?? null;

/**
 * Starts a new series. plan: "easy" | "hard" | "own"; own: { days, remindAt: "HH:MM" }.
 * State: { plan, day (the next day to do, from 1), bonus (minutes added to the next day),
 *          log: { [day]: { minutes, feel, answer, goal?, at } }, notesSeen: [week], pending, startedAt, doneAt }
 *   own only: days (length of the series), goal (the last one written; a new day starts with an empty box),
 *   goalDay (the day the goal was written for), missedDay (the day last answered "not yet"), minutes,
 *   mode ("timer": counts down from minutes | "stopwatch": counts up until "done"), remindAt.
 */
export function startSeries(plan, own = {}) {
  update(s => {
    s.series = { plan, day: 1, bonus: 0, log: {}, notesSeen: [], pending: null, startedAt: seriesNow(), doneAt: null };
    if (plan === "own") Object.assign(s.series, { days: clampDays(own.days), goal: "", goalDay: 0, minutes: OWN_MINUTES.first, mode: "timer", remindAt: validTime(own.remindAt) });
  });
  syncReminder();
}

const PAST_LIMIT = 1500;
/** The closed days of a series, as calendar entries: { day, days, plan, minutes, feel, answer, goal?, at }. */
const entriesOf = state => Object.entries(state?.log ?? {})
  .map(([day, entry]) => ({ ...entry, day: Number(day), days: seriesDays(state), plan: state.plan }));

/** Every closed day, of this series and the earlier ones. */
export const closedDays = () => [...getState().seriesPast, ...entriesOf(series())];

/** Ends the series. Its closed days stay in the calendar. */
export function resetSeries() {
  update(s => {
    s.seriesPast = [...s.seriesPast, ...entriesOf(s.series)].slice(-PAST_LIMIT);
    s.series = null;
  });
  cancelSeriesReminder();
}

const validTime = value => (/^([01]\d|2[0-3]):[0-5]\d$/.test(String(value)) ? String(value) : DEFAULT_REMIND);

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

/** Planned minutes of a day (0 on rest days), without the next-day bonus. */
export function plannedMinutes(day, state = series()) {
  if (!state || isRestDay(day, state)) return 0;
  if (state.plan === "own") return clamp(Number(state.minutes) || OWN_MINUTES.first, OWN_MINUTES.min, MAX_MINUTES);
  return (PLANS[state.plan] ?? PLANS.easy)[day - 1];
}

/** Today's target: the plan plus the bonus from "felt easy" yesterday. */
export function todayMinutes(state = series()) {
  if (!state) return 0;
  const base = plannedMinutes(state.day, state);
  if (state.plan === "own") return base;
  return base ? clamp(base + (state.bonus || 0), 1, MAX_MINUTES) : 0;
}

/** The previous work day's planned minutes, if lower than today's ("stay at N today"). */
export function easierMinutes(state = series()) {
  if (!state || state.plan === "own") return 0;
  for (let d = state.day - 1; d >= 1; d--) {
    const m = plannedMinutes(d, state);
    if (m) return m < todayMinutes(state) ? m : 0;
  }
  return 0;
}

export const planRange = state => {
  const list = PLANS[state.plan] ?? PLANS.easy;
  return [list[0], list[DAYS - 1]];
};

export const planName = state => L(
  state.plan === "own" ? { tr: "Kendi sınırım", en: "My own limit", es: "Mi propio límite" }
  : state.plan === "hard" ? { tr: "Zor plan", en: "Hard plan", es: "Plan difícil" }
  : { tr: "Kolay plan", en: "Easy plan", es: "Plan fácil" });

/** The founder's note that must be read before today's session, or null. */
export function noteDue(state = series()) {
  const week = state && !state.doneAt ? NOTE_DAYS[state.day] : null;
  return week && !state.notesSeen.includes(week) ? week : null;
}

export function markNoteSeen(week) {
  update(s => { if (s.series && !s.series.notesSeen.includes(week)) s.series.notesSeen.push(week); });
}

const dayKey = time => new Date(time).toDateString();

/** A day was already completed today: the next one waits for tomorrow. */
export function doneForToday(state = series()) {
  if (!state) return false;
  const last = state.log[state.day - 1];
  return Boolean(last && last.feel !== "missed" && dayKey(last.at) === dayKey(seriesNow()));
}

/** A finished series session waiting for "how did it feel?" (views/series.js afterView). */
export function setPending(result) {
  update(s => {
    if (!s.series || s.series.doneAt) return;
    s.series.pending = { day: result.series, minutes: result.focusedMinutes, completed: result.completed, at: result.endedAt };
  });
}

/** "I did it" without a timer: today waits for "how did it feel?" like a session, with no minutes. */
export function setDoneByHand() {
  update(s => {
    if (!s.series || s.series.doneAt) return;
    s.series.pending = { day: s.series.day, minutes: 0, byHand: true, at: seriesNow() };
  });
}

/** Takes back an "I did it" that was tapped too early. */
export function clearPending() {
  update(s => { if (s.series) s.series.pending = null; });
}

/**
 * Saves today's result. feel: "easy" | "hard" | "missed" (founder's plan), "done" (own limit) or "rest".
 * Own days count minutes only when a timer was used. "missed" keeps the same day;
 * "easy" adds 5 minutes to the next day only. Returns true when the series has just been finished.
 */
export function recordDay(feel, answer) {
  let finished = false;
  update(s => {
    const st = s.series;
    if (!st || st.doneAt) return;
    const day = st.day;
    const minutes = feel === "rest" ? 0 : (st.pending?.minutes ?? (st.plan === "own" ? 0 : todayMinutes(st)));
    st.pending = null;
    if (feel === "missed") {
      st.bonus = 0;
      return;
    }
    st.log[day] = { minutes, feel, answer: String(answer ?? "").slice(0, 600), at: seriesNow() };
    if (st.plan === "own" && feel !== "rest" && st.goal) st.log[day].goal = st.goal;
    st.bonus = feel === "easy" && st.plan !== "own" ? 5 : 0;
    if (day >= seriesDays(st)) { st.doneAt = seriesNow(); finished = true; } else st.day = day + 1;
  });
  syncReminder();
  return finished;
}

// ---------------------------------------------------------------- own goal

/** "Not yet": the day stays open and its goal waits. */
export function setMissed() {
  update(s => {
    if (!s.series) return;
    s.series.pending = null;
    s.series.missedDay = s.series.day;
  });
}

/** The optional note of a day that was just closed. */
export function setNote(day, text) {
  update(s => { if (s.series?.log[day]) s.series.log[day].answer = String(text).slice(0, 600); });
}

/** Saves today's goal and focus time (own plan), and moves the reminder to match. */
export function setGoal({ goal, minutes, mode, remindAt } = {}) {
  update(s => {
    const st = s.series;
    if (!st || st.plan !== "own") return;
    if (goal !== undefined) {
      st.goal = String(goal).replace(/\s+/g, " ").trim().slice(0, GOAL_MAX);
      st.goalDay = st.goal ? st.day : 0;
      st.missedDay = 0;
    }
    if (minutes !== undefined) st.minutes = clamp(Number(minutes) || OWN_MINUTES.first, OWN_MINUTES.min, OWN_MINUTES.max);
    if (mode !== undefined) st.mode = mode === "stopwatch" ? "stopwatch" : "timer";
    if (remindAt !== undefined) st.remindAt = validTime(remindAt);
  });
  return syncReminder();
}

/** Own plan: the goal of the day that is up next has been written. */
export const goalSet = (state = series()) => Boolean(state?.goal && state.goalDay === state.day);

/** When the goal reminder goes off next: today at the chosen hour, or tomorrow if that has passed or today is closed. */
export function reminderTime(state = series()) {
  if (!state || state.plan !== "own" || state.doneAt || !state.goal || isFilming()) return null;
  if (isRestDay(state.day, state)) return null;
  const [hour, minute] = validTime(state.remindAt).split(":").map(Number);
  const at = new Date(seriesNow());
  at.setHours(hour, minute, 0, 0);
  if (doneForToday(state) || at.getTime() <= seriesNow()) at.setDate(at.getDate() + 1);
  return at.getTime();
}

/** One local notification for the own goal, or none. Resolves like scheduleSeriesReminder (or "off"). */
export async function syncReminder(state = series()) {
  const at = reminderTime(state);
  if (!at) { await cancelSeriesReminder(); return "off"; }
  const written = goalSet(state);
  const title = (written
    ? L({ tr: "Gün {d} · hedefin seni bekliyor", en: "Day {d} · your goal is waiting", es: "Día {d} · tu meta te espera" })
    : L({ tr: "Gün {d} · bugün ne yapacaksın?", en: "Day {d} · what will you do today?", es: "Día {d} · ¿qué harás hoy?" })).replace("{d}", state.day);
  const body = written ? state.goal : L({ tr: "Hedefini yaz.", en: "Write your goal.", es: "Escribe tu meta." });
  return scheduleSeriesReminder(at, title, body);
}

/** Numbers for the finish screen. */
export function summary(state = series()) {
  const entries = Object.entries(state?.log ?? {}).map(([day, e]) => ({ day: Number(day), ...e }));
  const worked = entries.filter(e => e.minutes > 0).sort((a, b) => a.day - b.day);
  return {
    first: worked[0]?.minutes ?? 0,
    last: worked.at(-1)?.minutes ?? 0,
    total: worked.reduce((sum, e) => sum + e.minutes, 0),
    days: entries.length,
  };
}

// ---------------------------------------------------------------- the cassette with a handwritten label

/** The app's cassette photo with two turning reels and a label. `still`: the reels don't turn. */
export function tape({ top, bottom = "", still = false, className = "" }) {
  // Long labels get a smaller pen so they stay on the label.
  const fit = (text, room) => Math.min(1, room / Math.max(1, String(text).length)).toFixed(2);
  return html`
    <div class="stape${still ? " is-still" : ""} ${className}" role="img" aria-label="${bottom ? `${top} · ${bottom}` : top}"
      style="--fit-top:${fit(top, 14)};--fit-bottom:${fit(bottom, 28)}">
      <span class="stape-reel stape-reel-left"></span>
      <span class="stape-reel stape-reel-right"></span>
      <span class="stape-top" aria-hidden="true">${top}</span>
      ${bottom ? html`<span class="stape-bottom" aria-hidden="true">${bottom}</span>` : ""}
    </div>`;
}

/** One small bar per day: done (lime), today (orange), rest days thinner. Long series get one solid bar. */
export function progressBar(state = series()) {
  const days = seriesDays(state);
  if (days > 50) {
    const share = state?.doneAt ? 100 : ((state?.day ?? 1) - 1) / days * 100;
    return raw(`<span class="sbar is-line" aria-hidden="true"><i style="width:${share.toFixed(1)}%"></i></span>`);
  }
  const cells = [];
  for (let d = 1; d <= days; d++) {
    const done = Boolean(state?.log[d]);
    const today = state && !state.doneAt && d === state.day;
    cells.push(`<i class="${done ? "is-done" : ""}${today ? " is-today" : ""}${isRestDay(d, state) ? " is-rest" : ""}"></i>`);
  }
  return raw(`<span class="sbar${days > 31 ? " is-tight" : ""}" style="--days:${days}" aria-hidden="true">${cells.join("")}</span>`);
}
