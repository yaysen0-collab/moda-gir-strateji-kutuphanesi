// The road of the "Pushing my limits" series (#/seri while a series is on): one stop per day, winding up
// from a house at night to the sunrise on the last day. Today's stop does everything:
//   own limit       1st tap: write today's goal. 2nd tap, later: done / not done (or a timer, or a new goal).
//   founder's plan  the tap opens the day's own screen (#/seri/gun).
// Writing a goal never counts as doing it: the traveller walks only after "I did it". Tapping a stop
// already passed shows what was done there.
// Performance: the landscape is drawn in slices, only the ones near the screen (a series may last a year).
import { currentSession, startSession } from "./timer.js";
import { endRunningSession } from "./ask.js";
import { haptic } from "./device.js";
import { FILMING, nextFilmingDay, onHold } from "./filming.js";
import { html, raw } from "./html.js";
import { detailBar } from "./navbar.js";
import {
  DEFAULT_REMIND, GOAL_MAX, L, OWN_MINUTES, askOf, clearPending, doneForToday, goalSet, isRestDay, noteDue, pushOf,
  recordDay, series, seriesDays, setGoal, setMissed, setNote, todayMinutes,
} from "./series.js";
import cabin from "./assets/road/cabin.svg";
import campfire from "./assets/road/campfire.svg";
import climber from "./assets/road/climber.svg?raw";
import flag from "./assets/road/flag.svg";
import lantern from "./assets/road/lantern.svg";
import signpost from "./assets/road/signpost.svg";
import stones from "./assets/road/stones.svg";
import tent from "./assets/road/tent.svg";

const GAP = 132; // between two stops
const FOOT = 220; // below the first step: the house the road leaves from
const HEAD = 330; // above the last stop: the sun
const SLICE = 640;
const WALK_MS = 2800; // whole strides of .7s (series.css), so the last step lands on the stop
const MIN = L({ tr: "dk", en: "min", es: "min" });
const DAY = L({ tr: "Gün {d}", en: "Day {d}", es: "Día {d}" });

// Night at the bottom, sunrise at the top.
const LAND = ["#1a1233", "#2a1c58", "#4b3182", "#7d3f7f", "#c9655f", "#e79a55"];
const TREES = ["#0e0919", "#170f35", "#2c1c59", "#54295c", "#8f4350", "#b66a3e"];

let walkDay = 0; // a day closed on another screen: walk there when the road opens
let sheet = ""; // the open panel: "goal", "ask", "timer" or none

/** The traveller walks to `day` the next time the road is shown. */
export const walkOnArrival = day => { walkDay = day; };
/** Today's goal panel is open the next time the road is shown (after the founder's weekly note). */
export const openGoalOnArrival = () => { sheet = "goal"; };

const mix = (a, b, t) => {
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const [from, to] = [rgb(a), rgb(b)];
  return `rgb(${from.map((v, i) => Math.round(v + (to[i] - v) * t))})`;
};
const ramp = (colors, t) => {
  const n = Math.min(1, Math.max(0, t)) * (colors.length - 1);
  const i = Math.min(colors.length - 2, Math.floor(n));
  return mix(colors[i], colors[i + 1], n - i);
};
/** The same "random" number for the same seed: the landscape never changes between visits. */
const rnd = seed => { const x = Math.sin(seed * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x); };

const treeSvg = (x, y, s, color) => `<path fill="${color}" d="M${x} ${y - 44 * s}l${12 * s} ${20 * s}h${-5 * s}l${9 * s} ${18 * s}h${-13 * s}v${6 * s}h${-6 * s}v${-6 * s}h${-13 * s}l${9 * s} ${-18 * s}h${-5 * s}z"/>`;
/** A drawing from assets/road, standing at (x, y): its bottom centre. `ratio`: height / width. */
const picture = (href, ratio, width) => (x, y) => `<image href="${href}" x="${x - width / 2}" y="${y - width * ratio}" width="${width}" height="${width * ratio}"/>`;
const CABIN = picture(cabin, 168 / 276, 156);
const TENT = picture(tent, 196 / 244, 104);
const CAMPFIRE = picture(campfire, 216 / 200, 44);
const SIGNPOST = picture(signpost, 206 / 158, 54);
const LANTERN = picture(lantern, 200 / 120, 48);
const STONES = picture(stones, 150 / 140, 40);
const FLAG = picture(flag, 206 / 130, 58);
const shadow = (x, y, rx) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * .13}" fill="#0b0620" opacity=".38"/>`;
const TRAVELLER = raw(climber);
const CALENDAR = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 2.8v4M16 2.8v4"/></svg>');

