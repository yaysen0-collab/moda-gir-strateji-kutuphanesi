// Rain for the "04 Dene" sound player: synthesised on the device with the Web Audio API,
// so it starts instantly and works offline. No time limit; it plays until stopped.
//
//   bed:   pink noise through a low-pass filter (the steady, soft wash of rain)
//   drops: sparse short noise bursts through a band-pass filter (the patter)
// Both are looped buffers of different lengths, so the loop point is not audible.
//
// One engine at a time. The strategy view "holds" it while mounted and "releases" it on
// cleanup; an in-place re-render (cleanup + mount in the same tick) keeps it playing, while
// leaving the screen stops it and closes the AudioContext.

const BED_SECONDS = 7;
const DROP_SECONDS = 5.3;
const FADE_IN = 0.8;
const FADE_OUT = 0.35;

let engine = null;     // { ctx, master, owner }
let pendingStop = null;
let volume = 0.6;      // 0–1, kept for the app session
const buffers = new Map(); // sampleRate -> { bed, drops }

function pinkBuffer(ctx, seconds) {
  const length = Math.round(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    // Paul Kellet's economy pink-noise filter.
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11;
    }
    crossfadeEnds(data, ctx.sampleRate);
  }
  return buffer;
}

function dropsBuffer(ctx, seconds) {
  const rate = ctx.sampleRate;
  const length = Math.round(rate * seconds);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    const count = Math.round(seconds * 70); // drops per second, per ear
    for (let n = 0; n < count; n++) {
      const start = Math.floor(Math.random() * length);
      const decay = rate * (0.002 + Math.random() * 0.01);
      const level = 0.15 + Math.random() ** 3 * 0.85; // mostly soft, now and then a closer drop
      const span = Math.min(Math.round(decay * 5), length - start);
      for (let i = 0; i < span; i++) data[start + i] += (Math.random() * 2 - 1) * level * Math.exp(-i / decay);
    }
    crossfadeEnds(data, rate);
  }
  return buffer;
}

/** Blends the last 50 ms into the first 50 ms so the loop has no click. */
function crossfadeEnds(data, rate) {
  const span = Math.round(rate * 0.05);
  const tail = data.length - span;
  for (let i = 0; i < span; i++) {
    const t = i / span;
    data[i] = data[i] * t + data[tail + i] * (1 - t);
  }
}

function rainBuffers(ctx) {
  if (!buffers.has(ctx.sampleRate)) {
    buffers.set(ctx.sampleRate, { bed: pinkBuffer(ctx, BED_SECONDS), drops: dropsBuffer(ctx, DROP_SECONDS) });
  }
  return buffers.get(ctx.sampleRate);
}

function loop(ctx, buffer, destination) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopEnd = buffer.duration - 0.05; // skip the tail that was blended into the start
  source.connect(destination);
  source.start();
  return source;
}

/** Starts the rain for `owner` (a strategy slug). Call from a tap, so the browser allows audio. */
export function startRain(owner) {
  clearTimeout(pendingStop);
  if (engine) { engine.owner = owner; return true; }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return false;

  const ctx = new AudioContextClass();
  ctx.resume?.().catch(() => {});
  const { bed, drops } = rainBuffers(ctx);

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.linearRampToValueAtTime(volume, ctx.currentTime + FADE_IN);
  const soften = ctx.createBiquadFilter(); // takes the hiss off the top: easy on the ears for hours
  soften.type = "lowpass";
  soften.frequency.value = 5500;
  master.connect(soften).connect(ctx.destination);

  const bedFilter = ctx.createBiquadFilter();
  bedFilter.type = "lowpass";
  bedFilter.frequency.value = 1500;
  bedFilter.Q.value = 0.4;
  const rumble = ctx.createBiquadFilter();
  rumble.type = "highpass";
  rumble.frequency.value = 90;
  bedFilter.connect(rumble).connect(master);

  const dropFilter = ctx.createBiquadFilter();
  dropFilter.type = "bandpass";
  dropFilter.frequency.value = 2600;
  dropFilter.Q.value = 0.6;
  const dropGain = ctx.createGain();
  dropGain.gain.value = 0.22;
  dropFilter.connect(dropGain).connect(master);

  const sources = [loop(ctx, bed, bedFilter), loop(ctx, drops, dropFilter)];
  engine = { ctx, master, sources, owner };
  notify();
  return true;
}

/** Fades out, stops every node and closes the AudioContext. */
export function stopRain() {
  clearTimeout(pendingStop);
  if (!engine) return;
  const { ctx, master, sources } = engine;
  engine = null;
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(0.0001, now + FADE_OUT);
  setTimeout(() => {
    sources.forEach(source => { try { source.stop(); } catch { /* already stopped */ } source.disconnect(); });
    master.disconnect();
    ctx.close().catch(() => {});
  }, FADE_OUT * 1000 + 60);
  notify();
}

export const isRaining = owner => Boolean(engine) && (owner == null || engine.owner === owner);
export const rainVolume = () => volume;

export function setRainVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  if (engine) engine.master.gain.setTargetAtTime(Math.max(volume, 0.0001), engine.ctx.currentTime, 0.05);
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
