// The "move" action: an inline SVG figure doing a slow squat (about 3 s per rep) inside a
// pulse ring, shown on its own full-screen cassette scene (views/move.js) with a countdown.
// No image files; the motion is CSS transforms only (see .move-* in styles/app.css) and the
// figure stands still when reduced motion is on.
import { raw } from "./html.js";
import { t } from "./i18n.js";

// The figure is drawn standing, side view facing right. Joints are nested groups so each
// rotation is relative to its parent: ankle → shin → knee → thigh → hip → torso → shoulder → arm.
export const SQUAT_FIGURE = raw(`
<svg class="move-figure" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
  <circle class="move-ring" cx="60" cy="62" r="46"/>
  <circle class="move-ring move-ring-late" cx="60" cy="62" r="46"/>
  <line class="move-ground" x1="30" y1="106" x2="90" y2="106"/>
  <g class="move-body">
    <line x1="60" y1="104" x2="70" y2="104"/>
    <g class="move-shin">
      <line x1="60" y1="104" x2="60" y2="80"/>
      <g class="move-thigh">
        <line x1="60" y1="80" x2="60" y2="56"/>
        <g class="move-torso">
          <line x1="60" y1="56" x2="60" y2="31"/>
          <circle class="move-head" cx="60" cy="21" r="7"/>
          <g class="move-arm"><line x1="60" y1="33" x2="60" y2="54"/></g>
        </g>
      </g>
    </g>
  </g>
</svg>`);

const secondsText = seconds => (seconds % 60 ? t("{n} sn", { n: seconds }) : t("{n} dk", { n: seconds / 60 }));
export const moveMeta = action => `${secondsText(action.seconds)} · ${t("tam ekran kaset")}`;
export const moveLength = ({ seconds }) =>
  seconds % 60 ? t("{n} saniyelik hareket kaseti", { n: seconds }) : t("{n} dakikalık hareket kaseti", { n: seconds / 60 });

// One movement tape at a time, kept outside the view so pausing (an in-place update) and a
// quick re-render keep it. { slug, seconds, endAt, pausedRemaining }
let run = null;

export const currentMove = slug => (run?.slug === slug ? run : null);

export function startMove(slug, seconds) {
  run = { slug, seconds, endAt: Date.now() + seconds * 1000, pausedRemaining: null };
  return run;
}

export const moveRemaining = (r = run, now = Date.now()) =>
  !r ? 0 : r.pausedRemaining ?? Math.max(0, r.endAt - now);

export function pauseMove() {
  if (run && run.pausedRemaining == null) run.pausedRemaining = moveRemaining(run);
}

export function resumeMove() {
  if (run && run.pausedRemaining != null) {
    run.endAt = Date.now() + run.pausedRemaining;
    run.pausedRemaining = null;
  }
}

/** Leaving the scene ejects the tape: coming back starts fresh. */
export function ejectMove(slug) {
  if (run?.slug === slug) run = null;
}
