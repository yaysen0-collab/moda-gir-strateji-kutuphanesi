// Background sounds for the "Dene" step: rain and fire are real recordings, library and lo-fi
// are synthesized on the device (synth-sounds.js). All four loop without a gap.
//
//   public/audio/<name>.wav (16-bit mono PCM, first choice) or <name>.mp3 → decoded once per
//   start → AudioBufferSourceNode (loop) → master gain. Looped with Web Audio rather than
//   <audio loop>, which leaves a short silent gap at the loop point on mobile browsers.
//   The WAV carries 0.08 s margins copied from the other end of the loop, so playing
//   [0.08 s, duration − 0.08 s] is exactly one seamless loop with no encoder padding at all.
//   The MP3 (fallback) has encoder padding; its audible range is detected instead.
//   AudioContext uses latencyHint "playback": larger buffers, no dropouts on slow CPUs/emulators.
//
// If no file can be played, a deep brown-noise hum plays instead: everything above 180 Hz is
// filtered out (two low-pass stages), so it can never sound like radio hiss.
// Files are fetched again on every start until one works, so a file dropped into public/audio is picked up.
//
// Recordings, trimmed, levelled and made into seamless loops:
//   rain  — "Lo-fi Rain Sounds" by Dragon Studio, Pixabay sound 444804 (Pixabay Content License). 90 s loop;
//           the recording's mains hum (50 Hz and its harmonics up to 1 kHz) is notched out.
//   fire  — "Christmas Fireplace Loop (original noise)" by king_of_the_christmas, Pixabay sound 178209
//           (Pixabay Content License: free to use in the app, no attribution required). 90 s loop.
//   Both are WAV only (the old recordings' MP3s were removed): a WAV that fails falls back to the hum below.
//
import { renderLibrary, renderLofi } from "./synth-sounds.js";

// One engine at a time. The strategy view "holds" it while mounted and "releases" it on
// cleanup; an in-place re-render (cleanup + mount in the same tick) keeps it playing, while
// leaving the screen stops it, drops the decoded audio and closes the AudioContext.

const FILES = { rain: "yagmur", fire: "ates" };
// No file at all: rendered on the device into a short seamless loop (synth-sounds.js).
const SYNTHS = { library: renderLibrary, lofi: renderLofi };
// Tried in order; `margin` = seconds of loop padding at each end (null = detect the MP3 padding).
const recordingsFor = sound => [
  { url: new URL(`audio/${FILES[sound]}.wav`, document.baseURI).href, margin: 0.08 },
  { url: new URL(`audio/${FILES[sound]}.mp3`, document.baseURI).href, margin: null },
];
export const AMBIENT_SOUNDS = [...Object.keys(FILES), ...Object.keys(SYNTHS)];
const FADE = 0.3; // seconds, in and out: no click
export const DEFAULT_VOLUME = 0.55;

let engine = null;           // { ctx, master, nodes, owner, sound, source: "loading" | "wav" | "mp3" | "fallback" }
let pendingStop = null;
let volume = DEFAULT_VOLUME; // 0–1, kept for the app session
let paused = false;          // suspended because the user left the app (see pauseAmbient)
const encoded = new Map();   // sound -> { bytes, recording } of the first file that decoded; decoded audio is never kept after stop

async function decodeRecording(ctx, recording, bytes) {
  // decodeAudioData detaches its input, so give it a copy and keep the original for next time.
  const buffer = await ctx.decodeAudioData(bytes.slice(0));
  return { buffer, recording };
}

/** The WAV if it can be fetched and decoded, else the MP3. Throws if neither works. */
async function loadRecording(ctx, sound) {
  // Synthesized sounds play as a margin-free loop of the rendered buffer.
  if (SYNTHS[sound]) {
    await new Promise(resolve => setTimeout(resolve, 0)); // let the tap repaint before ~0.1 s of rendering
    return { buffer: SYNTHS[sound](ctx), recording: { margin: 0, synth: true } };
  }
  const cached = encoded.get(sound);
  if (cached) return decodeRecording(ctx, cached.recording, cached.bytes);
  for (const recording of recordingsFor(sound)) {
    try {
      const response = await fetch(recording.url);
      if (!response.ok) continue;
      const bytes = await response.arrayBuffer();
      const result = await decodeRecording(ctx, recording, bytes);
      encoded.set(sound, { bytes, recording });
      return result;
    } catch {
      // try the next format
    }
  }
  throw new Error(`no ${sound} recording`);
}

/** Where the sound really starts and ends: skips the MP3 encoder's silent padding. */
function audibleRange(buffer) {
  const data = buffer.getChannelData(0);
  const rate = buffer.sampleRate;
  const limit = Math.min(data.length, rate); // look at most 1 s in from each end
  let first = 0;
  while (first < limit && Math.abs(data[first]) < 1e-4) first++;
  let last = data.length - 1;
  while (last > data.length - limit && Math.abs(data[last]) < 1e-4) last--;
  return { start: first / rate, end: (last + 1) / rate };
}

