// The moving picture behind a focus sound: a fireplace for "fire", a wet window at night for "rain".
// Silent, square (it covers an upright and a sideways screen) and cut so the loop has no visible seam.
// Shown in the sound player while it plays (views/strategy.js) and behind the lock (focus-shield.js).
// Where a video may not play (Low Power Mode, reduced motion) its first frame stays as a still picture.
// Sources and licences: assets/sahneler/KAYNAKLAR.md.
import { html } from "./html.js";
import fire from "../assets/sahneler/ates.mp4";
import fireStill from "../assets/sahneler/ates.webp";
import rain from "../assets/sahneler/yagmur.mp4";
import rainStill from "../assets/sahneler/yagmur.webp";

const SCENES = { fire: { src: fire, still: fireStill }, rain: { src: rain, still: rainStill } };

/** The video as markup; nothing is loaded but the still until playScene. */
export const sceneVideo = (sound, className) => html`
  <video class="scene ${className}" data-scene="${sound}" src="${SCENES[sound].src}" poster="${SCENES[sound].still}"
    muted loop playsinline disablepictureinpicture disableremoteplayback preload="none" tabindex="-1" aria-hidden="true"></video>`;

/** Plays or pauses a scene; `sound` switches it to the other one. Call from the tap itself when there is one. */
export function playScene(video, on, sound = video.dataset.scene) {
  if (video.dataset.scene !== sound) {
    video.dataset.scene = sound;
    video.poster = SCENES[sound].still;
    video.src = SCENES[sound].src;
  }
  video.toggleAttribute("data-on", on);
  if (!on) { video.pause(); return; }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  video.muted = true;
  video.play().catch(() => {}); // not allowed right now: the still stays
}

// iOS stops videos while the app is in the background.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") document.querySelectorAll("video[data-on]").forEach(video => playScene(video, true));
});
