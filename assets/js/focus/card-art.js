// Copy of app/src/card-art.js (written by build-web-pages.py, do not edit).
// Draws the 9:16 card of a finished session (story size): the time in seven-segment digits and the
// stretch of the day it filled. No app imports: the website's focus timer uses a copy (see segments.js).
import { drawSegments } from "./segments.js";

export const CARD_W = 1080;
export const CARD_H = 1920;
const PAD = 84;
/** Where the digits sit on the card, as parts of its size (the clock flies there from the lock screen). */
export const CARD_DIGITS = { left: PAD / CARD_W, top: 700 / CARD_H, width: (CARD_W - 2 * PAD) / CARD_W };

const LIME = "#bef264";
const DAY = 86_400_000;

/** Splits `text` into lines no wider than `width` in the current font. */
export function wrap(ctx, text, width) {
  const lines = [];
  for (const word of text.split(" ")) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && ctx.measureText(longer).width <= width) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

/** Fills the card with a photo under an even veil of `shade` (an rgba colour). False if it can't be loaded. */
export async function drawPhoto(ctx, src, shade) {
  // A photo from another address (the site fallback for photos this build lacks) would taint the canvas
  // and block saving the card, so the card is drawn without it.
  if (new URL(src, location.href).origin !== location.origin) return false;
  const image = new Image();
  image.src = src;
  try { await image.decode(); } catch { return false; }
  const scale = Math.max(CARD_W / image.naturalWidth, CARD_H / image.naturalHeight);
  const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
  ctx.drawImage(image, (CARD_W - width) / 2, (CARD_H - height) / 2, width, height);
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  return true;
}

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/** The three slanted tape bars and the name, centred on the line `y`. */
export function drawBrand(ctx, brand, left, y, display) {
  [[0, 46, "#fff"], [26, 70, "#fff"], [52, 92, LIME]].forEach(([x, h, color]) => {
    const top = y - h / 2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(left + x + h * 0.3, top);
    ctx.lineTo(left + x + h * 0.3 + 16, top);
    ctx.lineTo(left + x + 16, top + h);
    ctx.lineTo(left + x, top + h);
    ctx.fill();
  });
  ctx.fillStyle = "#fff";
  ctx.font = `700 64px ${display}`;
  ctx.fillText(brand, left + 116, y + 22);
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ clock: string, startedAt: number, endedAt: number, title?: string, photo?: string }} session
 *   `photo`: the place the session ran in, behind everything.
 * @param {{ brand: string, line: string, locale: string, display: string, sans: string }} look
 *   `line` sits under the digits; `display` and `sans` are font families.
 */
export async function drawCard(canvas, { clock, startedAt, endedAt, title, photo }, { brand, line, locale, display, sans }) {
  await Promise.all([document.fonts.load(`700 80px ${display}`), document.fonts.load(`600 40px ${sans}`)]).catch(() => {});

  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  const inner = CARD_W - 2 * PAD;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  const placed = photo ? await drawPhoto(ctx, photo, "rgba(8, 6, 15, .58)") : false;
  const soft = placed ? "#ece8f6" : "#b9b3cf";
  const rest = placed ? "rgba(255, 255, 255, .34)" : "#3a3746";
  ctx.textBaseline = "alphabetic";

  drawBrand(ctx, brand, PAD, 330, display);

  const digitsTop = CARD_DIGITS.top * CARD_H;
  const digitsHeight = drawSegments(ctx, clock, PAD, digitsTop, inner);
  ctx.font = `700 76px ${display}`;
  ctx.fillText(line, PAD, digitsTop + digitsHeight + 124);
  if (title) {
    ctx.fillStyle = soft;
    ctx.font = `600 42px ${sans}`;
    ctx.fillText(fitText(ctx, title, inner), PAD, digitsTop + digitsHeight + 196);
  }

  // The day as 48 half-hour marks; the ones this session touched are lime.
  const midnight = new Date(startedAt);
  midnight.setHours(0, 0, 0, 0);
  const at = ms => Math.min(1, Math.max(0, (ms - midnight.getTime()) / DAY));
  const first = Math.min(47, Math.floor(at(startedAt) * 48));
  const last = Math.max(first, Math.ceil(at(endedAt) * 48) - 1);
  const barTop = 1290;
  for (let i = 0; i < 48; i++) {
    const on = i >= first && i <= last;
    ctx.fillStyle = on ? LIME : rest;
    ctx.fillRect(PAD + (i * (inner - 10)) / 47, on ? barTop - 34 : barTop, 10, on ? 98 : 64);
  }
  const time = ms => new Date(ms).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  const from = time(startedAt), to = time(endedAt);
  ctx.fillStyle = "#fff";
  ctx.font = `600 42px ${sans}`;
  ctx.fillText(from === to ? from : `${from} – ${to}`, PAD, barTop + 136);
  ctx.fillStyle = soft;
  ctx.textAlign = "right";
  ctx.fillText(new Date(startedAt).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" }), CARD_W - PAD, barTop + 136);
  ctx.textAlign = "left";
}
