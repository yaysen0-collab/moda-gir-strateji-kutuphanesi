// A story read aloud by the phone's own voice (ios/App/App/ReaderPlugin.swift); nothing is sent anywhere.
// It goes on with the screen locked. In the browser preview the browser's voice stands in for it.
import { registerPlugin } from "@capacitor/core";
import { BRAND, lang } from "./i18n.js";
import { isNative } from "./device.js";

const Reader = registerPlugin("ModaGirReader");
const LANGUAGE = { tr: "tr-TR", en: "en-US", es: "es-ES" }[lang];

let state = "off"; // "playing" | "paused" | "off"
let part = 0;
let run = 0; // answers about an earlier reading are ignored
let screen = null;
const others = new Set();

export const isReading = () => state === "playing";
/** Called when reading starts, pauses or ends (music.js: the tape is quiet meanwhile). */
export const onReadingChange = fn => { others.add(fn); };

function set(nextState, nextPart = part) {
  const changed = nextState !== state;
  state = nextState;
  part = nextPart;
  screen?.({ state, part });
  if (changed) others.forEach(fn => fn());
  if (state === "off") screen = null;
}

let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  Reader.addListener("reader", answer => { if (screen) set(answer.state, answer.part); });
  // Events can be lost while the phone is locked.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !screen) return;
    Reader.status().then(answer => { if (screen) set(answer.state, answer.part); }).catch(() => {});
  });
}

/** Starts reading `parts` in order. `onChange({ state, part })` follows it until "off". Resolves to false when it can't. */
export async function readAloud({ title, parts, onChange }) {
  await stopReading();
  const mine = ++run;
  screen = onChange;
  set("playing", 0);
  try {
    if (isNative) {
      listen();
      await Reader.start({ title, artist: BRAND, parts, language: LANGUAGE });
      if (mine !== run) return true; // stopped (and told so) while it was starting
    } else {
      browserRead(parts, mine);
    }
    return true;
  } catch {
    if (mine === run) set("off");
    return false;
  }
}

export function pauseReading() {
  if (state !== "playing") return;
  if (isNative) Reader.pause().catch(() => {}); else speechSynthesis.pause();
  set("paused");
}

export function resumeReading() {
  if (state !== "paused") return;
  if (isNative) Reader.resume().catch(() => {}); else speechSynthesis.resume();
  set("playing");
}

export async function stopReading() {
  if (state === "off") return;
  run++;
  set("off");
  if (isNative) await Reader.stop().catch(() => {}); else speechSynthesis.cancel();
}

function browserRead(parts, mine) {
  speechSynthesis.cancel();
  parts.forEach((text, i) => {
    const line = new SpeechSynthesisUtterance(text);
    line.lang = LANGUAGE;
    line.onstart = () => { if (mine === run) set(state, i); };
    if (i === parts.length - 1) line.onend = () => { if (mine === run) set("off"); };
    speechSynthesis.speak(line);
  });
}
