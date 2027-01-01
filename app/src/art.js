// Minimal vector art for cards: one line icon per category, and a few
// analogue patterns (cassette reels, tape waveform, rings, stripes, dot grid).
// Everything is inline SVG: crisp at any size, no image downloads, painted once.
import { html, raw } from "./html.js";

const ICONS = {
  // categories
  "odaklanma": '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  "karar-verme": '<path d="M12 21v-6.5M12 14.5 6.5 9M12 14.5 17.5 9M6.5 9V4.5M6.5 4.5 4 7M6.5 4.5 9 7M17.5 9V4.5M17.5 4.5 15 7M17.5 4.5 20 7"/>',
  "ogrenme": '<path d="M3 5.5c3-1.2 6-1 9 1.2 3-2.2 6-2.4 9-1.2v13c-3-1.2-6-1-9 1.2-3-2.2-6-2.4-9-1.2z"/><path d="M12 6.7v13.2"/>',
  "zaman-yonetimi": '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.2 2.2"/>',
  "disiplin": '<rect x="2.5" y="8.5" width="11" height="7" rx="3.5"/><rect x="10.5" y="8.5" width="11" height="7" rx="3.5"/>',
  "yaraticilik": '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
  // article kinds
  "hikaye": '<path d="M4 5.5h16v10H10l-4.5 4v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  // ui
  "cassette": '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="8.5" cy="11.5" r="2"/><circle cx="15.5" cy="11.5" r="2"/><path d="M10.5 11.5h3M7 18l1.5-3h7L17 18"/>',
  "play": '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
  "arrow": '<path d="M5 12h14M13 6l6 6-6 6"/>',
  "moon": '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  "shuffle": '<path d="M3 7h3.5c2 0 3.2.9 4.3 2.6l2.4 3.8c1.1 1.7 2.3 2.6 4.3 2.6H21M3 17h3.5c1.3 0 2.2-.4 3-1.1M13.5 8.1c.8-.7 1.7-1.1 3-1.1H21M18 4l3 3-3 3M18 14l3 3-3 3"/>',
  "lock": '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14.5v2"/>',
  "clock": '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  "view-list": '<rect x="4" y="5" width="16" height="5.5" rx="1.6"/><rect x="4" y="13.5" width="16" height="5.5" rx="1.6"/>',
  "view-grid": '<rect x="4" y="4" width="7" height="7" rx="1.6"/><rect x="13" y="4" width="7" height="7" rx="1.6"/><rect x="4" y="13" width="7" height="7" rx="1.6"/><rect x="13" y="13" width="7" height="7" rx="1.6"/>',
  "info": '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>',
  "home": '<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h12V9.5M10 20v-5.5h4V20"/>',
  "heart": '<path d="M12 20.3 4.4 12.9a4.9 4.9 0 0 1 0-7 4.9 4.9 0 0 1 7 0l.6.7.6-.7a4.9 4.9 0 0 1 7 0 4.9 4.9 0 0 1 0 7z"/>',
  "week": '<path d="M4 20V13M9.3 20V6M14.7 20V10M20 20V4"/>',
  "download": '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  "listen": '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13.5" width="4.5" height="6.5" rx="2"/><rect x="16.5" y="13.5" width="4.5" height="6.5" rx="2"/>',
  "bell": '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
};

export function icon(name, className = "icon") {
  return raw(`<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] ?? ICONS.cassette}</svg>`);
}

// Decorative backgrounds, drawn in currentColor so each card tints them.
const PATTERNS = {
  reels: '<g fill="none" stroke-width="1.6"><circle cx="70" cy="60" r="34"/><circle cx="70" cy="60" r="14"/><circle cx="170" cy="60" r="34"/><circle cx="170" cy="60" r="14"/><path d="M70 26h100M70 94h100"/>'
    + '<path d="M70 46v-6M70 74v6M56 60h-6M84 60h6M170 46v-6M170 74v6M156 60h-6M184 60h6"/></g>',
  wave: '<path fill="none" stroke-width="1.6" d="M0 60 Q 15 20 30 60 T 60 60 T 90 60 T 120 60 T 150 60 T 180 60 T 210 60 T 240 60"/>'
    + '<path fill="none" stroke-width="1.6" opacity=".55" d="M0 78 Q 15 48 30 78 T 60 78 T 90 78 T 120 78 T 150 78 T 180 78 T 210 78 T 240 78"/>'
    + '<path fill="none" stroke-width="1.6" opacity=".3" d="M0 96 Q 15 76 30 96 T 60 96 T 90 96 T 120 96 T 150 96 T 180 96 T 210 96 T 240 96"/>',
  rings: '<g fill="none" stroke-width="1.6"><circle cx="210" cy="10" r="30"/><circle cx="210" cy="10" r="52"/><circle cx="210" cy="10" r="74"/><circle cx="210" cy="10" r="96"/></g>',
  stripes: '<g stroke-width="10" opacity=".7"><path d="M120 130 250 0M150 130 280 0M180 130 310 0M90 130 220 0"/></g>',
  dots: '<g>' + Array.from({ length: 6 }, (_, r) => Array.from({ length: 10 }, (_, c) =>
    `<circle cx="${130 + c * 12}" cy="${14 + r * 12}" r="1.8"/>`).join("")).join("") + '</g>',
};

