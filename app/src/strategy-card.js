// The 9:16 picture of a strategy the user has tried: its photo, its name and the day. Drawn on the
// device; shared with share-card.js.
import { BRAND, LOCALE, t } from "./i18n.js";
import { CATEGORIES } from "./content.js";
import { categoryColor } from "./art.js";
import { FONTS } from "./share-card.js";
import { CARD_H, CARD_W, drawBrand, drawPhoto, wrap } from "./card-art.js";

const PAD = 84;
const INNER = CARD_W - 2 * PAD;
const FLOOR = 1600; // the title's last line; it grows upwards from here

/** @param {HTMLCanvasElement} canvas @param {object} item the strategy @param {number} at when it was tried */
export async function drawStrategyCard(canvas, item, at) {
  const { display, sans } = FONTS;
  await Promise.all([document.fonts.load(`700 80px ${display}`), document.fonts.load(`600 40px ${sans}`)]).catch(() => {});
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#1c1539";
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  // A long title gets smaller type, never more than five lines.
  let size = 104, lines;
  for (; ; size -= 8) {
    ctx.font = `700 ${size}px ${display}`;
    lines = wrap(ctx, item.title, INNER);
    if (size <= 56 || (lines.length <= 5 && lines.every(line => ctx.measureText(line).width <= INNER))) break;
  }
  const step = size * 1.08;
  const top = FLOOR - (lines.length - 1) * step;

  // The photo, darkened under the name and from the first line of text down.
  if (item.photoUrl && await drawPhoto(ctx, item.photoUrl, "rgba(20, 14, 42, .22)")) {
    const from = (top - size - 110) / CARD_H;
    const veil = ctx.createLinearGradient(0, 0, 0, CARD_H);
    [[0, .62], [.22, .08], [Math.max(.24, from - .2), .1], [from, .72], [from + .16, .9], [1, .96]].forEach(([stop, alpha]) => veil.addColorStop(stop, `rgba(20, 14, 42, ${alpha})`));
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, CARD_W, CARD_H);
  }
  ctx.textBaseline = "alphabetic";
  drawBrand(ctx, BRAND, PAD, 280, display);

  ctx.fillStyle = "#fff";
  ctx.font = `700 ${size}px ${display}`;
  lines.forEach((line, i) => ctx.fillText(line, PAD, top + i * step));

  ctx.fillStyle = "#bef264";
  ctx.font = `700 54px ${sans}`;
  ctx.fillText(t("Bu stratejiyi denedim."), PAD, top - size - 34);

  ctx.font = `600 40px ${sans}`;
  ctx.fillStyle = categoryColor(item.category);
  ctx.fillText(CATEGORIES[item.category] ?? "", PAD, 1704);
  ctx.fillStyle = "#e7e3ff";
  ctx.fillText(new Date(at).toLocaleDateString(LOCALE, { day: "numeric", month: "long", year: "numeric" }), PAD, 1768);
  ctx.textAlign = "right";
  ctx.fillText("modagir.app", CARD_W - PAD, 1768);
  ctx.textAlign = "left";
}
