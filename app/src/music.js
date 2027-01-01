// When the cassette's music plays in the app (tape-music.js plays it). One rule, checked on every change:
// the tape is in and not paused, sound is on, the app is in front, and nothing else needs the ears.
import { isAmbience, isDeckPaused } from "./cassette.js";
import { levels, showMuted } from "./deck-controls.js";
import { isPlaying as ambientPlaying, onAmbientChange } from "./ambient.js";
import { currentSession, isOpen, isPaused } from "./timer.js";
import { isReading, onReadingChange } from "./read-aloud.js";
import { getState, setSetting } from "./store.js";
import { createMusic } from "./tape-music.js";

const music = createMusic({ url: n => new URL(`audio/tape-${n}.bin`, document.baseURI).href, levels });
const QUIET = /^#?\/(?:ritim|hareket)\//; // the rhythm exercise is played by ear; the movement tape has its own pace
let forSession = false; // turned on from the timer, without a tape in: plays on the timer only
const onTimer = () => location.hash === "#/odak";

const soundOn = () => getState().settings.sound !== false;
const tapeRuns = () => isAmbience() && !isDeckPaused();

function wanted() {
  const session = currentSession();
  if (!session) forSession = false;
  if (!tapeRuns() && !(forSession && onTimer())) return false;
  if (session && (isOpen() || (onTimer() && isPaused(session)))) return false;
  return !QUIET.test(location.hash);
}

/** Brings the music in line with the app. `delay`: seconds for the tape to click into place first. */
export function syncMusic({ delay = 0 } = {}) {
  const want = wanted();
  if (want && soundOn() && !document.hidden && !ambientPlaying() && !isReading()) music.play(delay);
  else if (!isAmbience() && !forSession) music.stop();
  else music.pause();
  showMuted(!soundOn() || (onTimer() && !tapeRuns() && !forSession));
}

/** The speaker button, on the deck and on the timer. */
export function toggleSound() {
  const on = soundOn();
  const inSession = onTimer() && currentSession();
  if (inSession && on && !tapeRuns() && !forSession) forSession = true; // sound is on, but no tape: start one
  else {
    setSetting("sound", !on);
    if (inSession && !on && !tapeRuns()) forSession = true;
  }
  syncMusic();
}

export const musicTransport = { next: () => music.next(), back: () => music.back(), stop: () => music.stop(), levels: () => music.applyLevels(), meter: () => music.meter() };

onAmbientChange(() => syncMusic());
onReadingChange(() => syncMusic());
document.addEventListener("visibilitychange", () => syncMusic());
