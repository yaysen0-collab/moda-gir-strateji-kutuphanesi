// Two focus sounds made on the device, with no file and no network (used by ambient.js):
//
//   library — "Kütüphane ortamı": a soft, distant room tone with an occasional page turn.
//   lofi    — "Derin lo-fi / kahverengi gürültü": warm brown noise under a slow, wordless beat
//             (a soft low kick and a quiet two-chord pad), nothing sharp above the low mids.
//
// Each is rendered once per start into a short mono buffer at 24 kHz (half the memory of 48 kHz;
// nothing here needs higher frequencies) and played by ambient.js as a gapless loop, exactly like
// the recordings. Rendering takes a few tens of milliseconds; nothing runs while it plays, so it
// costs no more battery than the rain recording.
//
// Seamless loops: noise is rendered a little past the loop end and that tail is cross-faded into
// the start; pad tones are tuned to a whole number of cycles per loop, so the waveform meets itself.

const RATE = 24_000;

// Small seeded random generator: the same loop every time, and no Math.random cost per sample.
function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296 * 2 - 1; // −1 … 1
  };
}

/** One-pole low-pass coefficient for a cut-off frequency. */
const lowpass = frequency => 1 - Math.exp(-2 * Math.PI * frequency / RATE);

/** Fades the noise rendered past `length` into the start, so the bed meets itself at the loop point. */
function closeSeam(data, length) {
  const seam = data.length - length;
  for (let i = 0; i < seam; i++) {
    const t = i / seam;
    data[i] = data[i] * t + data[length + i] * (1 - t);
  }
}

/** The first `length` samples, normalised to `peak`, as an AudioBuffer. */
function toBuffer(ctx, data, length, peak) {
  let max = 0;
  for (let i = 0; i < length; i++) max = Math.max(max, Math.abs(data[i]));
  const scale = max ? peak / max : 0;
  const buffer = ctx.createBuffer(1, length, RATE);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) channel[i] = data[i] * scale;
  return buffer;
}

// ---------------------------------------------------------------- kütüphane ortamı

const LIBRARY_SECONDS = 32;
// Page turns at uneven moments, so the loop doesn't feel like a metronome.
const PAGE_TURNS = [4.6, 15.2, 24.9];

/** A page turn: a short paper rustle that swells and settles, then a soft landing. */
function addPageTurn(data, at, rand, level) {
  const start = Math.round(at * RATE);
  const length = Math.round(0.62 * RATE);
  let low = 0, high = 0, grain = 0;
  const kLow = lowpass(5200), kHigh = lowpass(1400), kGrain = lowpass(38);
  for (let i = 0; i < length && start + i < data.length; i++) {
    const t = i / RATE;
    // Rustle envelope: rises over 0.18 s, falls by 0.42 s.
    const rustle = t < 0.18 ? (t / 0.18) ** 2 : Math.max(0, 1 - (t - 0.18) / 0.24) ** 1.5;
    // Landing: a dull 30 ms puff at 0.44 s.
    const landing = t > 0.44 ? Math.exp(-(t - 0.44) / 0.03) * 0.6 : 0;
    const noise = rand();
    low += kLow * (noise - low);           // band-limit the paper to 1.4–5.2 kHz
    high += kHigh * (low - high);
    grain += kGrain * (Math.abs(rand()) - grain); // slow crinkle so it doesn't hiss evenly
    data[start + i] += ((low - high) * rustle * (0.55 + grain * 1.6) + high * landing) * level;
  }
}

export function renderLibrary(ctx) {
  const length = LIBRARY_SECONDS * RATE;
  const data = new Float32Array(length + Math.round(0.5 * RATE));
  const rand = random(0x11b2);
  // Room tone: brown noise, darkened to ~350 Hz, with a faint airy layer for "space".
  let brown = 0, dark = 0, air = 0;
  const kDark = lowpass(350), kAir = lowpass(1800);
  for (let i = 0; i < data.length; i++) {
    brown = (brown + 0.02 * rand()) / 1.02;
    dark += kDark * (brown - dark);
    air += kAir * (rand() - air);
    data[i] = dark * 3.6 + air * 0.01;
  }
  closeSeam(data, length);
  const turns = random(0x7a9);
  for (const at of PAGE_TURNS) addPageTurn(data, at, turns, 0.6);
  return toBuffer(ctx, data, length, 0.42);
}

// ---------------------------------------------------------------- derin lo-fi / kahverengi gürültü

const BPM = 70;
const BEAT = 60 / BPM;
const BEATS = 16; // four bars
// Two soft chords, low: A minor 7 → F major 7 (A2 C3 E3 G3 / F2 A2 C3 E3).
const CHORDS = [[110, 130.81, 164.81, 196], [87.31, 110, 130.81, 164.81]];

export function renderLofi(ctx) {
  const loopSeconds = BEAT * BEATS;
  const length = Math.round(loopSeconds * RATE);
  const data = new Float32Array(length + Math.round(0.4 * RATE));
  const rand = random(0x3c1);

  // Brown noise, warmed with a 500 Hz low-pass: the bed that masks the room.
  let brown = 0, warm = 0;
  const kWarm = lowpass(500);
  for (let i = 0; i < data.length; i++) {
    brown = (brown + 0.02 * rand()) / 1.02;
    warm += kWarm * (brown - warm);
    data[i] = warm * 3.2;
  }
  closeSeam(data, length); // the pad and beat below are periodic / inside the loop, added after

  // Pad: each chord fades in and out over half the loop (cos² / sin², summing to 1), so the loop
  // point lands in the middle of the first chord. Tones are tuned to whole cycles per loop.
  const tuned = chord => chord.map(f => Math.round(f * loopSeconds) / loopSeconds);
  const [first, second] = CHORDS.map(tuned);
  for (let i = 0; i < length; i++) {
    const t = i / RATE;
    const phase = Math.PI * t / loopSeconds;
    const wFirst = Math.cos(phase) ** 2, wSecond = 1 - wFirst;
    let pad = 0;
    for (let n = 0; n < 4; n++) {
      pad += Math.sin(2 * Math.PI * first[n] * t) * wFirst + Math.sin(2 * Math.PI * second[n] * t) * wSecond;
    }
    data[i] += pad * 0.012;
  }

  // Beat: a soft low kick on 1 and 3 of each bar (a 95 → 48 Hz sine thump, 0.4 s),
  // and a barely-there brush on the off-beats, darkened so it never ticks.
  const brush = random(0x55);
  for (let beat = 0; beat < BEATS; beat++) {
    const start = Math.round(beat * BEAT * RATE);
    if (beat % 2 === 0) {
      let phase = 0;
      for (let i = 0; i < 0.4 * RATE && start + i < length; i++) {
        const t = i / RATE;
        const frequency = 48 + 47 * Math.exp(-t / 0.05);
        phase += 2 * Math.PI * frequency / RATE;
        data[start + i] += Math.sin(phase) * Math.exp(-t / 0.13) * Math.min(1, t / 0.004) * 0.45;
      }
    }
    const off = Math.round((beat + 0.5) * BEAT * RATE);
    let soft = 0;
    const kSoft = lowpass(2400);
    for (let i = 0; i < 0.09 * RATE && off + i < length; i++) {
      soft += kSoft * (brush() - soft);
      data[off + i] += soft * Math.exp(-i / RATE / 0.03) * 0.05;
    }
  }
  return toBuffer(ctx, data, length, 0.6);
}