export function pattern(name, className = "pattern") {
  return raw(`<svg class="${className}" viewBox="0 0 240 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="currentColor" stroke="currentColor">${PATTERNS[name] ?? PATTERNS.wave}</svg>`);
}

// ---------------------------------------------------------------- covers
// Cassette-label covers: a ruled label header, a tape-counter tick strip and one geometric
// motif per theme. One small inline SVG, tinted with currentColor; no images, no animation.
const TICKS = Array.from({ length: 20 }, (_, i) =>
  `<path d="M${122 + i * 6} ${i % 5 ? 106 : 101}V110"/>`).join("");
// The header rules run past the viewBox so a "meet"-fitted cover still spans its whole label.
const LABEL = `<path d="M-1000 9H1240" stroke-width="2.4" opacity=".5"/><path d="M-1000 15H1240" opacity=".3"/><g opacity=".45">${TICKS}</g>`;

const MOTIFS = {
  // One centre: rings narrowing to a single point.
  dikkat: '<circle cx="176" cy="58" r="36" stroke-dasharray="1.5 5"/><circle cx="176" cy="58" r="25"/>'
    + '<circle cx="176" cy="58" r="13"/><circle cx="176" cy="58" r="4" fill="currentColor"/>',
  // A small first step, then the next: a staircase ending in a play mark.
  baslama: '<path d="M126 88h20V74h20V60h20V46h20"/><path d="M212 34v24l17-12z" fill="currentColor" stroke="none"/>'
    + '<circle cx="126" cy="88" r="3.2" fill="currentColor"/>',
  // Material gathered first: a stack of index cards.
  hazirlik: '<rect x="150" y="24" width="68" height="44" rx="4" opacity=".45"/><rect x="142" y="32" width="68" height="44" rx="4" opacity=".7"/>'
    + '<rect x="134" y="40" width="68" height="44" rx="4"/><path d="M144 54h40M144 63h48M144 72h28"/>',
  // The mind's rhythm: three tape waves.
  zihin: '<path d="M110 50 Q 125 26 140 50 T 170 50 T 200 50 T 230 50 T 260 50"/>'
    + '<path opacity=".6" d="M110 66 Q 125 48 140 66 T 170 66 T 200 66 T 230 66 T 260 66"/>'
    + '<path opacity=".35" d="M110 82 Q 125 70 140 82 T 170 82 T 200 82 T 230 82 T 260 82"/>',
  // A week laid out in blocks, one of them claimed.
  planlama: Array.from({ length: 15 }, (_, i) => {
    const x = 128 + (i % 5) * 20, y = 30 + Math.floor(i / 5) * 20;
    return `<rect x="${x}" y="${y}" width="14" height="14" rx="3"${i === 7 ? ' fill="currentColor"' : i === 8 ? ' opacity=".55"' : ""}/>`;
  }).join(""),
};

const THEME_BY_CATEGORY = {
  "odaklanma": "dikkat", "disiplin": "baslama", "zaman-yonetimi": "planlama",
  "karar-verme": "hazirlik", "ogrenme": "zihin", "yaraticilik": "zihin",
};

/** The cover style of a strategy: its own `theme`, or one derived from its category. */
export const themeOf = item => item.theme ?? THEME_BY_CATEGORY[item.category] ?? "dikkat";

/** `fit`: SVG preserveAspectRatio; the motif sits on the right, so wide labels use "xMaxYMid meet". */
export function cover(theme, className = "cover-art", fit = "xMidYMid slice") {
  return raw(`<svg class="${className}" viewBox="0 0 240 120" preserveAspectRatio="${fit}" aria-hidden="true"`
    + ` fill="none" stroke="currentColor" stroke-width="1.8">${LABEL}${MOTIFS[theme] ?? MOTIFS.dikkat}</svg>`);
}

