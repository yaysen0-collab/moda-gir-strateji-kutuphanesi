// "The week's tape": what was focused from Monday to Sunday, from the history on the device (timer.js).
// The card is drawn here, on the device, and shared with share-card.js.
import { BRAND, LOCALE, lang, t } from "./i18n.js";
import { cancelWeekNotice, scheduleWeekNotice } from "./device.js";
import { getState } from "./store.js";
import { FONTS } from "./share-card.js";
import { CARD_H, CARD_W, drawBrand, wrap } from "./card-art.js";
import cassetteUrl from "./assets/deck/cassette.webp";
import reelUrl from "./assets/deck/reel.webp";

const HISTORY_FULL = 200; // store.js keeps this many sessions; with a full list the oldest week may be cut short
const PAD = 84;
const INNER = CARD_W - 2 * PAD;
const LIME = "#bef264";
const SOFT = "#c9c4d8";

/** Midnight of the Monday `ago` weeks back (0: this week). */
function monday(ago, now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7 - ago * 7);
}
const plus = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const seconds = entry => entry.focusedSeconds ?? entry.focusedMinutes * 60;

/** @returns {{ ago, from: Date, to: Date, days: number[], minutes, sessions, activeDays, best }} minutes per day, Monday first */
export function weekOf(ago = 0, now = new Date()) {
  const from = monday(ago, now);
  const edges = Array.from({ length: 8 }, (_, i) => plus(from, i).getTime());
  const raw = Array(7).fill(0);
  let sessions = 0;
  for (const entry of getState().history) {
    const day = edges.findIndex((edge, i) => i < 7 && entry.endedAt >= edge && entry.endedAt < edges[i + 1]);
    if (day < 0 || seconds(entry) < 60) continue; // under a minute: opened and closed
    raw[day] += seconds(entry);
    sessions++;
  }
  const days = raw.map(s => Math.floor(s / 60));
  const top = Math.max(...days);
  return {
    ago, from, to: plus(from, 6), days, sessions,
    minutes: Math.floor(raw.reduce((a, b) => a + b, 0) / 60),
    activeDays: days.filter(Boolean).length,
    best: top ? days.indexOf(top) : -1,
  };
}

/** How many weeks back there is anything to show. */
export function oldestWeek(now = new Date()) {
  const { history } = getState();
  const last = history.at(-1);
  if (!last) return 0;
  let ago = 0;
  while (ago < 104 && monday(ago, now).getTime() > last.endedAt) ago++;
  return Math.max(0, history.length >= HISTORY_FULL ? ago - 1 : ago);
}

export function duration(minutes) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return !h ? t("{n} min", { n: m }) : m ? t("{h} hr {m} min", { h, m }) : t("{h} hr", { h });
}

/** For the axis: "30 min", "1.5 hr". */
const shortTime = minutes => (minutes < 60 ? t("{n} min", { n: minutes }) : t("{h} hr", { h: (minutes / 60).toLocaleString(LOCALE) }));

const dayName = date => {
  const name = date.toLocaleDateString(LOCALE, { weekday: "long" });
  return lang === "en" ? name : name.toLocaleLowerCase(LOCALE);
};
export const weekRange = week => {
  const part = date => date.toLocaleDateString(LOCALE, { day: "numeric", month: "long" });
  return `${part(week.from)} – ${part(week.to)}`;
};
export const bestDay = week => t("Most on {day}: {time}", { day: dayName(plus(week.from, week.best)), time: duration(week.days[week.best]) });
export const weekFacts = week => `${t("Sessions: {n}", { n: week.sessions })} · ${t("Days: {n} of 7", { n: week.activeDays })}`;

const picture = async src => {
  const image = new Image();
  image.src = src;
  try { await image.decode(); return image; } catch { return null; }
};

