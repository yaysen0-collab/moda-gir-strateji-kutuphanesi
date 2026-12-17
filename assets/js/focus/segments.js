// Copy of app/src/segments.js (written by build-web-pages.py, do not edit).
// The seven-segment digits of the app's clocks ("24:59", "00:04:09"): slightly slanted, white on black.
// One set of shapes for two uses: live SVG digits (the lock screen) and canvas (the share card).
// No imports: build-web-pages.py copies this file and card-art.js to the website's focus timer
// (assets/js/focus/), so the two never drift apart.

// One digit cell, before the slant. T: bar thickness, G: the gap between bars.
const W = 70, H = 114, T = 16, G = 1.8;
const STEP = W + 14;      // digit to digit
const COLON = T + 18;     // the room a colon takes
const SLANT = 0.13;       // sideways shift per unit of height
const M = H / 2, t2 = T / 2;

const BARS = {
  a: [[G, 0], [W - G, 0], [W - T - G, T], [T + G, T]],
  b: [[W, G], [W, M - G], [W - t2, M - G], [W - T, M - t2 - G], [W - T, T + G]],
  c: [[W, M + G], [W, H - G], [W - T, H - T - G], [W - T, M + t2 + G], [W - t2, M + G]],
  d: [[T + G, H - T], [W - T - G, H - T], [W - G, H], [G, H]],
  e: [[0, M + G], [t2, M + G], [T, M + t2 + G], [T, H - T - G], [0, H - G]],
  f: [[0, G], [T, T + G], [T, M - t2 - G], [t2, M - G], [0, M - G]],
  g: [[t2 + G, M], [T + G, M - t2], [W - T - G, M - t2], [W - t2 - G, M], [W - T - G, M + t2], [T + G, M + t2]],
};
const LIT = ["abcdef", "bc", "abdeg", "abcdg", "bcfg", "acdfg", "acdefg", "abc", "abcdefg", "abcdfg"];
const dot = y => [[0, y], [T, y], [T, y + T], [0, y + T]];
const DOTS = [dot(H * 0.24), dot(H * 0.62)];

const path = (points, x) =>
  `M${points.map(([px, py]) => `${(x + px + (H - py) * SLANT).toFixed(2)} ${py.toFixed(2)}`).join("L")}Z`;

/** Places "06:32:02" on one line: every bar with its outline and whether it is lit. */
function layout(text) {
  const bars = [];
  let x = 0;
  for (const char of text) {
    if (char === ":") {
      DOTS.forEach(points => bars.push({ d: path(points, x), lit: true, dot: true }));
      x += COLON;
    } else {
      for (const [name, points] of Object.entries(BARS)) bars.push({ d: path(points, x), lit: LIT[char].includes(name) });
      x += STEP;
    }
  }
  return { bars, width: x - (STEP - W) + H * SLANT, height: H };
}

/** The digits as SVG markup that fills its box; a screen reader gets the text from the element beside it. */
export function segmentClock(text) {
  const { bars, width, height } = layout(text);
  return `<svg class="segments" viewBox="0 0 ${width.toFixed(1)} ${height}" aria-hidden="true" focusable="false">${
    bars.map(bar => `<path d="${bar.d}"${bar.lit ? ' class="is-on"' : ""}/>`).join("")}</svg>`;
}

/** Shows another time of the same length: only the bars that change are touched, so CSS can fade them. */
export function paintSegments(svg, text) {
  const paths = svg.children;
  layout(text).bars.forEach((bar, i) => paths[i]?.classList.toggle("is-on", bar.lit));
}

/** The digits inside `box`: drawn again when the number of digits changes, else only repainted. */
export function showSegments(box, text) {
  const svg = box.firstElementChild;
  if (svg?.children.length === layout(text).bars.length) paintSegments(svg, text);
  else box.innerHTML = segmentClock(text);
}

/** Draws the digits on a canvas, `width` wide with the top left corner at x, y. Returns their height. */
export function drawSegments(ctx, text, x, y, width) {
  const { bars, width: own, height } = layout(text);
  const scale = width / own;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  bars.forEach(bar => { if (bar.lit) ctx.fill(new Path2D(bar.d)); });
  ctx.restore();
  return height * scale;
}