// ---------------------------------------------------------------- signature colours
// Each strategy carries its own vivid accent (content: accentColor). Covers are a CSS gradient
// from a deep shade of it (where the white type sits) to the full colour (where the motif sits),
// so white text stays readable even on orange and gold.
const THEME_ACCENT = { dikkat: "#2563EB", baslama: "#F97316", hazirlik: "#B91C1C", zihin: "#7C3AED", planlama: "#0D9488" };

// Only a plain #RRGGBB colour is trusted from content; it lands in a style attribute and shade() parses it.
const HEX_COLOUR = /^#[0-9a-f]{6}$/i;

export const accentOf = item =>
  (typeof item.accentColor === "string" && HEX_COLOUR.test(item.accentColor) ? item.accentColor : null)
  ?? THEME_ACCENT[themeOf(item)];

/** A content link, or null unless it is a plain http(s) address (never javascript:, data: …). */
export const safeLink = value => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
};

/** `hex` darkened towards black by `amount` (0–1). */
function shade(hex, amount) {
  const channels = [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - amount)));
  return `#${channels.map(c => c.toString(16).padStart(2, "0")).join("")}`;
}

/** Inline custom properties for a strategy's cover: --accent and its deep shade. */
export const accentStyle = item => {
  const accent = accentOf(item);
  return `--accent-c:${accent};--accent-deep:${shade(accent, .5)}`;
};

// ---------------------------------------------------------------- story covers (Originals)
// A cover is the article's own photo (cover.src → app/assets/kapaklar/, resolved to item.coverUrl),
// full-bleed, with a light tint of the person's colour; the dark editorial gradient that keeps the
// white text legible is CSS (.has-photo::after). Without a photo: the person's colour gradient
// (CSS) and a light typographic texture — a large faint quotation mark and two tape rules. No figures.
const hashOf = text => [...String(text)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function storyScene(item, variant = "hero") {
  const h = hashOf(item.slug);
  const right = h % 2 === 1;
  const glowX = right ? 300 : 90;
  return raw(`<svg class="story-scene story-scene-${variant}" viewBox="0 0 390 340" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <circle cx="${glowX}" cy="70" r="150" fill="#fff" opacity=".06"/>
  <circle cx="${glowX}" cy="70" r="90" fill="#fff" opacity=".05"/>
  <text x="${right ? 200 : 14}" y="230" font-family="Georgia, 'Times New Roman', serif" font-size="300" font-weight="800" fill="#fff" opacity=".08">“</text>
  <path d="M0 56H390" stroke="#fff" stroke-width="1.2" opacity=".14"/><path d="M0 63H390" stroke="#fff" stroke-width="1" opacity=".08"/>
</svg>`);
}

/** The cover layer of a story card / reading screen: the photo (with a colour tint) or the fallback texture. */
export function coverMedia(item, variant = "hero") {
  const eager = variant === "hero" || variant === "lead";
  return html`<span class="cover-media">${item.coverUrl
    ? html`<img class="cover-photo" src="${item.coverUrl}" alt="" decoding="async" ${raw(eager ? 'fetchpriority="high"' : 'loading="lazy"')}><span class="cover-tint"></span>`
    : storyScene(item, variant)}</span>`;
}

// A cover photo that fails to load (e.g. remote content naming a file this app version lacks)
// is removed, leaving the colour gradient behind it.
document.addEventListener("error", event => {
  const img = event.target;
  if (img instanceof HTMLImageElement && img.classList.contains("cover-photo")) {
    img.closest(".has-photo")?.classList.remove("has-photo");
    img.nextElementSibling?.remove();
    img.remove();
  }
}, true);

// ---------------------------------------------------------------- strategy categories and numbers
/** Each topic's own small colour (filter chips, category badges): soft tones that sit on violet and paper. */
export const CATEGORY_COLORS = {
  "odaklanma": "#bef264",
  "karar-verme": "#fbbf24",
  "ogrenme": "#7dd3fc",
  "zaman-yonetimi": "#fb923c",
  "disiplin": "#c4b5fd",
  "yaraticilik": "#f9a8d4",
};
export const categoryColor = key => CATEGORY_COLORS[key] ?? "#c4b5fd";

