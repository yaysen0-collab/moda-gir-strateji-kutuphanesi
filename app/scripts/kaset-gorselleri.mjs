// Builds the mobile cassette-deck assets from the website's originals (../assets).
//   node scripts/kaset-gorselleri.mjs
// Output: src/assets/kaset/ — small WebP images the app bundles for offline use.
import sharp from "sharp";
import { mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const IN = new URL("../../assets/", import.meta.url);
const OUT = new URL("../src/assets/kaset/", import.meta.url);
await mkdir(OUT, { recursive: true });
const src = name => fileURLToPath(new URL(name, IN));
const out = name => fileURLToPath(new URL(name, OUT));
const WIDTH = 1080; // deck images are 1536×1024; 1080 is sharp on 3× phones at ~360pt

// Deck with the cassette door open (the stage everything is placed on).
await sharp(src("images/kaset-deck.jpg")).resize(WIDTH).webp({ quality: 74 }).toFile(out("deck.webp"));

// Lid and trim strip, cut from the closed-door photo at the same coordinates the
// website uses (visual.css: .tape-lid / .tape-deck-trim, in % of the deck).
const closed = sharp(src("images/kaset-hazne-kapagi.jpg"));
const { width: W, height: H } = await closed.metadata();
const crop = (left, top, width, height) => ({
  left: Math.round(left * W), top: Math.round(top * H), width: Math.round(width * W), height: Math.round(height * H),
});
await sharp(src("images/kaset-hazne-kapagi.jpg")).extract(crop(.325, .318, .356, .29))
  .resize(Math.round(WIDTH * .356)).webp({ quality: 78 }).toFile(out("lid.webp"));
await sharp(src("images/kaset-hazne-kapagi.jpg")).extract(crop(.325, .605, .356, .061))
  .resize(Math.round(WIDTH * .356)).webp({ quality: 78 }).toFile(out("trim.webp"));

// Cassette face, pre-dimmed to sit in the dark deck (the website does this with a CSS filter,
// which is costly to animate on phones).
const face = sharp(src("images/kaset-serit.png")).modulate({ brightness: .74, saturation: .75 });
await face.clone().webp({ quality: 82, alphaQuality: 90 }).toFile(out("cassette.webp"));

// One reel ring (left hole), masked to a circle so it can rotate over the face.
// Hole centres measured from kaset-serit.png (720×360): (223.5, 169) and (495.5, 169).
const R = 42;
const circle = Buffer.from(`<svg width="${R * 2}" height="${R * 2}"><circle cx="${R}" cy="${R}" r="${R}"/></svg>`);
await face.clone().extract({ left: 224 - R, top: 169 - R, width: R * 2, height: R * 2 })
  .composite([{ input: circle, blend: "dest-in" }]).webp({ quality: 85, alphaQuality: 95 }).toFile(out("reel.webp"));

// No sound file: the cassette clicks are synthesised with Web Audio (src/cassette.js).
await rm(out("kaset.wav"), { force: true });
await rm(out("kaset.mp3"), { force: true });
console.log("Kaset görselleri src/assets/kaset/ klasörüne yazıldı.");
