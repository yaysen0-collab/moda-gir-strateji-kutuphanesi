// Builds the mobile cassette-deck assets from the website's originals (../assets).
//   node scripts/kaset-gorselleri.mjs
// Output: src/assets/kaset/ — small WebP files the app bundles for offline use.
import sharp from "sharp";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { Mp3Encoder } from "@breezystack/lamejs";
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

// Sound: the website's WAV opens with ~1.5 s of silence (timed to its lid animation).
// The app only plays the click-and-roll part, so trim it and encode a small MP3.
const wav = await readFile(src("audio/moda-gir-kaset.wav"));
const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
let offset = 12, rate = 0, channels = 0, bits = 0, data = null;
while (offset < wav.length - 8) {
  const id = wav.toString("ascii", offset, offset + 4);
  const size = view.getUint32(offset + 4, true);
  if (id === "fmt ") {
    channels = view.getUint16(offset + 10, true);
    rate = view.getUint32(offset + 12, true);
    bits = view.getUint16(offset + 22, true);
  } else if (id === "data") {
    data = wav.subarray(offset + 8, offset + 8 + size);
  }
  offset += 8 + size + (size % 2);
}
if (channels !== 1 || bits !== 16 || !data) throw new Error("Beklenen ses biçimi: mono, 16 bit WAV.");
const samples = new Int16Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length));
const SKIP_SECONDS = 1.45;
const trimmed = samples.subarray(Math.round(SKIP_SECONDS * rate));
const encoder = new Mp3Encoder(1, rate, 64);
const chunks = [];
for (let i = 0; i < trimmed.length; i += 1152) chunks.push(encoder.encodeBuffer(trimmed.subarray(i, i + 1152)));
chunks.push(encoder.flush());
await writeFile(out("kaset.mp3"), Buffer.concat(chunks.map(c => Buffer.from(c.buffer, c.byteOffset, c.length))));
await rm(out("kaset.wav"), { force: true });
console.log("Kaset görselleri src/assets/kaset/ klasörüne yazıldı.");
