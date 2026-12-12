// Kopya: app/src/tape-music.js (web-icerik-aktar.py yazar, elle düzenleme).
// The quiet music on the cassette: three instrumentals that play one after the other, round and round.
// Shared by the app (music.js) and the website (assets/js/site.js; copied by web-icerik-aktar.py): no imports here.
//
// Public domain (CC0 1.0): free for any use, no attribution needed. Levelled to −20 LUFS, short fades, 96 kbit/s MP3.
//   kaset-1 "First Snow", HoliznaCC0: https://opengameart.org/content/lo-fi-and-chill-collection
//   kaset-2 "Cat caffe", TAD:         https://opengameart.org/content/lofi-compilation
//   kaset-3 "Love", HoliznaCC0:       https://opengameart.org/content/relaxing-instrumentals-collection
//
// Fetched and decoded one at a time, only when first played. In the app the files end in ".bin" (see ambient.js).
// Pausing suspends the AudioContext, so the music goes on from the same note.

const TRACKS = 3;
const LOUDNESS = 0.75; // "quiet music in the room" with both knobs straight up

/** `url(n)`: address of track n (1–3). `levels`: the two knobs (deck-controls.js), 0–1; 0.5 = normal. */
export function createMusic({ url, levels }) {
  let ctx = null;
  let out = null;      // { input, master, gains, meters }
  let source = null;   // the track being played
  let track = 0;
  let wanted = false;
  let turn = 0;        // raised by every change of track, so a late download is dropped
  let resting = 0;
  const files = new Map();

  function open() {
    if (ctx) return true;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    try { ctx = new Context({ latencyHint: "playback" }); } catch { ctx = new Context(); }
    const input = ctx.createGain(), master = ctx.createGain();
    input.channelCount = 2;
    input.channelCountMode = "explicit";
    const splitter = ctx.createChannelSplitter(2), merger = ctx.createChannelMerger(2);
    input.connect(splitter);
    const gains = [], meters = [];
    for (const side of [0, 1]) {
      const meter = ctx.createAnalyser(), gain = ctx.createGain();
      meter.fftSize = 2048;
      splitter.connect(meter, side);
      splitter.connect(gain, side);
      gain.connect(merger, 0, side);
      gains.push(gain);
      meters.push(meter);
    }
    master.gain.value = 0;
    merger.connect(master).connect(ctx.destination);
    out = { input, master, gains, meters };
    applyLevels();
    return true;
  }

  function applyLevels() {
    out?.gains.forEach((gain, i) => gain.gain.setTargetAtTime(Math.min(2, (levels[i] * 2) ** 1.6), ctx.currentTime, 0.03));
  }

  function fade(to, seconds) {
    const now = ctx.currentTime, gain = out.master.gain;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(gain.value, now);
    gain.linearRampToValueAtTime(to, now + seconds);
  }

  function drop() {
    turn += 1;
    if (!source) return;
    source.onended = null;
    try { source.stop(); } catch { /* not started */ }
    source.disconnect();
    source.buffer = null;
    source = null;
  }

  async function load(delay) {
    drop();
    const mine = turn, n = track + 1, from = ctx.currentTime;
    try {
      let bytes = files.get(n);
      if (!bytes) {
        const response = await fetch(url(n));
        if (!response.ok && response.status !== 0) throw new Error(`${url(n)}: ${response.status}`);
        bytes = await response.arrayBuffer();
        files.set(n, bytes);
      }
      if (mine !== turn) return;
      const buffer = await ctx.decodeAudioData(bytes.slice(0)); // decoding empties its input
      if (mine !== turn) return;
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.onended = () => { track = (track + 1) % TRACKS; load(0.6); };
      source.connect(out.input);
      source.start(Math.max(ctx.currentTime, from + delay));
    } catch (error) {
      console.error("[music]", error); // offline on the website: the deck works on without music
    }
  }

  function select(next) {
    track = (next + TRACKS) % TRACKS;
    if (wanted) load(0.2); else drop();
  }

  return {
    /** Starts or goes on. Call from a tap. `delay`: seconds to leave for the tape's own sounds. */
    play(delay = 0) {
      if (wanted && ctx?.state === "running") return;
      if (!open()) return;
      wanted = true;
      clearTimeout(resting);
      ctx.resume().catch(() => {});
      fade(LOUDNESS, 1.2);
      if (!source) load(delay);
    },
    pause() {
      if (!wanted) return;
      wanted = false;
      fade(0, 0.25);
      resting = setTimeout(() => ctx.suspend().catch(() => {}), 300);
    },
    /** The tape is stopped or taken out: next time it starts from the beginning. */
    stop() {
      this.pause();
      if (!ctx) return;
      setTimeout(() => { if (!wanted) drop(); }, 280);
    },
    next() { select(track + 1); },
    /** To the start of the track; pressed again within its first seconds, to the one before. */
    back() {
      const now = performance.now();
      select(now - (this.backAt ?? -1e6) < 4000 ? track - 1 : track);
      this.backAt = now;
    },
    applyLevels,
    get playing() { return wanted; },
    get track() { return track + 1; },
    /** How strong each side is right now, around 0–1.2, before the knobs; null while nothing is heard. */
    meter() {
      if (!wanted || !source || ctx.state !== "running") return null;
      const samples = new Float32Array(2048);
      const sides = out.meters.map(meter => {
        meter.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const value of samples) sum += value * value;
        return Math.min(1.25, Math.sqrt(Math.sqrt(sum / samples.length) / 0.1) * 0.85);
      });
      return sides;
    },
  };
}