function playRecording(ctx, { buffer, recording }, destination) {
  const { start, end } = recording.margin != null
    ? { start: recording.margin, end: buffer.duration - recording.margin }
    : audibleRange(buffer);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = start;
  source.loopEnd = end;
  source.connect(destination);
  source.start(0, start);
  return [source];
}

/** Fallback: brown noise with nothing above 180 Hz, a deep and soft hum. */
function playDeepHum(ctx, destination) {
  const rate = ctx.sampleRate;
  const length = rate * 6;
  const buffer = ctx.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // integrated (brown) noise
    data[i] = last * 3.5;
  }
  const seam = Math.round(rate * 0.05); // blend the end into the start: no click at the loop
  for (let i = 0; i < seam; i++) {
    const t = i / seam;
    data[i] = data[i] * t + data[length - seam + i] * (1 - t);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopEnd = buffer.duration - 0.05;

  const nodes = [source];
  let chain = source;
  for (const [type, frequency] of [["lowpass", 180], ["lowpass", 180], ["highpass", 30]]) {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = 0.5;
    chain = chain.connect(filter);
    nodes.push(filter);
  }
  const level = ctx.createGain();
  level.gain.value = 0.8;
  chain.connect(level).connect(destination);
  nodes.push(level);
  source.start();
  return nodes;
}

function fadeIn({ ctx, master }) {
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(0, now);
  master.gain.linearRampToValueAtTime(volume, now + FADE);
}

/** Starts `sound` ("rain" | "fire" | "library" | "lofi") for `owner` (a strategy slug). Call from a tap, so the browser allows audio. */
export function startAmbient(owner, sound) {
  clearTimeout(pendingStop);
  if (engine?.sound === sound) { engine.owner = owner; if (paused) resumeAmbient(); return true; }
  paused = false;
  if (engine) stopAmbient();
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return false;

  // Created inside the tap, so iOS lets it play. "playback": bigger buffers, steady sound on slow devices.
  let ctx;
  try { ctx = new AudioContextClass({ latencyHint: "playback" }); } catch { ctx = new AudioContextClass(); }
  ctx.resume?.().catch(() => {});
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const current = { ctx, master, nodes: [], owner, sound, source: "loading" };
  engine = current;
  notify();

  loadRecording(ctx, sound)
    .then(loaded => {
      if (engine !== current) return; // stopped while loading
      current.nodes = playRecording(ctx, loaded, master);
      current.source = loaded.recording.synth ? "synth" : loaded.recording.margin != null ? "wav" : "mp3";
    })
    .catch(() => {
      if (engine !== current) return;
      current.nodes = playDeepHum(ctx, master);
      current.source = "fallback";
    })
    .finally(() => { if (engine === current) fadeIn(current); });
  return true;
}

/** Fades out (0.3 s), stops every node, drops the decoded audio and closes the AudioContext. */
export function stopAmbient() {
  clearTimeout(pendingStop);
  if (!engine) return;
  const stopping = engine;
  engine = null;
  paused = false;
  const { ctx, master } = stopping;
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(0, now + FADE);
  setTimeout(() => {
    stopping.nodes.forEach(node => {
      try { node.stop?.(); } catch { /* already stopped */ }
      if (node.buffer) node.buffer = null;
      node.disconnect();
    });
    stopping.nodes = [];
    master.disconnect();
    ctx.close().catch(() => {});
  }, FADE * 1000 + 60);
  notify();
}

export const isPlaying = owner => Boolean(engine) && (owner == null || engine.owner === owner);
export const ambientVolume = () => volume;
/** "wav" / "mp3" (the recording), "synth" (library, lo-fi), "fallback" (deep hum), "loading", or null when stopped. */
export const ambientSource = () => engine?.source ?? null;

export function setAmbientVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  if (engine && engine.source !== "loading") engine.master.gain.setTargetAtTime(volume, engine.ctx.currentTime, 0.05);
}

/** A view showing the player for `owner` mounted: keep playing across an in-place re-render. */
export function holdAmbient(owner) {
  if (engine?.owner === owner) clearTimeout(pendingStop);
}

/** That view unmounted: stop, unless it is mounted again in the same tick. */
export function releaseAmbient(owner) {
  if (engine?.owner !== owner) return;
  clearTimeout(pendingStop);
  pendingStop = setTimeout(() => { if (engine?.owner === owner) stopAmbient(); }, 0);
}

/** The user left the app with the sound on: hold it until they choose to continue (away card). */
export function pauseAmbient() {
  if (!engine || paused) return;
  paused = true;
  engine.ctx.suspend?.().catch(() => {});
  notify();
}

export function resumeAmbient() {
  if (!engine) { paused = false; return; }
  paused = false;
  engine.ctx.resume().catch(() => {});
  notify();
}

export const isAmbientPaused = () => Boolean(engine) && paused;

// iOS may suspend audio while the app is in the background; pick it up again on return,
// unless it was paused on purpose (the away card asks first).
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && engine && !paused && engine.ctx.state !== "running") {
    engine.ctx.resume().catch(() => {});
  }
});

const listeners = new Set();
function notify() { listeners.forEach(listener => listener(Boolean(engine))); }
/** Calls `listener(playing)` on start and stop. Returns an unsubscribe function. */
export function onAmbientChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
