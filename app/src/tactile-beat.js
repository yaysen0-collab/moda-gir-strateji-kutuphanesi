// The "tactile-beat" action: 45 seconds of "tik tak" to tap along with (screen: views/beat.js).
// First 15 s: one beat a second. Then 30 s that drift in and out of regularity (0.55–1.65 s apart),
// so the next sound can only be heard, not guessed.
//
// The sound is synthesised with Web Audio (no files). All beats are scheduled on the audio clock at
// the start, so a busy main thread can't shift them, and closing the AudioContext silences them all.
// Every time here is in seconds of that clock, counted from the first beat.
export const TOTAL = 45;
export const REGULAR = 15;
const LEAD_IN = 1.4;       // quiet moment before the first beat
const LAST_BEAT = TOTAL - 0.8; // leaves room to answer the last one
const MIN_GAP = 0.55;
const MAX_GAP = 1.65;
// How far from the sound a tap still counts. Hearing, deciding and touching takes 0.2–0.4 s, and
// people who follow a steady beat naturally land a little before it. While the rhythm is irregular
// there is nothing to follow, so an early tap there is a guess.
// A tap inside LATE after a sound is always a catch, never "early".
export const LATE = 0.45;
const earlyFor = beat => (beat <= REGULAR ? 0.25 : 0.12);

/** Beat times: 0, 1 … 15, then short steady runs alternating with irregular ones. */
export function makeBeats(random = Math.random) {
  const beats = Array.from({ length: REGULAR + 1 }, (_, i) => i);
  let irregular = true; // the change of phase is heard at once
  let gap = 1;
  for (;;) {
    const count = irregular ? 4 + Math.floor(random() * 3) : 2 + Math.floor(random() * 2);
    const steady = 0.8 + random() * 0.3;
    for (let i = 0; i < count; i++) {
      let next = steady;
      if (irregular) {
        // Clearly different from the one before, or it would still feel like a rhythm.
        do next = MIN_GAP + random() * (MAX_GAP - MIN_GAP); while (Math.abs(next - gap) < 0.2);
      }
      const at = beats.at(-1) + next;
      if (at > LAST_BEAT) return beats;
      beats.push(at);
      gap = next;
    }
    irregular = !irregular;
  }
}

/** Whether the tap falls in the window after a sound. `lag` only makes it longer, so it can never turn a catch into a miss. */
const afterSound = (beats, tap, lag) => beats.some(beat => tap >= beat && tap <= beat + LATE + lag);

/**
 * Pairs each beat with one tap: the first free one after the sound, else one just before it.
 * `lag`: extra delay of the headphones (see findLag). `matched`: tap index → beat it answered.
 * `extra`: taps that belong to no sound (a second tap for the same sound is not held against anyone).
 */
export function score(beats, taps, lag = 0) {
  const matched = new Map();
  const delays = [];
  for (const beat of beats) {
    const free = (from, to) => taps.findIndex((tap, i) => !matched.has(i) && tap >= from && tap <= to);
    let index = free(beat, beat + LATE + lag);
    if (index >= 0) delays.push(Math.max(0, taps[index] - lag - beat));
    else index = free(beat - earlyFor(beat), beat);
    if (index >= 0) matched.set(index, beat);
  }
  const hits = matched.size;
  return {
    matched, hits, total: beats.length, missed: beats.length - hits,
    extra: taps.filter((tap, i) => !matched.has(i) && !afterSound(beats, tap, lag)).length,
    percent: Math.round((hits / beats.length) * 100),
    reaction: delays.length ? Math.round((delays.reduce((a, b) => a + b, 0) / delays.length) * 1000) : null,
  };
}

/** What happened to the last tap: "hit", "early" or "late". */
export function judgeLast(beats, taps, lag = 0) {
  const tap = taps.at(-1);
  if (afterSound(beats, tap, lag) || score(beats, taps, lag).matched.has(taps.length - 1)) return "hit";
  const previous = beats.filter(beat => beat <= tap).at(-1) ?? -Infinity;
  const next = beats.find(beat => beat > tap) ?? Infinity;
  return tap - previous < next - tap ? "late" : "early";
}

/**
 * Bluetooth headphones can play 0.2–0.3 s late and not every browser reports it; every tap would then
 * count as a miss. Four taps in a row in the steady part that are equally late show that delay.
 * Returns it in seconds, or 0.
 */
export function findLag(taps) {
  const steady = taps.filter(tap => tap > 0 && tap < REGULAR).slice(-4);
  if (steady.length < 4) return 0;
  const late = steady.map(tap => tap % 1).sort((a, b) => a - b);
  if (late[0] < LATE || late[3] > 0.75 || late[3] - late[0] > 0.16) return 0;
  return (late[1] + late[2]) / 2 - 0.2;
}

// ---------------------------------------------------------------- sound

/** One wooden knock: two short partials and a tiny noise click. "tik" is high, "tak" is low. */
function knock(ctx, noise, out, at, high) {
  const [base, length] = high ? [1480, 0.05] : [760, 0.08];
  for (const [frequency, level, decay] of [[base, 0.6, length], [base * 1.72, 0.22, length * 0.55]]) {
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.type = "sine";
    tone.frequency.setValueAtTime(frequency * 1.08, at);
    tone.frequency.exponentialRampToValueAtTime(frequency, at + 0.012);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    tone.connect(gain).connect(out);
    tone.start(at);
    tone.stop(at + decay + 0.02);
  }
  const click = ctx.createBufferSource();
  const band = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  click.buffer = noise;
  band.type = "bandpass";
  band.frequency.value = high ? 3200 : 1700;
  band.Q.value = 0.9;
  gain.gain.value = 0.35;
  click.connect(band).connect(gain).connect(out);
  click.start(at);
}

function makeNoise(ctx) {
  const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.012), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  return buffer;
}

let waiting = null; // AudioContext opened by the tap that leads to the screen

const close = ctx => { if (ctx && ctx.state !== "closed") ctx.close().catch(() => {}); };

/** Call inside a tap: iOS only lets a context play that was opened by one. */
export function prepareAudio() {
  close(waiting);
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  waiting = AudioContextClass ? new AudioContextClass({ latencyHint: "interactive" }) : null;
  waiting?.resume().catch(() => {});
}

/** Starts the beats. Resolves to a run, or null if sound isn't allowed yet (the screen was not opened by a tap). */
export async function startRun() {
  if (!waiting) prepareAudio();
  const ctx = waiting;
  waiting = null;
  if (!ctx) return null;
  await Promise.race([ctx.resume().catch(() => {}), new Promise(done => setTimeout(done, 700))]);
  if (ctx.state !== "running") { close(ctx); return null; }

  const beats = makeBeats();
  const origin = ctx.currentTime + LEAD_IN;
  const noise = makeNoise(ctx);
  const out = ctx.createGain();
  out.gain.value = 0.9;
  out.connect(ctx.destination);
  beats.forEach((beat, i) => knock(ctx, noise, out, origin + beat, i % 2 === 0));

  return {
    beats,
    /** What the ear hears right now (or heard `ago` ms earlier), in seconds from the first beat. */
    now: (ago = 0) => ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) - ago / 1000 - origin,
    /** Calls `fn` if the system stops the sound (a call, Siri, another app). */
    onInterrupt: fn => { ctx.onstatechange = () => { if (ctx.state !== "running") fn(); }; },
    stop() { ctx.onstatechange = null; out.disconnect(); close(ctx); },
  };
}

/** Leaving before a run started. */
export function dropAudio() { close(waiting); waiting = null; }