/** The 9:16 card: the tape with the week's dates on its label, the total and a bar for each day. */
export async function drawWeekCard(canvas, week) {
  const { display, sans } = FONTS;
  const marker = '"Permanent Marker", system-ui, sans-serif';
  const [cassette, reel] = await Promise.all([
    picture(cassetteUrl), picture(reelUrl),
    ...[`700 80px ${display}`, `600 40px ${sans}`, `400 50px ${marker}`].map(font => document.fonts.load(font).catch(() => {})),
  ]);
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#100e16";
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  ctx.textBaseline = "alphabetic";
  if (!cassette) drawBrand(ctx, BRAND, PAD, 250, display);

  // The tape (same proportions as the live one, styles/series.css .stape).
  const w = 800, h = w / 2, x = (CARD_W - w) / 2, y = 380;
  if (cassette) {
    const glow = ctx.createRadialGradient(CARD_W / 2, y + h / 2, 0, CARD_W / 2, y + h / 2, 640);
    glow.addColorStop(0, "#2d2740");
    glow.addColorStop(1, "#100e16");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
    drawBrand(ctx, BRAND, PAD, 250, display);
    ctx.drawImage(cassette, x, y, w, h);
    if (reel) for (const left of [.2521, .6299]) ctx.drawImage(reel, x + w * left, y + h * .353, w * .1167, w * .1167);
    const short = date => date.toLocaleDateString(LOCALE, { day: "2-digit", month: "2-digit" }); // digits: the pen font has no ş, ğ
    ctx.fillStyle = "#1f1a14";
    ctx.textAlign = "center";
    ctx.font = `400 52px ${marker}`;
    ctx.fillText(`${short(week.from)} – ${short(week.to)}`, CARD_W / 2, y + h * .125 + 50);
    ctx.textAlign = "left";
  }

  if (week.sample) {
    ctx.font = `700 38px ${sans}`;
    const text = t("Example"), width = ctx.measureText(text).width + 56;
    ctx.fillStyle = "#fff";
    ctx.fillRect(CARD_W - PAD - width, 212, width, 68);
    ctx.fillStyle = "#100e16";
    ctx.fillText(text, CARD_W - PAD - width + 28, 259);
  }

  ctx.fillStyle = LIME;
  ctx.font = `700 50px ${sans}`;
  ctx.fillText(t("My week in focus"), PAD, 940);
  ctx.fillStyle = "#fff";
  const total = duration(week.minutes);
  ctx.font = `700 170px ${display}`;
  const size = Math.min(170, 170 * INNER / ctx.measureText(total).width);
  ctx.font = `700 ${size}px ${display}`;
  ctx.fillText(total, PAD - 6, 1104);

  // The chart: time on the left, one bar a day; the longest day is lime and carries its time.
  const base = 1486, tall = 250, axis = 118, left = PAD + axis, gap = 24, bar = (INNER - axis - gap * 6) / 7;
  const longest = Math.max(...week.days, 1);
  const step = [5, 10, 15, 30, 60, 90, 120, 180, 240, 360].find(n => longest / n <= 3) ?? 480;
  const ceiling = Math.ceil(longest / step) * step;
  ctx.font = `600 30px ${sans}`;
  for (let mark = 0; mark <= ceiling; mark += step) {
    const y = base - mark / ceiling * tall;
    ctx.fillStyle = mark ? "#ffffff24" : "#ffffff66";
    ctx.fillRect(left, y - 1, INNER - axis, 2);
    ctx.fillStyle = SOFT;
    ctx.fillText(mark ? shortTime(mark) : "0", PAD, y + 10);
  }
  ctx.textAlign = "center";
  week.days.forEach((minutes, i) => {
    const x = left + i * (bar + gap), middle = x + bar / 2;
    const height = minutes / ceiling * tall;
    ctx.fillStyle = i === week.best ? LIME : "#efeaf8";
    if (minutes) {
      const r = Math.min(12, height);
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.lineTo(x, base - height + r);
      ctx.quadraticCurveTo(x, base - height, x + r, base - height);
      ctx.lineTo(x + bar - r, base - height);
      ctx.quadraticCurveTo(x + bar, base - height, x + bar, base - height + r);
      ctx.lineTo(x + bar, base);
      ctx.fill();
    }
    if (i === week.best) {
      ctx.font = `700 32px ${sans}`;
      const half = ctx.measureText(duration(minutes)).width / 2;
      ctx.fillText(duration(minutes), Math.min(Math.max(middle, left + half), CARD_W - PAD - half), base - height - 18);
    }
    ctx.fillStyle = i === week.best ? LIME : SOFT;
    ctx.font = `600 34px ${sans}`;
    ctx.fillText(plus(week.from, i).toLocaleDateString(LOCALE, { weekday: "short" }), middle, base + 52);
  });
  ctx.textAlign = "left";

  ctx.fillStyle = "#fff";
  ctx.font = `700 48px ${display}`;
  wrap(ctx, bestDay(week), INNER).slice(0, 2).forEach((line, i) => ctx.fillText(line, PAD, 1640 + i * 56));
  ctx.fillStyle = SOFT;
  ctx.font = `600 38px ${sans}`;
  ctx.fillText(weekFacts(week), PAD, 1768);
  ctx.textAlign = "right";
  ctx.fillText("modagir.app", CARD_W - PAD, 1768);
  ctx.textAlign = "left";
}

/** The home card's line. Monday still offers the finished week until this one has something on it. */
export function weekDoor(now = new Date()) {
  const week = weekOf(0, now);
  const day = now.getDay();
  if (week.minutes) return { href: "#/kaset", text: day === 0 ? t("Ready · {time}", { time: duration(week.minutes) }) : t("This week {time}", { time: duration(week.minutes) }) };
  const last = weekOf(1, now);
  if (day === 1 && last.minutes) return { href: "#/kaset/1", text: t("Last week's is ready · {time}", { time: duration(last.minutes) }) };
  return { href: "#/kaset", text: t("Starts with your first session") };
}

// ---------------------------------------------------------------- Sunday evening notice
const NOTICE_HOUR = 19;
const stamp = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, "0")).join("-");

/** The notice for this week, or null: switched off, nothing recorded yet, or Sunday evening has passed. */
export function weekNotice(now = new Date()) {
  const week = weekOf(0, now);
  const at = new Date(week.to.getFullYear(), week.to.getMonth(), week.to.getDate(), NOTICE_HOUR);
  if (!getState().settings.weekNotice || !week.minutes || now >= at) return null;
  return {
    at, title: t("The week's tape is ready"),
    body: t("You focused for {time} this week. Come and see your tape.", { time: duration(week.minutes) }),
    route: `/kaset/${stamp(week.from)}`, // the week itself, so a tap on Monday still opens it
  };
}

/** Keeps the scheduled notice in step with the week: at launch, after a session, when switched on or off. */
export function syncWeekNotice() {
  const notice = weekNotice();
  return notice ? scheduleWeekNotice(notice.at, notice.title, notice.body, notice.route) : cancelWeekNotice();
}

/** How many weeks ago the week starting on "YYYY-MM-DD" was. */
export function weeksSince(text, now = new Date()) {
  const [y, m, d] = text.split("-").map(Number);
  return Math.max(0, Math.round((monday(0, now) - monday(0, new Date(y, m - 1, d))) / 604_800_000));
}

/** A made-up week, shown as an example until the person has their own. */
export function sampleWeek(now = new Date()) {
  const days = [25, 70, 45, 0, 95, 50, 30];
  const from = monday(0, now);
  return { ago: 0, sample: true, from, to: plus(from, 6), days, sessions: 9, minutes: days.reduce((a, b) => a + b, 0), activeDays: 6, best: 4 };
}
