// Zooming a magazine page (views/magazine.js), as in Photos: a double tap goes to the spot that was tapped and
// back, two fingers zoom in and out, one finger moves the enlarged page. The page is scaled with a transform
// around the middle of the track; x and y are how far its centre has moved. Turning the page is page-turn.js.
const MAX = 4;
const TAPPED = 2.4; // what a double tap zooms to
const TAP_MS = 320;
const MOVE_MS = 260;
const ease = k => 1 - (1 - k) ** 3;

/** `onPinch`: two fingers are down, so a page turn that one of them began is called off. */
export function pageZoom(track, { onPinch }) {
  const stage = track.querySelector("[data-stage]");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const fingers = new Map(); // pointer id -> { x, y } from the middle of the track
  let now = { s: 1, x: 0, y: 0 };
  let frame = 0;
  let pinch = null; // { gap, mid, from }
  let tap = null; // the last finger that went down: { x, y, at, still }
  let lastTap = null;
  let speed = { x: 0, y: 0, at: 0 };

  const middle = event => {
    const box = track.getBoundingClientRect();
    return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
  };
  const between = (v, room) => Math.min(room, Math.max(-room, v));
  /** Keeps the enlarged page over the track: no empty space beside it. */
  const kept = ({ s, x, y }) => ({
    s,
    x: between(x, Math.max(0, (stage.offsetWidth * s - track.clientWidth) / 2)),
    y: between(y, Math.max(0, (stage.offsetHeight * s - track.clientHeight) / 2)),
  });
  /** The view at scale `s` in which the spot under `from` is under `to`. */
  const around = (view, s, from, to = from) => ({ s, x: to.x - (from.x - view.x) * s / view.s, y: to.y - (from.y - view.y) * s / view.s });

  function put(view) {
    now = view;
    stage.style.transform = view.s === 1 && !view.x && !view.y ? "" : `translate(${view.x}px, ${view.y}px) scale(${view.s})`;
  }
  function moveTo(target) {
    cancelAnimationFrame(frame);
    if (still.matches) { put(target); return; }
    const from = now;
    const t0 = performance.now();
    const tick = time => {
      const k = ease(Math.min(1, Math.max(0, (time - t0) / MOVE_MS)));
      put(k === 1 ? target : { s: from.s + (target.s - from.s) * k, x: from.x + (target.x - from.x) * k, y: from.y + (target.y - from.y) * k });
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  /** A finger that lets go while moving: the page glides on a little. */
  function glide() {
    let { x, y } = speed;
    let last = performance.now();
    const tick = time => {
      const ms = Math.min(40, Math.max(0, time - last));
      last = time;
      put(kept({ s: now.s, x: now.x + x * ms, y: now.y + y * ms }));
      const slow = 0.995 ** ms;
      x *= slow; y *= slow;
      if (Math.hypot(x, y) > 0.03) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  const isZoomed = () => now.s > 1;

  const startPinch = () => {
    const [a, b] = [...fingers.values()];
    pinch = { gap: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, from: now };
  };

  track.addEventListener("pointerdown", event => {
    if (event.button > 0) return;
    cancelAnimationFrame(frame);
    const at = middle(event);
    fingers.set(event.pointerId, at);
    track.setPointerCapture(event.pointerId);
    speed = { x: 0, y: 0, at: event.timeStamp };
    tap = fingers.size === 1 ? { ...at, at: event.timeStamp, still: true } : null;
    if (fingers.size === 2) { onPinch(); startPinch(); }
  });
  track.addEventListener("pointermove", event => {
    const old = fingers.get(event.pointerId);
    if (!old) return;
    const at = middle(event);
    fingers.set(event.pointerId, at);
    if (tap && Math.hypot(at.x - tap.x, at.y - tap.y) > 10) tap.still = false;
    if (pinch) {
      const [a, b] = [...fingers.values()];
      const s = Math.min(MAX, Math.max(0.85, pinch.from.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.gap));
      const view = around(pinch.from, s, pinch.mid, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      put(s > 1 ? kept(view) : { s, x: 0, y: 0 });
    } else if (isZoomed()) {
      const ms = Math.max(1, event.timeStamp - speed.at);
      speed = { x: (at.x - old.x) / ms, y: (at.y - old.y) / ms, at: event.timeStamp };
      put(kept({ s: now.s, x: now.x + at.x - old.x, y: now.y + at.y - old.y }));
    }
  });
  const lift = event => {
    if (!fingers.delete(event.pointerId)) return;
    if (pinch) {
      if (fingers.size >= 2) { startPinch(); return; }
      pinch = null;
      speed = { x: 0, y: 0, at: event.timeStamp }; // the finger still down goes on moving the page
      if (now.s < 1.08) moveTo({ s: 1, x: 0, y: 0 });
      return;
    }
    const tapped = event.type === "pointerup" && tap?.still && event.timeStamp - tap.at < TAP_MS ? tap : null;
    tap = null;
    if (!tapped) {
      lastTap = null;
      if (isZoomed() && event.timeStamp - speed.at < 60 && Math.hypot(speed.x, speed.y) > 0.1 && !still.matches) glide();
      return;
    }
    if (lastTap && tapped.at - lastTap.at < TAP_MS + 80 && Math.hypot(tapped.x - lastTap.x, tapped.y - lastTap.y) < 36) {
      lastTap = null;
      moveTo(isZoomed() ? { s: 1, x: 0, y: 0 } : kept(around(now, TAPPED, tapped)));
    } else {
      lastTap = tapped;
    }
  };
  track.addEventListener("pointerup", lift);
  track.addEventListener("pointercancel", lift);
  // Two fingers on a laptop's trackpad.
  track.addEventListener("wheel", event => {
    if (!event.ctrlKey) return;
    event.preventDefault();
    const s = Math.min(MAX, Math.max(1, now.s * Math.exp(-event.deltaY / 200)));
    put(kept(around(now, s, middle(event))));
  }, { passive: false });

  /** Back to the whole page at once (before a page turn, or when the screen turns). */
  const reset = () => { cancelAnimationFrame(frame); pinch = null; put({ s: 1, x: 0, y: 0 }); };
  window.addEventListener("resize", reset);
  return { isZoomed, reset, stop() { cancelAnimationFrame(frame); window.removeEventListener("resize", reset); } };
}
