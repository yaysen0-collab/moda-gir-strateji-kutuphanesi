// Rain for the "04 Dene" sound player: synthesised on the device with the Web Audio API,
// so it starts instantly and works offline. No time limit; it plays until stopped.
//
// A deep, soft rain rather than radio hiss:
//   left / right noise beds (pink noise, a different take per side) → StereoPannerNode each
//   + a sparse layer of soft drops, panned in the middle
//   → two cascaded low-pass filters around 500 Hz (gentle Q): only the full, low body is left
//   → a "shower" gain slowly swelling and easing (LFO ≈ 14 s), while a second, slower LFO
//     moves the filter cut-off a little so the texture never sits still
//   → master gain (0.3 s fade in/out, no click) → output.
// The noise buffers are looped with different lengths, so the loop point is not audible.
//
// One engine at a time. The strategy view "holds" it while mounted and "releases" it on
// cleanup; an in-place re-render (cleanup + mount in the same tick) keeps it playing, while
// leaving the screen stops it and closes the AudioContext.

const FADE = 0.3;            // seconds, in and out
const CUTOFF = 500;          // Hz, both low-pass stages
const MAKEUP = 2.4;          // the filters take most of the energy away; bring the level back
export const DEFAULT_VOLUME = 0.55;

let engine = null;           // { ctx, master, nodes, owner }
let pendingStop = null;
let volume = DEFAULT_VOLUME; // 0–1, kept for the app session
const buffers = new Map();   // sampleRate -> { left, right, drops }

/** Paul Kellet's economy pink noise, mono, with the loop seam blended. */
function pinkBuffer(ctx, seconds) {
  const length = Math.round(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11;
  }
  blendSeam(data, ctx.sampleRate);
  return buffer;
}

/** Sparse, soft drops: short decaying bursts. After the low-pass they become a gentle patter. */
function dropsBuffer(ctx, seconds) {
  const rate = ctx.sampleRate;
  const length = Math.round(rate * seconds);
  const buffer = ctx.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  const count = Math.round(seconds * 45);
  for (let n = 0; n < count; n++) {
    const start = Math.floor(Math.random() * length);
    const decay = rate * (0.004 + Math.random() * 0.012);
    const level = 0.2 + Math.random() ** 3 * 0.8; // mostly soft, now and then a closer drop
    const span = Math.min(Math.round(decay * 5), length - start);
    for (let i = 0; i < span; i++) data[start + i] += (Math.random() * 2 - 1) * level * Math.exp(-i / decay);
  }
  blendSeam(data, rate);
  return buffer;
}

/** Blends the last 50 ms into the first 50 ms; the loop then ends before that tail. */
function blendSeam(data, rate) {
  const span = Math.round(rate * 0.05);
  const tail = data.length - span;
  for (let i = 0; i < span; i++) {
    const t = i / span;
    data[i] = data[i] * t + data[tail + i] * (1 - t);
  }
}

function rainBuffers(ctx) {
  if (!buffers.has(ctx.sampleRate)) {
    buffers.set(ctx.sampleRate, { left: pinkBuffer(ctx, 7.3), right: pinkBuffer(ctx, 8.1), drops: dropsBuffer(ctx, 5.7) });
  }
  return buffers.get(ctx.sampleRate);
}

function loop(ctx, buffer) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopEnd = buffer.duration - 0.05; // skip the tail that was blended into the start
  return source;
}

function lowpass(ctx, frequency) {
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = frequency;
  filter.Q.value = 0.5; // soft knee, no resonant peak
  return filter;
}

function lfo(ctx, frequency, depth, target) {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.value = frequency;
  const amount = ctx.createGain();
  amount.gain.value = depth;
  osc.connect(amount).connect(target);
  return osc;
}

/**
 * Builds the rain graph into `destination` and starts it. Works with an AudioContext or an
 * OfflineAudioContext. Returns every node that has to be stopped / disconnected later.
 */
export function buildRain(ctx, destination) {
  const { left, right, drops } = rainBuffers(ctx);
  const nodes = [];
  const keep = node => { nodes.push(node); return node; };

  // Two cascaded low-pass stages: the hiss goes, the deep body of the rain stays.
  const stage1 = keep(lowpass(ctx, CUTOFF));
  const stage2 = keep(lowpass(ctx, CUTOFF + 40));
  const rumble = keep(ctx.createBiquadFilter()); // nothing below 45 Hz: no boom in headphones
  rumble.type = "highpass";
  rumble.frequency.value = 45;
  const shower = keep(ctx.createGain()); // the slow swell
  shower.gain.value = 0.85;
  const makeup = keep(ctx.createGain());
  makeup.gain.value = MAKEUP;
  stage1.connect(stage2).connect(rumble).connect(shower).connect(makeup).connect(destination);

  // Stereo: a separate noise bed for each side, so the rain is around you, not in the middle.
  const sides = [[left, -0.65, 0.5], [right, 0.65, 0.5], [drops, 0, 0.35]];
  const sources = sides.map(([buffer, pan, level]) => {
    const source = keep(loop(ctx, buffer));
    const gain = keep(ctx.createGain());
    gain.gain.value = level;
    const panner = keep(ctx.createStereoPanner());
    panner.pan.value = pan;
    source.connect(gain).connect(panner).connect(stage1);
    return source;
  });

  // Rain getting heavier and lighter (≈ 14 s), and the texture drifting (≈ 29 s).
  const oscillators = [
    keep(lfo(ctx, 0.07, 0.15, shower.gain)),
    keep(lfo(ctx, 0.034, 60, stage1.frequency)),
    keep(lfo(ctx, 0.045, 45, stage2.frequency)),
  ];
  [...sources, ...oscillators].forEach(node => node.start());
  return nodes;
}

/** Starts the rain for `owner` (a strategy slug). Call from a tap, so the browser allows audio. */
export function startRain(owner) {
  clearTimeout(pendingStop);
  if (engine) { engine.owner = owner; return true; }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return false;

  const ctx = new AudioContextClass();
  ctx.resume?.().catch(() => {});
  const master = ctx.createGain();
  master.gain.setValueAtTime(0, ctx.currentTime);
  master.gain.linearRampToValueAtTime(volume, ctx.currentTime + FADE);
  master.connect(ctx.destination);
  const nodes = buildRain(ctx, master);

  engine = { ctx, master, nodes, owner };
  notify();
  return true;
}

/** Fades out (0.3 s), stops every node and closes the AudioContext. */
export function stopRain() {
  clearTimeout(pendingStop);
  if (!engine) return;
  const { ctx, master, nodes } = engine;
  engine = null;
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(0, now + FADE);
  setTimeout(() => {
    nodes.forEach(node => {
      try { node.stop?.(); } catch { /* already stopped */ }
      node.disconnect();
    });
    master.disconnect();
    ctx.close().catch(() => {});
  }, FADE * 1000 + 60);
  notify();
}

export const isRaining = owner => Boolean(engine) && (owner == null || engine.owner === owner);
export const rainVolume = () => volume;

export function setRainVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  if (engine) engine.master.gain.setTargetAtTime(volume, engine.ctx.currentTime, 0.05);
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
