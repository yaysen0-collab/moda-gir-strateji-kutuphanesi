// Rain for the "04 Dene" sound player: a real rain recording, looped without a gap.
//
//   public/audio/yagmur.mp3 → decoded once per start → AudioBufferSourceNode (loop) → master gain.
//   The file is looped with Web Audio rather than <audio loop>, which leaves a short silent gap at
//   the loop point on mobile browsers. The encoder's silent edges are skipped (loopStart/loopEnd).
//
// If the file is missing or cannot be decoded, a deep brown-noise hum plays instead: everything
// above 180 Hz is filtered out (two low-pass stages), so it can never sound like radio hiss.
// The file is fetched again on every start, so a file dropped into public/audio is picked up.
//
// Recording: "Rain against the Window" by cori, public domain (Wikimedia Commons,
// File:Rain_against_the_window.ogg). Trimmed, levelled, seamless 78 s loop, mono 96 kbps MP3.
//
// One engine at a time. The strategy view "holds" it while mounted and "releases" it on
// cleanup; an in-place re-render (cleanup + mount in the same tick) keeps it playing, while
// leaving the screen stops it, drops the decoded audio and closes the AudioContext.

const RAIN_URL = new URL("audio/yagmur.mp3", document.baseURI).href;
const FADE = 0.3; // seconds, in and out: no click
export const DEFAULT_VOLUME = 0.55;

let engine = null;           // { ctx, master, nodes, owner, source: "loading" | "file" | "fallback" }
let pendingStop = null;
let volume = DEFAULT_VOLUME; // 0–1, kept for the app session
let encoded = null;          // the MP3 bytes once fetched (≈ 0.9 MB); decoded audio is never kept after stop

async function loadRecording(ctx) {
  if (!encoded) {
    const response = await fetch(RAIN_URL);
    if (!response.ok) throw new Error(`yagmur.mp3: ${response.status}`);
    encoded = await response.arrayBuffer();
  }
  // decodeAudioData detaches its input, so give it a copy and keep the original for next time.
  return ctx.decodeAudioData(encoded.slice(0));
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

function playRecording(ctx, buffer, destination) {
  const { start, end } = audibleRange(buffer);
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

/** Starts the rain for `owner` (a strategy slug). Call from a tap, so the browser allows audio. */
export function startRain(owner) {
  clearTimeout(pendingStop);
  if (engine) { engine.owner = owner; return true; }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return false;

  const ctx = new AudioContextClass(); // created inside the tap, so iOS lets it play
  ctx.resume?.().catch(() => {});
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const current = { ctx, master, nodes: [], owner, source: "loading" };
  engine = current;
  notify();

  loadRecording(ctx)
    .then(buffer => {
      if (engine !== current) return; // stopped while loading
      current.nodes = playRecording(ctx, buffer, master);
      current.source = "file";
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
export function stopRain() {
  clearTimeout(pendingStop);
  if (!engine) return;
  const stopping = engine;
  engine = null;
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

export const isRaining = owner => Boolean(engine) && (owner == null || engine.owner === owner);
export const rainVolume = () => volume;
/** "file" (the recording), "fallback" (deep hum), "loading", or null when stopped. */
export const rainSource = () => engine?.source ?? null;

export function setRainVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  if (engine && engine.source !== "loading") engine.master.gain.setTargetAtTime(volume, engine.ctx.currentTime, 0.05);
}

/** A view showing the player for `owner` mounted: keep playing across an in-place re-render. */
export function holdRain(owner) {
  if (engine?.owner === owner) clearTimeout(pendingStop);
}

/** That view unmounted: stop, unless it is mounted again in the same tick. */
export function releaseRain(owner) {
  if (engine?.owner !== owner) return;
  clearTimeout(pendingStop);
  pendingStop = setTimeout(() => { if (engine?.owner === owner) stopRain(); }, 0);
}

// iOS/Android may suspend audio while the app is in the background; pick it up again on return.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && engine && engine.ctx.state !== "running") {
    engine.ctx.resume().catch(() => {});
  }
});

const listeners = new Set();
function notify() { listeners.forEach(listener => listener(Boolean(engine))); }
/** Calls `listener(playing)` on start and stop. Returns an unsubscribe function. */
export function onRainChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
