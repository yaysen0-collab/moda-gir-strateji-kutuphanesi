// Günlük Başlama Tetikleyicisi: an optional, quiet external trigger. At the chosen time
// (morning or noon) one local notification arrives with one of three intention messages;
// tapping it opens that strategy straight at its "04 Dene" section.
import { DAILY_DAYS, cancelDailyTriggers, isNative, scheduleDailyTriggers } from "./device.js";
import { getState, update } from "./store.js";

export const TRIGGER_TIMES = [
  { id: "sabah", label: "Sabah", time: "09:00" },
  { id: "ogle", label: "Öğle", time: "13:00" },
];

export const TRIGGER_MESSAGES = [
  {
    slug: "iyi-giderken-durma-teknigi",
    body: "Masaya oturdun ama elin hâlâ telefonda mı? Bugün sadece 5 dakikalık 'İyi Giderken Dur' stratejisini dene.",
  },
  {
    slug: "acik-donguleri-kapat-zeigarnik-etkisi",
    body: "Kafanda 10 farklı iş mi dönüyor? Başlamadan önce Zeigarnik kartıyla zihnini 2 dakikada boşalt.",
  },
  {
    slug: "90-dakika-calis-20-dakika-dinlendir",
    body: "Bugün zor bir işin varsa, öğleden sonraya bırakma; karar pilin doluyken ilk 90 dakikayı kilitle.",
  },
];

export const triggerSettings = () => getState().settings.dailyTrigger;

/** The next DAILY_DAYS reminders at `time`, cycling through the three messages day by day. */
function plan(time) {
  const [hours, minutes] = time.split(":").map(Number);
  const first = new Date();
  first.setHours(hours, minutes, 0, 0);
  if (first <= new Date()) first.setDate(first.getDate() + 1);
  const dayNumber = date => Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return Array.from({ length: DAILY_DAYS }, (_, i) => {
    const at = new Date(first);
    at.setDate(first.getDate() + i);
    const message = TRIGGER_MESSAGES[dayNumber(at) % TRIGGER_MESSAGES.length];
    return { at, title: "Günlük başlama tetikleyicisi", body: message.body, route: `/strateji/${message.slug}/4` };
  });
}

function timeOf(slot) {
  return (TRIGGER_TIMES.find(t => t.id === slot) ?? TRIGGER_TIMES[0]).time;
}

/**
 * Saves the setting and (re)schedules. Resolves to the saved setting; turning it on
 * without notification permission switches it back off and resolves with `denied: true`.
 */
export async function setDailyTrigger(change) {
  const next = { ...triggerSettings(), ...change };
  update(s => { s.settings.dailyTrigger = next; });
  if (!next.on) {
    await cancelDailyTriggers();
    return { ...next, denied: false };
  }
  if (!isNative) return { ...next, denied: false };
  const ok = await scheduleDailyTriggers(plan(timeOf(next.slot)));
  if (!ok) {
    update(s => { s.settings.dailyTrigger = { ...next, on: false }; });
    return { ...next, on: false, denied: true };
  }
  return { ...next, denied: false };
}

/** On launch: tops the queue back up to DAILY_DAYS days ahead, without prompting. */
export function refreshDailyTrigger() {
  const settings = triggerSettings();
  if (!isNative || !settings.on) return;
  scheduleDailyTriggers(plan(timeOf(settings.slot)), { ask: false });
}
