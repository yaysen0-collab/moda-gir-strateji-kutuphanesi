// Background sounds for the "Dene" step: rain and fire, both real recordings, looped without a gap.
//
//   public/audio/<name>.bin (a WAV file: 16-bit PCM, 44.1 kHz stereo) → decoded once per start →
//   AudioBufferSourceNode (loop) → master gain. Looped with Web Audio rather than <audio loop>,
//   which leaves a short silent gap at the loop point on mobile browsers.
//   The file carries 0.08 s margins copied from the other end of the loop, so playing
//   [0.08 s, duration − 0.08 s] is exactly one seamless loop.
//   AudioContext uses latencyHint "playback": larger buffers, no dropouts on slow CPUs/emulators.
//
// Why ".bin" and not ".wav": on iOS Capacitor (WebViewAssetHandler.swift, isMediaExtension) answers
// wav/mp3/m4a… without an HTTP status, so fetch() sees status 0 and ok = false, though the file is there.
// The app then never played the recordings on an iPhone. Checked in real WebKit on every iOS build
// (ios/scripts/ses_testi.swift). A sound that can't be played says so; nothing stands in for it.
//
// Recordings, trimmed, levelled and made into seamless loops:
//   rain  — "Lo-fi Rain Sounds" by Dragon Studio, Pixabay sound 444804 (Pixabay Content License). 60 s loop;
//           the recording's mains hum (50 Hz and its harmonics up to 1 kHz) is notched out.
//   fire  — "Christmas Fireplace Loop (original noise)" by king_of_the_christmas, Pixabay sound 178209
//           (Pixabay Content License: free to use in the app, no attribution required). 60 s loop.
//   Both keep the recordings' full quality (44.1 kHz stereo: the crackle and the drops live above 11 kHz,
//   so a 22 kHz mono file sounds muffled).
//
// One engine at a time. The strategy view "holds" it while mounted and "releases" it on
// cleanup; an in-place re-render (cleanup + mount in the same tick) keeps it playing, while
// leaving the screen stops it, drops the decoded audio and closes the AudioContext.

const FILES = { rain: "yagmur", fire: "ates" };
const MARGIN = 0.08; // seconds of loop padding at each end of the file
const urlOf = sound => new URL(`audio/${FILES[sound]}.bin`, document.baseURI).href;
export const AMBIENT_SOUNDS = Object.keys(FILES);
const FADE = 0.3; // seconds, in and out: no click
export const DEFAULT_VOLUME = 0.55;

let engine = null;           // { ctx, master, nodes, owner, sound, ready }
let pendingStop = null;
let volume = DEFAULT_VOLUME; // 0–1, kept for the app session
let paused = false;          // suspended because the user left the app (see pauseAmbient)
const encoded = new Map();   // sound -> the file's bytes; decoded audio is never kept after stop

async function loadRecording(ctx, sound) {
  let bytes = encoded.get(sound);
  if (!bytes) {
    const response = await fetch(urlOf(sound));
    if (!response.ok && response.status !== 0) throw new Error(`${sound}: ${response.status}`); // 0: see ".bin" above
    bytes = await response.arrayBuffer();
  }
  // decodeAudioData detaches its input, so give it a copy and keep the original for next time.
  const buffer = await ctx.decodeAudioData(bytes.slice(0));
  encoded.set(sound, bytes);
  return buffer;
}

function playRecording(ctx, buffer, destination) {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = MARGIN;
  source.loopEnd = buffer.duration - MARGIN;
  source.connect(destination);
  source.start(0, MARGIN);
  return [source];
}

function fadeIn({ ctx, master }) {
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(0, now);
  master.gain.linearRampToValueAtTime(volume, now + FADE);
}

/** Starts `sound` ("rain" | "fire") for `owner` (a strategy slug). Call from a tap, so the browser allows audio.
 *  `onFail` runs if the recording can't be loaded or decoded; the sound is stopped by then. */
export function startAmbient(owner, sound, onFail) {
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
  const current = { ctx, master, nodes: [], owner, sound, ready: false };
  engine = current;
  notify();

  loadRecording(ctx, sound)
    .then(buffer => {
      if (engine !== current) return; // stopped while loading
      current.nodes = playRecording(ctx, buffer, master);
      current.ready = true;
      fadeIn(current);
    })
    .catch(error => {
      console.error("[ambient]", error);
      if (engine !== current) return;
      stopAmbient();
      onFail?.();
    });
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

export function setAmbientVolume(value) {
  volume = Math.min(1, Math.max(0, value));
  if (engine && engine.ready) engine.master.gain.setTargetAtTime(volume, engine.ctx.currentTime, 0.05);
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
