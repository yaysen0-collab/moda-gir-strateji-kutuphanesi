// Turning a magazine page with the finger (views/magazine.js). The sheet folds along a vertical line:
// left of the fold the page stays flat, the part right of it is folded over and shows its back, and the
// next page appears underneath. `p` runs from 0 (flat) to 1 (turned); going back plays it in reverse.
const RATIO = 210 / 297; // A4
const TURN_MS = 480;
const ease = x => 1 - (1 - x) ** 3;

export function pageTurner(track, { start, canDrag, onTurn }) {
  const stage = track.querySelector("[data-stage]");
  const flap = track.querySelector("[data-flap]");
  const fold = track.querySelector("[data-fold]");
  const pages = [...stage.querySelectorAll(".mag-page")];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let page = start;
  let width = 1;
  let turn = null; // { leaf, from, to, p }: `leaf` is the sheet that moves
  let frame = 0;
  let drag = null;

  // Images load only around the page being read.
  const load = n => {
    const img = pages[n - 1]?.querySelector("img[data-src]");
    if (!img) return;
    img.src = img.dataset.src;
    img.removeAttribute("data-src");
  };

  function rest() {
    cancelAnimationFrame(frame);
    turn = null;
    flap.hidden = fold.hidden = true;
    pages.forEach((el, i) => {
      el.classList.toggle("is-top", i + 1 === page);
      el.classList.remove("is-under");
      el.style.clipPath = "";
    });
    [page, page + 1, page - 1].forEach(load);
  }

  function begin(to) {
    rest();
    load(to);
    const leaf = Math.min(page, to);
    turn = { leaf, from: page, to, p: to >= page ? 0 : 1 };
    pages.forEach((el, i) => {
      el.classList.toggle("is-top", i + 1 === leaf);
      el.classList.toggle("is-under", i + 1 === Math.max(page, to) && page !== to);
    });
    flap.firstElementChild.src = pages[leaf - 1].querySelector("img").src;
    flap.hidden = fold.hidden = false;
    draw(turn.p);
  }

  function draw(p) {
    turn.p = p;
    pages[turn.leaf - 1].style.clipPath = `inset(0 ${p * 100}% 0 0)`;
    flap.style.transform = `translateX(${width * (1 - 2 * p)}px)`;
    flap.style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`;
    fold.style.transform = `translateX(${width * (1 - p)}px) scaleX(${Math.min(1, p * 4)})`;
    fold.style.opacity = String(Math.min(1, (1 - p) * 5));
  }

  /** Plays the rest of the turn; `done` false lets the sheet fall back. */
  function settle(done) {
    const { from, to, leaf, p } = turn;
    const end = (done ? to : from) > leaf ? 1 : 0;
    const finish = () => {
      if (done && to !== from) { page = to; onTurn(page); }
      rest();
    };
    if (still.matches) { finish(); return; }
    const ms = Math.max(160, TURN_MS * Math.abs(end - p));
    const t0 = performance.now();
    turn.finish = finish;
    const tick = now => {
      const x = Math.min(1, Math.max(0, (now - t0) / ms));
      draw(p + (end - p) * ease(x));
      if (x < 1) frame = requestAnimationFrame(tick);
      else finish();
    };
    frame = requestAnimationFrame(tick);
  }

  // A new turn while the last one is still moving: the last one ends at once.
  const hurry = () => { if (turn?.finish) turn.finish(); };

  function go(n) {
    hurry();
    if (n < 1 || n > pages.length || n === page) return;
    begin(n);
    settle(true);
  }

  track.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button > 0 || !canDrag()) return;
    hurry();
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moving: false, lastX: event.clientX, lastAt: event.timeStamp, speed: 0 };
  });
  track.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.moving) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(event.clientY - drag.y)) return;
      const to = dx < 0 ? page + 1 : page - 1;
      if (to < 1) { drag = null; return; }
      drag.moving = true;
      drag.forward = dx < 0;
      drag.x = event.clientX;
      track.setPointerCapture(event.pointerId);
      begin(Math.min(to, pages.length)); // on the last page the sheet only lifts a little
      return;
    }
    const gap = event.timeStamp - drag.lastAt;
    if (gap > 0) drag.speed = (event.clientX - drag.lastX) / gap;
    drag.lastX = event.clientX;
    drag.lastAt = event.timeStamp;
    const part = Math.min(1, Math.max(0, (drag.forward ? -dx : dx) / width));
    if (turn.to === turn.from) draw(part * 0.08);
    else draw(drag.forward ? part : 1 - part);
  });
  const release = event => {
    if (!drag || event.pointerId !== drag.id) return;
    const { moving, forward, speed, lastAt } = drag;
    drag = null;
    if (!moving || !turn) return;
    const part = forward ? turn.p : 1 - turn.p;
    const along = event.timeStamp - lastAt > 90 ? 0 : forward ? -speed : speed; // held still before letting go
    settle(event.type === "pointerup" && turn.to !== turn.from && along > -0.3 && (part > 0.35 || along > 0.35));
  };
  track.addEventListener("pointerup", release);
  track.addEventListener("pointercancel", release);

  const fit = () => {
    const w = Math.min(track.clientWidth - 28, (track.clientHeight - 20) * RATIO);
    if (w <= 0) return;
    width = w;
    stage.style.width = `${w}px`;
    stage.style.height = `${w / RATIO}px`;
    if (turn) draw(turn.p);
  };
  const sizes = new ResizeObserver(fit);
  sizes.observe(track);
  fit();
  rest();

  /** A second finger came down: the sheet being turned falls back. */
  const cancel = () => {
    if (!drag) return;
    drag = null;
    if (turn) rest();
  };

  const step = by => { hurry(); go(page + by); }; // fast taps each count

  return { go, step, hurry, cancel, stop() { cancelAnimationFrame(frame); sizes.disconnect(); } };
}