/** Where everything is, for a road of `days` stops on a screen `width` wide. */
function geometry(days, width) {
  const height = HEAD + FOOT + days * GAP;
  const stop = d => ({ x: width / 2 + Math.sin(d * 1.02 + .5) * width * .27, y: height - FOOT - d * GAP });
  const curve = d => {
    const [a, b] = [stop(d - 1), stop(d)];
    const middle = (a.y + b.y) / 2;
    return `M${a.x} ${a.y}C${a.x} ${middle} ${b.x} ${middle} ${b.x} ${b.y}`;
  };
  const roadX = y => {
    const d = (height - FOOT - y) / GAP;
    const i = Math.floor(d);
    const t = d - i;
    return stop(i).x + (stop(i + 1).x - stop(i).x) * t * t * (3 - 2 * t);
  };
  /** The days whose stop lies between two heights, with one extra on each side. */
  const between = (top, bottom) => {
    const from = Math.max(1, Math.floor((height - FOOT - bottom) / GAP) - 1);
    const to = Math.min(days, Math.ceil((height - FOOT - top) / GAP) + 1);
    return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
  };
  return { days, width, height, stop, curve, roadX, between };
}

/** One slice of the landscape with its piece of the road. `closed`: the last day walked. */
function sliceSvg(geo, index, closed, state) {
  const { width: w, height: h, stop } = geo;
  const top = index * SLICE;
  const bottom = Math.min(h, top + SLICE);
  const light = y => 1 - y / h;
  let s = `<rect y="${top}" width="${w}" height="${bottom - top}" fill="${ramp(LAND, light(bottom))}"/>`;
  if (!index) {
    s = `<defs><linearGradient id="road-sky" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#f08a5d"/><stop offset="1" stop-color="#ffd27a"/></linearGradient><radialGradient id="road-sun"><stop offset="0" stop-color="#fffbe0"/><stop offset=".32" stop-color="#fff0ae"/><stop offset=".34" stop-color="#ffe9a077"/><stop offset="1" stop-color="#ffe08a00"/></radialGradient></defs>
      <rect width="${w}" height="${bottom}" fill="url(#road-sky)"/><circle cx="${w / 2}" cy="200" r="190" fill="url(#road-sun)"/>`;
  }
  s += `<defs><radialGradient id="road-glow-${index}"><stop offset="0" stop-color="#ffc766" stop-opacity=".6"/><stop offset=".4" stop-color="#ff9d4d" stop-opacity=".22"/><stop offset="1" stop-color="#ff9d4d" stop-opacity="0"/></radialGradient></defs>`;
  /** Warm light in the air and, flatter, on the ground. */
  const glow = (x, y, rx, ry = rx) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#road-glow-${index})"/>`;
  const tree = (x, y, size) => treeSvg(x, y, size, ramp(TREES, light(y)));
  // Everything stands in the landscape: trees behind it, a shadow under it, its light on the ground.
  const cabinAt = (x, y) => tree(x - 66, y - 12, 1.7) + tree(x + 58, y - 16, 1.9) + tree(x + 82, y - 6, 1.3) + glow(x + 12, y - 30, 120, 74) + shadow(x, y - 1, 84) + CABIN(x, y) + glow(x + 1, y + 4, 62, 15) + tree(x - 80, y + 10, 1.1);
  const campAt = (x, y) => tree(x - 58, y - 14, 1.5) + tree(x - 6, y - 24, 1.7) + glow(x + 54, y - 12, 88, 66) + shadow(x - 12, y - 4, 56) + TENT(x - 14, y) + glow(x + 54, y + 6, 50, 13) + CAMPFIRE(x + 54, y + 10);
  const signpostAt = (x, y) => shadow(x, y - 3, 26) + SIGNPOST(x, y);
  const lanternAt = (x, y) => glow(x + 9, y - 46, 62) + shadow(x - 8, y - 3, 18) + LANTERN(x, y) + glow(x + 6, y, 44, 11);
  const stonesAt = (x, y) => shadow(x, y - 3, 22) + STONES(x, y);
  const start = stop(0);
  const aside = (x, share) => (x < w / 2 ? x + w * share : x - w * share);
  const home = { x: Math.min(w - 84, Math.max(84, aside(start.x, .36))), y: start.y + 44 };
  /** The camp (tent and fire, from x - 66 to x + 76) in the middle of the wider side of the stop, never off the screen. */
  const campX = x => Math.min(w - 80, Math.max(70, (x < w / 2 ? (x + 34 + w) / 2 : (x - 34) / 2) - 5));
  /** What stands beside the road at a day: a camp on rest days, now and then a signpost, a lantern or stones. */
  const decor = d => {
    if (d < 1 || d >= geo.days) return null;
    if (isRestDay(d, state)) { const p = stop(d); return { x: campX(p.x), y: p.y + 30, art: campAt }; }
    const art = { 3: signpostAt, 5: lanternAt, 9: lanternAt, 10: signpostAt, 12: stonesAt }[d % 14];
    const y = stop(d).y - GAP / 2;
    // On the side the road bends away from.
    return art ? { x: Math.min(w - 32, Math.max(32, geo.roadX(y) + (stop(d + 1).x < stop(d).x ? 100 : -100))), y: y + 22, art } : null;
  };
  const taken = (x, y) => {
    const near = (p, room) => p && Math.abs(x - p.x) < room && y > p.y - 100 && y < p.y + 62;
    const d = Math.round((h - FOOT - y) / GAP);
    return near(home, 104) || [d - 1, d, d + 1].some(i => near(decor(i), isRestDay(i, state) ? 100 : 48));
  };
  // Ridges from far (top) to near (bottom), each with its trees.
  for (let k = Math.max(1, Math.floor((top - 600) / 190)); 250 + (k - 1) * 190 < Math.min(h, bottom + 80); k++) {
    const y = 250 + (k - 1) * 190;
    const a = 26 + rnd(k) * 34;
    const b = 20 + rnd(k + 50) * 40;
    s += `<path fill="${ramp(LAND, light(y))}" d="M0 ${y + a}C${w * .2} ${y - b} ${w * .35} ${y - b} ${w * .5} ${y + 10}S${w * .82} ${y - a} ${w} ${y + b}V${y + 240}H0z"/>`;
    for (let i = 0; i < 9; i++) {
      const x = rnd(k * 10 + i) * w;
      const ty = y + 45 + rnd(k * 20 + i) * 120;
      if (Math.abs(x - geo.roadX(ty)) > 56 && Math.abs(x - geo.roadX(ty - 30)) > 50 && !taken(x, ty)) s += treeSvg(x, ty, .65 + rnd(k + i * 7) * .65, ramp(TREES, light(ty)));
    }
  }
  for (let i = 0; i < 14; i++) {
    const y = top + rnd(index * 40 + i) * SLICE;
    if (light(y) < .55) s += `<circle cx="${rnd(index * 60 + i + 500) * w}" cy="${y}" r="${.7 + rnd(i) * 1.1}" fill="#fff" opacity="${.25 + rnd(i + 9) * .45}"/>`;
  }
  if (bottom > h - FOOT - 90) s += cabinAt(home.x, home.y);
  const days = geo.between(top, bottom);
  for (const d of days) { const spot = decor(d); if (spot) s += spot.art(spot.x, spot.y); }
  const road = days.map(geo.curve).join("");
  const walked = days.filter(d => d <= closed).map(geo.curve).join("");
  s += `<g fill="none" stroke-linecap="round"><path d="${road}" stroke="#0005" stroke-width="30"/><path d="${road}" stroke="#f3e9ff" stroke-opacity=".3" stroke-width="22"/><path d="${road}" stroke="#fff" stroke-opacity=".5" stroke-width="2.5" stroke-dasharray="8 13"/><path d="${walked}" stroke="#bef264" stroke-width="9"/></g>`;
  if (!index) {
    const p = stop(geo.days);
    s += FLAG(p.x + 8, p.y - 14);
  }
  return `<svg class="road-slice" style="top:${top}px" width="${w}" height="${bottom - top}" viewBox="0 ${top} ${w} ${bottom - top}" aria-hidden="true">${s}</svg>`;
}

