// The 9:16 picture of a finished rhythm exercise: the watch dial filled up to the match rate, the tape
// with every sound caught or missed, and the numbers. Drawn on the device; shared with share-card.js.
import { BRAND, LOCALE, t } from "./i18n.js";
import { FONTS } from "./share-card.js";
import { CARD_H, CARD_W, drawBrand } from "./card-art.js";
import { REGULAR, TOTAL } from "./tactile-beat.js";

const LIME = "#bef264";
const MISS = "#fdba74";
const SOFT = "#cfc8f5";
const PAD = 84;
const INNER = CARD_W - 2 * PAD;

/** Splits `text` into lines no wider than `width` in the current font. */
function wrap(ctx, text, width) {
  const lines = [];
  for (const word of text.split(" ")) {
    const longer = lines.length ? `${lines.at(-1)} ${word}` : word;
    if (lines.length && ctx.measureText(longer).width <= width) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ beats: number[], caught: Set<number>, percent: number, hits: number, total: number, reaction: number | null, at: number }} result
 *   `reaction`: average in ms, or null when it couldn't be measured (Bluetooth delay, nothing caught).
 */
export async function drawBeatCard(canvas, { beats, caught, percent, hits, total, reaction, at }) {
  const { display, sans } = FONTS;
  await Promise.all([document.fonts.load(`700 80px ${display}`), document.fonts.load(`600 40px ${sans}`)]).catch(() => {});
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  const cx = CARD_W / 2, cy = 760, radius = 310;

  ctx.fillStyle = "#1c1539";
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 820);
  glow.addColorStop(0, "#3a2a70");
  glow.addColorStop(1, "#1c1539");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  drawBrand(ctx, BRAND, PAD, 280, display);

  // The dial of the exercise: one mark a second, lit up to the match rate.
  const lit = Math.round(percent / 100 * TOTAL);
  ctx.lineCap = "round";
  ctx.lineWidth = 9;
  for (let i = 0; i < TOTAL; i++) {
    const angle = i / TOTAL * 2 * Math.PI - Math.PI / 2;
    const inside = radius - (i % 5 ? 30 : 48);
    ctx.strokeStyle = i < lit ? LIME : "#ffffff33";
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.lineTo(cx + Math.cos(angle) * inside, cy + Math.sin(angle) * inside);
    ctx.stroke();
  }
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  ctx.fillStyle = LIME;
  ctx.font = `700 190px ${display}`;
  const score = t("%{n}", { n: percent });
  const size = Math.min(190, 190 * 420 / ctx.measureText(score).width); // "100%" stays clear of the dial
  ctx.font = `700 ${size}px ${display}`;
  ctx.fillText(score, cx, cy + 42);
  ctx.fillStyle = "#fff";
  ctx.font = `600 46px ${sans}`;
  ctx.fillText(t("Eşleşme"), cx, cy + 122);
  ctx.textAlign = "left";

  ctx.font = `700 70px ${display}`;
  const lines = wrap(ctx, t("45 saniye boyunca sesi takip ettim."), INNER);
  lines.forEach((line, i) => ctx.fillText(line, PAD, 1226 + i * 80));

  // The tape: every sound in its place, tall when caught; the small notch is where the rhythm breaks.
  const tapeBase = 1500;
  ctx.fillStyle = "#ffffff40";
  ctx.fillRect(PAD, tapeBase + 10, INNER, 2);
  ctx.fillRect(PAD + INNER * (REGULAR - 0.5) / TOTAL, tapeBase, 2, 22);
  for (const beat of beats) {
    const hit = caught.has(beat);
    const height = hit ? 92 : 22;
    ctx.fillStyle = hit ? LIME : MISS;
    ctx.fillRect(PAD + beat / TOTAL * (INNER - 9), tapeBase - height, 9, height);
  }

  const facts = [[`${hits} / ${total}`, t("ses yakalandı")]];
  if (reaction != null) facts.push([`${reaction} ms`, t("ortalama tepki süresi")]);
  facts.forEach(([value, label], i) => {
    const x = PAD + i * INNER * 0.44;
    ctx.fillStyle = "#fff";
    ctx.font = `700 62px ${display}`;
    ctx.fillText(value, x, 1608);
    ctx.fillStyle = SOFT;
    ctx.font = `600 36px ${sans}`;
    ctx.fillText(label, x, 1660);
  });

  ctx.font = `600 36px ${sans}`;
  ctx.fillText(new Date(at).toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric" }), PAD, 1760);
  ctx.textAlign = "right";
  ctx.fillText("modagir.app", CARD_W - PAD, 1760);
  ctx.textAlign = "left";
}