const tick = path => raw(`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`);

export function roadView() {
  const first = series();
  const days = seriesDays(first);
  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="road" data-road>
        ${detailBar({ fallback: "/", always: true, dark: true, overlay: true, extra: html`
          <a class="road-calendar" href="#/seri/takvim" aria-label="${L({ tr: "Takvim", en: "Calendar", es: "Calendario" })}">${CALENDAR}</a>` })}
        <div class="road-map" data-map><div class="road-world" data-world>
          <div data-slices></div>
          <svg class="road-step" data-step aria-hidden="true"><path fill="none" stroke="#bef264" stroke-width="9" stroke-linecap="round"/></svg>
          <div data-stops></div>
          <div class="road-me" data-me aria-hidden="true">${TRAVELLER}</div>
        </div></div>
        <div class="road-foot" data-foot></div>
        <div data-panel></div>
      </div>`,
    mount(root, app) {
      const find = selector => root.querySelector(selector);
      const map = find("[data-map]");
      const me = find("[data-me]");
      const step = find("[data-step]");
      const stepPath = step.querySelector("path");
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const own = first.plan === "own";
      let geo = geometry(days, map.clientWidth || 390);
      let open = 0; // a passed stop whose card is shown
      let walking = 0; // the day being walked to right now
      let noteFor = 0; // "you made it": the day waiting for an optional note
      let popped = false;
      let drawn = "";

      const st = () => series();
      const closedDay = () => (walking ? walking - 1 : st().doneAt ? days : st().day - 1);
      const waiting = () => Boolean(walking || noteFor || st().doneAt || doneForToday(st()));
      /** The stop the screen is about: the one to do, or the last one reached. */
      const focusDay = () => (walking || noteFor || (waiting() ? closedDay() : st().day));

      // ---- drawing
      function drawSlices(force) {
        const from = Math.max(0, Math.floor((map.scrollTop - 200) / SLICE));
        const to = Math.min(Math.ceil(geo.height / SLICE) - 1, Math.floor((map.scrollTop + map.clientHeight + 200) / SLICE));
        const key = `${from}-${to}`;
        if (!force && key === drawn) return;
        drawn = key;
        let slices = "";
        for (let i = from; i <= to; i++) slices += sliceSvg(geo, i, closedDay(), st());
        find("[data-slices]").innerHTML = slices;
        drawStops(from * SLICE, (to + 1) * SLICE);
      }

      const sign = (day, kind, body) => {
        const p = geo.stop(day);
        const right = p.x < geo.width / 2;
        const room = (right ? geo.width - p.x : p.x) - 48;
        return html`<div class="road-sign ${kind}" ${kind.includes("is-today") ? raw("data-today-sign") : ""} style="top:${p.y}px;${right ? "left" : "right"}:${(right ? p.x : geo.width - p.x) + 34}px;max-width:${room}px">${body}</div>`;
      };

      function todaySign() {
        const state = st();
        if (waiting()) {
          const next = closedDay() + 1;
          return !walking && !noteFor && next <= days ? sign(next, "is-next", L({ tr: "Yarın", en: "Tomorrow", es: "Mañana" })) : "";
        }
        const [title, hint] = currentSession()?.series ? [state.goal || `${todayMinutes(state)} ${MIN}`, L({ tr: "Sayaç çalışıyor", en: "Timer running", es: "Temporizador en marcha" })]
          : isRestDay(state.day, state) ? [L({ tr: "Bugün ateş başı.", en: "Campfire day.", es: "Día de fogata." }), L({ tr: "Dokun, dinlen", en: "Tap to rest", es: "Toca y descansa" })]
          : !own ? [`${todayMinutes(state)} ${MIN}`, L({ tr: "Dokun, başla", en: "Tap to start", es: "Toca para empezar" })]
          : !goalSet(state) ? [L({ tr: "Bugün", en: "Today", es: "Hoy" }), L({ tr: "Dokun, hedefini yaz", en: "Tap to write your goal", es: "Toca y escribe tu meta" })]
          : [state.goal, state.missedDay === state.day ? L({ tr: "Seni bekliyor", en: "It's waiting for you", es: "Te está esperando" }) : L({ tr: "Bitince dokun", en: "Tap when it's done", es: "Toca al terminar" })];
        return sign(state.day, `is-today${popped ? " is-new" : ""}`, html`${title}<small>${hint}</small>`);
      }

      function pastSign() {
        const entry = st().log[open];
        if (!open || !entry) return "";
        const title = entry.feel === "rest" ? L({ tr: "Dinlenme günü", en: "Rest day", es: "Día de descanso" }) : entry.goal || pushOf(open, st());
        return sign(open, "is-past", html`<small>${DAY.replace("{d}", open)}${entry.minutes ? ` · ${entry.minutes} ${MIN}` : ""}</small>${title}${entry.answer ? html`<p>${entry.answer}</p>` : ""}`);
      }

      function drawStops(top, bottom) {
        const closed = closedDay();
        const today = waiting() ? 0 : st().day;
        find("[data-stops]").innerHTML = String(html`
          ${geo.between(top, bottom).map(d => {
            const p = geo.stop(d);
            const at = raw(`style="left:${p.x}px;top:${p.y}px"`);
            return d <= closed || d === today
              ? html`<button type="button" class="road-stop ${d === today ? "is-today" : "is-done"}" data-stop="${d}" ${at} aria-label="${DAY.replace("{d}", d)}"><i>${d}</i></button>`
              : html`<span class="road-stop" ${at} aria-hidden="true"><i>${d}</i></span>`;
          })}
          ${pastSign()}${todaySign()}`);
      }

      /** Puts the traveller `t` (0-1) of the way to `day`; the stretch behind turns green. */
      function place(day, t) {
        stepPath.setAttribute("d", geo.curve(Math.max(1, day)));
        const length = stepPath.getTotalLength();
        const p = stepPath.getPointAtLength(day ? length * t : 0);
        me.style.transform = `translate(${p.x}px, ${p.y}px)`;
        step.style.visibility = walking ? "visible" : "hidden";
        stepPath.setAttribute("stroke-dasharray", `${length * t} ${length * 2}`);
      }

      function draw() {
        find(".detail-title").textContent = `${DAY.replace("{d}", focusDay())} / ${days}`;
        find("[data-world]").style.height = `${geo.height}px`;
        step.setAttribute("width", geo.width);
        step.setAttribute("height", geo.height);
        drawSlices(true);
        if (!walking) place(closedDay(), 1);
        drawPanel();
        drawFoot();
      }

      const topFor = share => geo.stop(focusDay()).y + GAP * (waiting() ? -.4 : .35) - map.clientHeight * share;
      const centre = () => map.scrollTo({ top: topFor(sheet || noteFor ? .36 : .5), behavior: calm ? "auto" : "smooth" });

      // ---- walking
      function walk(day, done) {
        walking = day;
        sheet = "";
        draw();
        me.classList.add("is-walking");
        centre();
        const start = performance.now();
        const frame = now => {
          if (!me.isConnected) return;
          const t = calm ? 1 : Math.min(1, Math.max(0, (now - start) / WALK_MS));
          place(day, t - Math.sin(t * 2 * Math.PI) / 14); // sets off and stops gently
          if (t < 1) { requestAnimationFrame(frame); return; }
          walking = 0;
          me.classList.remove("is-walking");
          done?.();
          draw();
          find(`[data-stop="${day}"]`)?.classList.add("is-reached");
          haptic("success");
        };
        requestAnimationFrame(frame);
      }

      /** Closes today's own day, then walks. The result is saved first, so leaving midway loses nothing. */
      function close(how) {
        const day = st().day;
        recordDay(how, "");
        walk(day, how === "rest" ? null : () => { noteFor = day; });
      }

      // ---- panels
      const ROW = (id, label, placeholder, value, button, path, max) => html`
        <div class="road-row">
          <input id="${id}" data-text maxlength="${max}" autocomplete="off" enterkeyhint="done" aria-label="${label}" placeholder="${placeholder}" value="${value}">
          <button class="road-ok" aria-label="${button}">${tick(path)}</button>
        </div>`;
      const PANELS = {
        goal: state => html`<form class="road-panel">
          <h2>${L({ tr: "{d}. gün ne yapacaksın?", en: "What will you do on day {d}?", es: "¿Qué harás el día {d}?" }).replace("{d}", state.day)}</h2>
          ${ROW("road-goal", L({ tr: "Bugünkü hedefin", en: "Today's goal", es: "Tu meta de hoy" }), L({ tr: "15 sayfa kitap okuyacağım", en: "I'll read 15 pages", es: "Leeré 15 páginas" }), goalSet(state) ? state.goal : "", L({ tr: "Kaydet", en: "Save", es: "Guardar" }), "M12 19V5M6 11l6-6 6 6", GOAL_MAX)}
          <label class="series-remind"><strong>${L({ tr: "Hatırlatma", en: "Reminder", es: "Recordatorio" })}</strong><input type="time" value="${state.remindAt || DEFAULT_REMIND}" data-remind required></label>
        </form>`,
        ask: state => html`<div class="road-panel" role="group" aria-label="${state.goal}">
          <h2>${state.goal}</h2>
          <div class="road-two">
            <button type="button" class="is-yes" data-yes>${L({ tr: "Yaptım", en: "I did it", es: "Lo hice" })}</button>
            <button type="button" data-no>${L({ tr: "Yapmadım", en: "Not yet", es: "No lo hice" })}</button>
          </div>
          <div class="road-links">
            <button type="button" data-sheet="goal">${L({ tr: "Hedefi değiştir", en: "Change goal", es: "Cambiar meta" })}</button>
            <button type="button" data-sheet="timer">${L({ tr: "Sayaçla yap", en: "Use a timer", es: "Usar temporizador" })}</button>
          </div>
        </div>`,
        timer: state => html`<div class="road-panel" role="group" aria-label="${L({ tr: "Sayaç", en: "Timer", es: "Temporizador" })}">
          <div class="series-mode" role="radiogroup" aria-label="${L({ tr: "Saat", en: "Clock", es: "Reloj" })}">
            ${[["timer", L({ tr: "Sayaç", en: "Timer", es: "Temporizador" })], ["stopwatch", L({ tr: "Kronometre", en: "Stopwatch", es: "Cronómetro" })]].map(([id, title]) => html`
              <button type="button" class="series-mode-option" role="radio" aria-checked="${String((state.mode === "stopwatch") === (id === "stopwatch"))}" data-mode="${id}"><strong>${title}</strong></button>`)}
          </div>
          ${state.mode === "stopwatch" ? "" : html`<div class="series-stepper">
            <span>${L({ tr: "Süre", en: "Time", es: "Tiempo" })}</span>
            <button type="button" class="series-round" data-minutes="-1" aria-label="${L({ tr: "5 dakika azalt", en: "5 minutes less", es: "5 minutos menos" })}">−</button>
            <span class="series-hand" aria-live="polite">${todayMinutes(state)} ${MIN}</span>
            <button type="button" class="series-round" data-minutes="1" aria-label="${L({ tr: "5 dakika arttır", en: "5 minutes more", es: "5 minutos más" })}">+</button>
          </div>`}
          <button type="button" class="button big series-go" data-begin>${L({ tr: "Başlat", en: "Start", es: "Empezar" })}</button>
        </div>`,
        note: () => html`<form class="road-panel">
          <h2>${L({ tr: "Vardın!", en: "You made it!", es: "¡Llegaste!" })}</h2>
          <p>${askOf(noteFor, st())}</p>
          ${ROW("road-note", askOf(noteFor, st()), L({ tr: "İstersen yaz", en: "Write if you like", es: "Escribe si quieres" }), "", L({ tr: "Kaydet", en: "Save", es: "Guardar" }), "M5 13l5 5 9-11", 200)}
        </form>`,
      };

      function drawPanel() {
        const name = noteFor ? "note" : sheet;
        find("[data-panel]").innerHTML = name ? String(PANELS[name](st())) : "";
      }
      const show = next => { sheet = next; draw(); if (next) centre(); };

      function drawFoot(extra = "") {
        const state = st();
        find("[data-foot]").innerHTML = sheet || noteFor || walking ? "" : String(html`
          ${extra}
          <button type="button" data-find hidden>${L({ tr: "Bugüne dön", en: "Back to today", es: "Volver a hoy" })}</button>
          ${state.doneAt ? html`<a class="is-main" href="#/seri/bitti">${L({ tr: "Seri sonunu gör", en: "See the finish", es: "Ver el final" })}</a>` : ""}`);
        checkFind();
      }
      const checkFind = () => {
        const button = find("[data-find]");
        const y = geo.stop(focusDay()).y - map.scrollTop;
        if (button) button.hidden = y > 0 && y < map.clientHeight;
      };

      function saveGoal(text, remindAt) {
        popped = true;
        const result = setGoal({ goal: text, remindAt });
        haptic("success");
        show("");
        centre();
        popped = false;
        result.then(value => {
          if (value === "denied" && root.contains(map)) {
            drawFoot(html`<p>${L({ tr: "Bildirimler kapalı. Ayarlar'dan açabilirsin.", en: "Notifications are off. You can turn them on in Settings.", es: "Las notificaciones están desactivadas. Puedes activarlas en Ajustes." })}</p>`);
          }
        });
      }

      function tapToday() {
        const state = st();
        open = 0;
        haptic();
        if (currentSession()?.series) return app.navigate("/odak");
        const week = noteDue(state);
        if (week) return app.navigate(`/seri/not/${week}`);
        if (!own) return app.navigate("/seri/gun");
        if (isRestDay(state.day, state)) return close("rest");
        show(sheet ? "" : goalSet(state) ? "ask" : "goal");
        if (sheet === "goal") find("[data-text]").focus({ preventScroll: true });
      }

      // ---- events (one listener per area: the content is redrawn)
      find("[data-world]").addEventListener("click", event => {
        if (walking || noteFor) return;
        const stop = Number(event.target.closest("[data-stop]")?.dataset.stop);
        if (event.target.closest("[data-today-sign]") || (stop && stop === st().day && !waiting())) { tapToday(); return; }
        if (stop) { open = open === stop ? 0 : stop; haptic(); show(""); return; }
        if (sheet || open) { open = 0; show(""); }
      });
      find("[data-foot]").addEventListener("click", event => { if (event.target.closest("[data-find]")) centre(); });
      const panel = find("[data-panel]");
      panel.addEventListener("submit", event => {
        event.preventDefault();
        const input = find("[data-text]");
        const text = input.value.trim();
        if (noteFor) {
          if (text) setNote(noteFor, text);
          noteFor = 0;
          input.blur();
          haptic("success");
          if (st().doneAt) { app.navigate("/seri/bitti"); return; }
          draw();
          centre();
        } else if (text) {
          input.blur();
          saveGoal(text, find("[data-remind]").value);
        } else {
          input.focus();
          haptic("warning");
        }
      });
      panel.addEventListener("click", async event => {
        const button = event.target.closest("button");
        if (!button) return;
        const { sheet: next, minutes, mode } = button.dataset;
        if ("yes" in button.dataset) close("done");
        else if ("no" in button.dataset) { setMissed(); haptic(); show(""); }
        else if (next) { haptic(); show(next); if (next === "goal") find("[data-text]").focus({ preventScroll: true }); }
        else if (mode) { haptic(); setGoal({ mode }); drawPanel(); }
        else if (minutes) {
          haptic();
          setGoal({ minutes: todayMinutes(st()) + Number(minutes) * OWN_MINUTES.step });
          drawPanel();
        } else if ("begin" in button.dataset) {
          if (!await endRunningSession()) return;
          clearPending();
          sheet = "";
          const state = st();
          startSession({ minutes: todayMinutes(state), series: state.day, silence: true, keepAwake: true, stopwatch: state.mode === "stopwatch" });
          haptic();
          app.navigate("/odak");
        }
      });
      let queued = false;
      map.addEventListener("scroll", () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; if (map.isConnected) { drawSlices(false); checkFind(); } });
      }, { passive: true });

      // The keyboard covers the bottom of the screen: the panel moves up with it.
      const viewport = window.visualViewport;
      const lift = () => find("[data-road]").style.setProperty("--keyboard", `${Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop))}px`);
      viewport?.addEventListener("resize", lift);
      viewport?.addEventListener("scroll", lift);
      const resized = new ResizeObserver(() => {
        if (!map.clientWidth || map.clientWidth === geo.width) return;
        geo = geometry(days, map.clientWidth);
        draw();
        map.scrollTop = topFor(.5);
      });
      resized.observe(map);

      if (FILMING) onHold(find(".detail-title"), () => {
        if (walking || noteFor || !doneForToday(st())) return haptic("warning");
        nextFilmingDay();
        haptic("success");
        open = 0;
        show("");
        centre();
      });

      // ---- first frame
      const arriving = walkDay && walkDay === closedDay() ? walkDay : 0;
      walkDay = 0;
      if (waiting() || !own || isRestDay(st().day, st())) sheet = "";
      else if (st().pending) sheet = "ask"; // a timer of today has ended: did you do it?
      else if (sheet !== "goal") sheet = "";
      walking = arriving;
      geo = geometry(days, map.clientWidth || geo.width);
      find("[data-world]").style.height = `${geo.height}px`;
      map.scrollTop = topFor(sheet ? .36 : .5);
      if (arriving) walk(arriving); else draw();

      return () => {
        resized.disconnect();
        viewport?.removeEventListener("resize", lift);
        viewport?.removeEventListener("scroll", lift);
        sheet = "";
      };
    },
  };
}
