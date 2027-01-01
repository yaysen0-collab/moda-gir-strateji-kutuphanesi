// The first screen of the home page (styles: assets/css/home.css): the magazine, drawn with WebGL.
// Closed, it floats between the title and the table of contents. Scrolling, dragging, a click or the buttons open it
// until it fills the screen and turn its pages: each leaf bends like paper. Wide screens show spreads, tall screens
// single pages. The magnifier brings the text closer.
// On touch screens and narrow windows scrolling has nothing to do with it: the cover is one screen of the page, and opened,
// the magazine is a reader over the whole screen ("reader" below) where a finger can only turn pages.
// Without WebGL, or with "reduce motion", nothing here runs: the page shows the cover and the pages in a row.
(() => {
  const intro = document.querySelector("[data-intro]");
  if (!intro || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const view = intro.querySelector(".intro-view");
  const hero = intro.querySelector(".intro-hero");
  const cover = intro.querySelector(".cover");
  const bar = intro.querySelector(".mag-bar");
  const anchor = intro.querySelector(".intro-anchor");

  // A leaf is a sheet of paper fixed at the spine. "turn" goes from 0 (lies on the right) to 1 (lies on the left).
  // Paper bends but never stretches, so it always bends around one straight line, like a roll: what is printed on it
  // keeps its shape. The line starts at an outer corner, a little slanted (SLANT: the sine of its angle), stands upright
  // by the time it gets to the spine, and the paper behind it lifts softly (SOFT: how wide the bend is).
  // At rest the pages swell next to the spine, and lie on a block of paper. Lengths are in page widths; z points at the reader.
  const SLANT = .5, SOFT = 1.35;
  const PAGE_VERTEX = `#version 300 es
in vec2 at;                 // across the page from the spine, and down
uniform vec2 size;          // the view, in CSS pixels
uniform vec4 page;          // spine x, middle y, width, height
uniform vec3 tilt;          // the magazine leans back, and to the side; z: the middle it turns around, from the spine
uniform vec2 block;         // thickness of the paper on the right and on the left
uniform float turn, home, corner, swell, side; // home: 1 when the leaf left from the left side; corner: 1 the bottom one leads, -1 the top one; side: 0 a leaf, 1 and -1 the bottom edge of a block, 2 and -2 its outer edge
uniform float order;        // several leaves in the air: on the right the first one is on top, on the left the last one
out vec2 spot; out float angle, across, lift;
float rise(float u){ float s = u / .22; return swell * s * exp(1. - s); }
float slope(float u){ float s = u / .22; return swell / .22 * exp(1. - s) * (1. - s); }
void main(){
  float x = 0., z = 0., a = 0., y = at.y, u = at.x;
  if (side == 0.) {
    float tall = page.w / page.z, t = home > .5 ? 1. - turn : turn;
    float far = sqrt(1. - ${SLANT * SLANT} * corner * corner) + .5 * tall * ${SLANT} * abs(corner);
    float line = mix(far, -${SOFT.toFixed(2)}, t);                          // where the bend begins
    float si = ${SLANT} * corner * smoothstep(0., .9, line), co = sqrt(1. - si * si), down = (y - .5) * tall;
    float s = u * co + down * si, along = down * co - u * si;  // across the line, and along it
    float from = max(line, 0.), gone = min(s, from), rest = s - gone;
    for (int i = 0; i < 24; i++) {
      float f = clamp((gone + rest * (float(i) + .5) / 24. - line) / ${SOFT.toFixed(2)}, 0., 1.);
      a = 3.14159265 * f * f * (3. - 2. * f);
      x += cos(a) * rest / 24.; z += sin(a) * rest / 24.;
    }
    float f = clamp((s - line) / ${SOFT.toFixed(2)}, 0., 1.);
    a = 3.14159265 * f * f * (3. - 2. * f);
    x += gone;
    y = (along * co + x * si) / tall + .5;
    x = x * co - along * si;
    if (home > .5) { x = -x; a = 3.14159265 - a; }              // turning back is turning forward in the mirror
    lift = z;
    z += rise(u) * (1. - .5 * sin(a)) + mix(block.x, block.y, turn) + .006 * sin(3.14159 * turn);
    a += atan(slope(u)) * cos(a);
  } else {
    float hand = sign(side), thick = side > 0. ? block.x : block.y;
    if (abs(side) > 1.5) { u = 1.; z = (thick + rise(1.)) * at.x; }
    else { y = 1.; z = (thick + rise(u)) * (1. - at.y); }
    // The sheets below reach out a little further, as in a real magazine.
    float deep = 1. - z / max(thick + rise(u), 1e-4);
    x = (u + (abs(side) > 1.5 ? 1. : u) * .009 * deep) * hand; y += (abs(side) > 1.5 ? at.y : 1.) * .005 * deep; lift = z;
    a = deep * 5.;              // counts the sheets
  }
  spot = at; angle = a; across = x;
  vec3 p = vec3(x - tilt.z, (y - .5) * page.w / page.z, z);
  p = vec3(p.x, p.y * cos(tilt.x) - p.z * sin(tilt.x), p.z * cos(tilt.x) + p.y * sin(tilt.x));
  p = vec3(p.x * cos(tilt.y) - p.z * sin(tilt.y), p.y, p.z * cos(tilt.y) + p.x * sin(tilt.y));
  vec2 q = page.xy + vec2(tilt.z * page.z, 0.) + p.xy * page.z * 4.6 / (4.6 - p.z);
  gl_Position = vec4(q.x / size.x * 2. - 1., 1. - q.y / size.y * 2., -p.z * .4 + (side == 0. ? -order * cos(a) : .004), 1.);
}`;
  const PAGE_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D front, back;
uniform highp float side;
uniform float blank, fade;  // blank: the back is unprinted paper
uniform vec4 reach;         // the moving leaf: its right end at the top and at the bottom, its left end likewise
uniform vec2 shade;         // its shadow on the right and on the left
in vec2 spot; in float angle, across, lift;
out vec4 color;
void main(){
  vec3 c;
  float dark = across > 0. ? shade.x * smoothstep(.5, -.1, across - mix(reach.x, reach.y, spot.y))
                           : shade.y * smoothstep(-.45, .1, across - mix(reach.z, reach.w, spot.y));
  if (side != 0.) {                                             // the cut edges of the sheets
    float sheet = angle, soft = clamp(1.6 - fwidth(sheet), 0., 1.);
    c = vec3(.93, .915, .87) * (1. - .34 * soft * smoothstep(.45, .95, abs(fract(sheet) * 2. - 1.)));
    c *= abs(side) > 1.5 ? (side > 0. ? .82 : .96) : .74;
    color = vec4(c * (1. - .5 * dark) * mix(.72, 1., smoothstep(0., .02, lift)), 1.);
    return;
  }
  bool face = gl_FrontFacing;
  if (face) c = texture(front, spot, -.6).rgb;
  else if (blank > .5) c = mix(vec3(.957, .945, .91), texture(front, spot, 3.).rgb, .07);
  else c = texture(back, vec2(1. - spot.x, spot.y), -.6).rgb;
  float light = dot(vec2(-sin(angle), cos(angle)) * (face ? 1. : -1.), vec2(-.42, .907));
  c *= clamp(mix(1., light / .907, light < .907 ? .72 : .5), .42, 1.08);
  c += pow(max(light, 0.), 22.) * .09 * smoothstep(.04, .3, abs(sin(angle)));  // a little gloss on the bend
  c *= 1. - .42 * exp(-spot.x / .018) - .13 * exp(-spot.x / .09);              // the fold at the spine
  c *= 1. - .1 * smoothstep(.988, 1., spot.x);
  c *= 1. - dark * (1. - smoothstep(0., .12, lift));
  color = vec4(c, 1.) * fade;
}`;
  const SHADOW_FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 pixels; uniform vec4 box; uniform float blur;
out vec4 color;
void main(){
  vec2 p = vec2(gl_FragCoord.x, pixels.y - gl_FragCoord.y);
  float wide = max(length(max(abs(p - box.xy) - box.zw + blur * .5, 0.)), 0.) / blur;
  float tight = length(max(abs(p - box.xy + vec2(0., blur * .3)) - box.zw, 0.)) / (blur * .4);
  float dark = .34 * exp(-wide * wide * 2.2) + .16 * exp(-tight);
  color = vec4(vec3(.07, .17, .26) * dark, dark);
}`;

  function program(gl, vertex, fragment) {
    const made = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(shader)); return null; }
      gl.attachShader(made, shader);
    }
    gl.bindAttribLocation(made, 0, "at");
    gl.linkProgram(made);
    if (!gl.getProgramParameter(made, gl.LINK_STATUS)) return null;
    const at = {};
    for (let i = gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS); i--;) {
      const { name } = gl.getActiveUniform(made, i);
      at[name] = gl.getUniformLocation(made, name);
    }
    return { made, at };
  }
  function texture(gl, picture) {
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic"); // keeps the text of a tilted page readable
    if (sharp) gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return made;
  }
  function mesh(gl, points) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
  const step = (from, to, value) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;

  // How the magazine lies: thickness of the paper, swelling of the open pages, lean backwards (radians) while closed.
  // Open it lies straight, so the pages are true rectangles.
  const THICK = .03, SWELL = .03, LEAN = .14;
  // Scrolling is counted in screens: the cover opens at FIRST, then a leaf turns every EVERY screens and rests REST later.
  const FIRST = .3, EVERY = .85, REST = .42;

  // Paper: three recordings of a turning page, by turns (freesound.org, SpaceJoe, sounds 484907, 484909 and 484910, CC0).
  // A browser only lets a page make sound after the visitor has clicked, tapped or pressed a key.
  const QUIET_KEY = "modagir:dergi-sesi-kapali";
  let quiet = false, speaker = null, papers = null, turns = 0, rustled = 0;
  try { quiet = localStorage.getItem(QUIET_KEY) === "1"; } catch { /* private mode */ }
  const folder = new URL("../audio/", document.currentScript.src).href;
  function fetchPapers() {
    if (papers || quiet || !window.OfflineAudioContext) return;
    allowSound(); // works right away for a visitor who came from another page of the site with a click
    papers = [];
    ["sayfa-1.wav", "sayfa-2.wav", "sayfa-3.wav"].forEach(async (name, i) => {
      try { papers[i] = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await (await fetch(folder + name)).arrayBuffer()); } catch { /* stays silent */ }
    });
  }
  function allowSound() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!quiet && Context) { speaker ||= new Context(); if (speaker.state !== "running") speaker.resume().catch(() => {}); }
  }
  function rustle() {
    const now = performance.now(), sound = papers?.[turns++ % 3];
    // Right after the first click the speaker is still waking up; the sound then starts as soon as it is ready.
    const allowed = speaker && (speaker.state === "running" || navigator.userActivation?.hasBeenActive);
    if (quiet || !sound || !allowed || now - rustled < 260) return;
    rustled = now;
    const source = speaker.createBufferSource(), gain = speaker.createGain();
    source.buffer = sound;
    source.playbackRate.value = .95 + Math.random() * .1;
    gain.gain.value = .8;
    source.connect(gain).connect(speaker.destination);
    source.start();
  }

  // The magazine on its canvas, drawn only when something changes.
  function openMagazine() {
    const sheet = document.createElement("canvas");
    const gl = sheet.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
    const paper = gl && program(gl, PAGE_VERTEX, PAGE_FRAGMENT);
    const ground = gl && program(gl, `#version 300 es
in vec2 at; void main(){ gl_Position = vec4(at * 4. - 1., 0., 1.); }`, SHADOW_FRAGMENT);
    if (!paper || !ground) return null;
    const ACROSS = 72, DOWN = 30, points = [];
    for (let i = 0; i < ACROSS; i++) for (let j = 0; j < DOWN; j++) {
      const [a, b, c, d] = [i / ACROSS, (i + 1) / ACROSS, j / DOWN, (j + 1) / DOWN];
      points.push(a, c, a, d, b, c, b, c, a, d, b, d);
    }
    mesh(gl, points);
    const pictures = [...intro.querySelectorAll(".mag-pages img")];
    const pages = pictures.map(() => texture(gl, new ImageData(new Uint8ClampedArray([222, 220, 212, 255]), 1, 1)));
    const book = { sheet, single: false, leaves: [], changed: true, lean: { x: 0, y: 0 }, settle: 0, close: { on: 0, x: -1, y: -1 }, fit, draw, step: move, load };

    // The cover first; the other pages after the page has loaded, one by one, so that no turn has to wait for them.
    async function load(from, to) {
      for (let i = from; i < Math.min(to, pictures.length); i++) {
        const picture = pictures[i];
        picture.loading = "eager";
        // decode() first: the picture is then unpacked beside the animation, not during it.
        await picture.decode().catch(() => {});
        if (!picture.naturalWidth) continue;
        gl.deleteTexture(pages[i]);
        pages[i] = texture(gl, small(picture));
        if (!i) book.ready = performance.now();
        book.changed = true;
        book.wake?.();
        await new Promise(resolve => setTimeout(resolve, 90));
      }
    }
    // Phones show a page about 1000 pixels wide: a smaller copy saves a third of the memory.
    function small(picture) {
      if (Math.min(screen.width, screen.height) > 700) return picture;
      const copy = document.createElement("canvas");
      copy.width = 1280; copy.height = 1811;
      const pen = copy.getContext("2d");
      pen.imageSmoothingQuality = "high";
      pen.drawImage(picture, 0, 0, 1280, 1811);
      return copy;
    }
    let width = 0, height = 0, ratio = 1, shut = null, open = null;
    function fit(w, h, place) {
      width = w; height = h; shut = place;
      ratio = Math.min(Math.max(2, Math.min(devicePixelRatio || 1, 2.5)), Math.sqrt(7e6 / (w * h)));
      sheet.width = Math.round(w * ratio); sheet.height = Math.round(h * ratio);
      // The top menu is away while the magazine is on the screen.
      const single = w / h < 1.1, top = h < 520 ? 8 : 16, bottom = h < 520 ? 58 : 78, room = h - top - bottom;
      const pageWidth = Math.min(single ? w - 24 : (w - 64) / 2, room * 1080 / 1528);
      open = { spine: single ? (w - pageWidth) / 2 : w / 2, middle: top + room / 2, w: pageWidth, h: pageWidth * 1528 / 1080 };
      if (single !== book.single || !book.leaves.length) {
        book.single = single;
        // Front and back of each leaf. With an even number of pages the last leaf turns too: the magazine closes on its
        // back cover. Otherwise, and with single pages, the last one stays where it is.
        book.leaves = (single ? pages.map((_, i) => [i, -1]) : pages.flatMap((_, i) => i % 2 ? [] : [[i, i + 1 < pages.length ? i + 1 : -1]])).map(([front, back]) => ({ front, back, t: 0, home: 0, speed: 0, goal: 0, held: null, corner: 1, hint: 0 }));
        book.closes = !single && pages.length % 2 === 0;
        book.turning = book.closes ? book.leaves : book.leaves.slice(0, -1);
      }
      book.changed = true;
    }
    // Past its place in the scroll a leaf turns by itself.
    function move(scrolled, seconds) {
      const { turning } = book, before = turning.map(leaf => leaf.t);
      // Single pages, closed from further on: only the cover comes back over the open page; the leaves between are then
      // put back unseen. Opened again in the middle of that, they are put back at once.
      const settled = leaf => { const t = scrolled > FIRST + turning.indexOf(leaf) * EVERY ? 1 : 0; Object.assign(leaf, { t, home: t, goal: t, speed: 0, held: null, hint: 0 }); };
      if (book.shutting && (scrolled || turning[0].t < .01)) { book.shutting = false; turning.slice(1).forEach(settled); book.changed = true; }
      turning.forEach((leaf, i) => {
        if (book.shutting && i) return;
        leaf.goal = scrolled > FIRST + i * EVERY ? 1 : i ? 0 : .09 * clamp(scrolled / FIRST); // the cover lifts at the first scroll
        // The edge under the pointer lifts a little; a held leaf follows the hand.
        if (leaf.hint > 0) leaf.goal = Math.max(leaf.goal, leaf.hint);
        else if (leaf.hint < 0) leaf.goal = Math.min(leaf.goal, 1 + leaf.hint);
        if (leaf.held !== null) leaf.goal = leaf.held;
        // Turning back is turning forward in the mirror: the side it leaves from decides how it bends.
        if (leaf.t === 0 || leaf.t === 1) {
          leaf.home = leaf.t;
          if (leaf.held === null && !leaf.hint) leaf.corner = 1;
        }
        // A single page turned back comes from outside the screen: it starts where it is about to appear.
        if (book.single && leaf.home && leaf.t > .56 && leaf.goal < .5) { leaf.t = .56; leaf.speed = -1; }
        // It comes down quickly at the end, so it doesn't hover over the page below.
        const stiff = leaf.held !== null ? 22 : mix(10, 3.9, step(.05, .5, Math.abs(leaf.goal - leaf.t)));
        for (let n = 0; n < 4; n++) {
          leaf.speed += (stiff * stiff * (leaf.goal - leaf.t) - 2 * stiff * leaf.speed) * seconds / 4;
          leaf.t += leaf.speed * seconds / 4;
        }
        if (Math.abs(leaf.goal - leaf.t) < .003 && Math.abs(leaf.speed) < .04) { leaf.t = leaf.goal; leaf.speed = 0; }
        leaf.t = clamp(leaf.t);
      });
      // A leaf can't pass the ones before it. Opening, the later leaf waits; closing, the earlier one.
      const apart = (leaf, next) => leaf.home > next.home ? .6 : .1;
      for (let i = 1; i < turning.length && !book.shutting; i++) {
        const leaf = turning[i - 1], next = turning[i], most = leaf.t === 1 ? 1 : Math.max(0, leaf.t - apart(leaf, next));
        if (leaf.goal >= .5 && next.t > most && next.t - most < .15) { next.t = most; next.speed = most && Math.min(next.speed, leaf.speed); }
      }
      for (let i = book.shutting ? 0 : turning.length - 1; i--;) {
        const leaf = turning[i], next = turning[i + 1], least = next.t ? Math.min(1, next.t + apart(leaf, next)) : 0;
        if (leaf.t < least) { leaf.t = least; leaf.speed = Math.max(leaf.speed, next.speed); }
        if (next.t > 0 && leaf.t < 1) leaf.corner = mix(leaf.corner, next.corner, .3);
      }
      turning.forEach((leaf, i) => {
        if (leaf.t !== before[i]) book.changed = true;
        if (before[i] < .2 && leaf.t >= .2 || before[i] > .8 && leaf.t <= .8) { rustle(); book.turned?.(); }
      });
    }
    // How far the moving leaf reaches to the right and to the left, for the shadow it throws, and where its outer edge is.
    // "down": the height on the page, -.5 (top) to .5. The same bend as in PAGE_VERTEX.
    function reach(leaf, t, down) {
      const tall = 1528 / 1080, far = Math.sqrt(1 - (SLANT * leaf.corner) ** 2) + .5 * tall * SLANT * Math.abs(leaf.corner);
      const line = mix(far, -SOFT, leaf.home ? 1 - t : t), si = SLANT * leaf.corner * step(0, .9, line), co = Math.sqrt(1 - si * si);
      let right = 0, left = 0, edge = 0, s = down * tall * si, x = s;
      for (let i = 0; i <= 40; i++) {
        edge = x * co - (down * tall * co - i / 40 * si) * si;
        right = Math.max(right, edge); left = Math.min(left, edge);
        x += Math.cos(Math.PI * step(line, line + SOFT, s + co / 80)) * co / 40; s += co / 40;
      }
      return leaf.home ? [-left, -right, -edge] : [right, left, edge];
    }
    // The turn at which the outer edge of a leaf, at the height where it is held, is at x (1: right, -1: left).
    book.turnAt = (x, leaf, down) => {
      let low = 0, high = 1;
      for (let i = 0; i < 18; i++) { const middle = (low + high) / 2; if (reach(leaf, middle, down)[2] > x) low = middle; else high = middle; }
      return low;
    };
    function draw() {
      book.changed = false;
      const opening = step(0, .85, book.leaves[0].t);
      const closed = book.closes ? step(.15, 1, book.leaves.at(-1).t) : 0; // lies on its front, the back cover up
      const now = { spine: mix(shut.x, open.spine, opening), middle: mix(shut.y + shut.h / 2, open.middle, opening), w: mix(shut.w, open.w, opening), h: mix(shut.h, open.h, opening) };
      now.spine += now.w / 2 * closed;
      // The magnifier: the page grows around the middle of the screen and moves so that every edge can be reached.
      const { on, x, y } = book.close;
      if (on) {
        const scale = 1 + (book.single ? .9 : .65) * on, pages = book.single ? 1 : 2 - closed;
        const middle = now.spine + now.w / 2 * (book.single ? 1 : -closed), free = { x: Math.max(0, (now.w * pages * scale - width) / 2 + 24), y: Math.max(0, (now.h * scale - height) / 2 + 60) };
        now.spine = mix(middle, width / 2, on) + (now.spine - middle) * scale - x * free.x * on;
        now.middle = mix(now.middle, height / 2 - 20, on) - y * free.y * on;
        now.w *= scale; now.h *= scale;
        book.free = free;
      }
      book.now = now;
      gl.viewport(0, 0, sheet.width, sheet.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const landed = book.single ? 0 : step(.55, 1, book.leaves[0].t);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(ground.made);
      gl.uniform2f(ground.at.pixels, sheet.width, sheet.height);
      gl.uniform4f(ground.at.box, ...[now.spine + now.w * ((1 - landed - closed) / 2 + .03 * (1 - opening)), now.middle + now.h * .055, now.w * (1 + landed - closed) / 2 * mix(.86, .93, opening - closed), now.h * .45].map(v => v * ratio));
      gl.uniform1f(ground.at.blur, now.h * .11 * ratio);
      gl.drawArrays(gl.TRIANGLES, 0, 6 * ACROSS * DOWN);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.useProgram(paper.made);
      gl.uniform2f(paper.at.size, width, height);
      gl.uniform4f(paper.at.page, now.spine, now.middle, now.w, now.h);
      // Closed it turns its open edge to the reader; open it lies back like on a table, both sides alike.
      const { settle, lean } = book;
      gl.uniform3f(paper.at.tilt, (LEAN * (1 - opening) - lean.y * .05 * (1 - opening)) * settle, (.4 + lean.x * .07) * (1 - opening) * settle, .5 * (book.single ? 1 : 1 - opening - closed));
      gl.uniform1f(paper.at.swell, SWELL * opening * (1 - .8 * closed));
      const block = book.single ? [THICK * settle, 0] : [THICK * (1 - opening / 2) * (book.closes ? 1 - step(0, .06, book.leaves.at(-1).t) : 1) * settle, THICK / 2 * (step(.9, 1, book.leaves[0].t) + closed) * settle];
      gl.uniform2f(paper.at.block, ...block);
      gl.uniform1i(paper.at.front, 0);
      gl.uniform1i(paper.at.back, 1);
      const moving = book.leaves.filter(leaf => leaf.t > 0 && leaf.t < 1);
      const ends = [0, 0, 0, 0], shade = [0, 0];
      for (const leaf of moving) {
        // A leaf that is just landing lies over its own shadow and must not darken the page for the next one.
        const high = Math.sin(Math.PI * leaf.t), part = step(0, .3, high);
        [-.5, .5].forEach((down, i) => {
          const [right, left] = reach(leaf, leaf.t, down);
          ends[i] = Math.max(ends[i], right * part); ends[i + 2] = Math.min(ends[i + 2], left * part);
        });
        shade[0] = Math.max(shade[0], .5 * high); shade[1] = Math.max(shade[1], .5 * high * step(.3, .6, leaf.t));
      }
      gl.uniform4f(paper.at.reach, ...ends);
      gl.uniform2f(paper.at.shade, ...shade);
      gl.uniform1f(paper.at.fade, 1);
      block.forEach((thick, i) => {
        if (!thick) return;
        for (const part of [1, 2]) { gl.uniform1f(paper.at.side, i ? -part : part); gl.drawArrays(gl.TRIANGLES, 0, 6 * ACROSS * DOWN); }
      });
      gl.uniform1f(paper.at.side, 0);
      const right = book.leaves.find(leaf => !leaf.t), left = book.leaves.findLast(leaf => leaf.t === 1);
      const order = [right, left, ...moving.reverse()].filter(Boolean);
      for (const leaf of order) {
        // A moving leaf is always above the pages that lie still.
        if (leaf === moving[0]) gl.clear(gl.DEPTH_BUFFER_BIT);
        const fade = book.single ? 1 - step(.8, 1, leaf.t) : 1;
        if (!fade) continue;
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pages[leaf.front]);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pages[Math.max(0, leaf.back)]);
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform1f(paper.at.blank, leaf.back < 0 ? 1 : 0);
        gl.uniform1f(paper.at.fade, fade);
        gl.uniform1f(paper.at.turn, leaf.t);
        // The shadow falls on the pages below; a moving leaf gets only a breath of it.
        gl.uniform2f(paper.at.shade, ...shade.map(dark => moving.includes(leaf) ? dark * .3 : dark));
        gl.uniform1f(paper.at.order, moving.includes(leaf) ? .01 * (moving.indexOf(leaf) + 1) : 0);
        gl.uniform1f(paper.at.home, leaf.home);
        gl.uniform1f(paper.at.corner, leaf.corner);
        gl.drawArrays(gl.TRIANGLES, 0, 6 * ACROSS * DOWN);
      }
    }
    return book;
  }

  const book = openMagazine();
  if (!book) return;
  const layer = document.createElement("div");
  layer.className = "intro-layer";
  layer.setAttribute("aria-hidden", "true");
  layer.append(book.sheet);
  view.prepend(layer);
  intro.classList.add("is-live");

  let width = 0, height = 0, shown = -1, frame = 0, visible = true, last = 0;
  const pointer = { x: 0, y: 0 }, lean = { x: 0, y: 0 };
  // The magnifier: on or off, where the reader looks (-1 to 1) and where the page was scrolled to.
  const look = { on: false, x: -1, y: -1, at: 0 };
  const magnifier = bar.querySelector("[data-look]");
  // The reader: "at" is the opening it shows (a value of stops()), "opened" while it covers the page.
  const narrow = matchMedia("(pointer: coarse), (max-width: 1060px)");
  let reader = narrow.matches, at = 0, opened = false;

  // An element's place inside the pinned view (not affected by transforms).
  const place = element => {
    let x = 0, y = 0;
    for (let node = element; node && node !== view; node = node.offsetParent) { x += node.offsetLeft; y += node.offsetTop; }
    return { x, y, w: element.offsetWidth, h: element.offsetHeight };
  };
  function layout() {
    width = view.clientWidth;
    height = view.clientHeight;
    const index = at ? stops().indexOf(at) : 0, single = book.single;
    book.fit(width, height, place(cover));
    // A phone turned on its side goes from single pages to spreads: stay at the same page.
    if (index && single !== book.single) at = stops()[clamp(single ? Math.floor((index + 1) / 2) : 2 * index - 1, 1, book.turning.length)];
    intro.classList.toggle("is-reader", reader);
    intro.style.height = reader ? opened ? intro.style.height : "" : `${(FIRST + (book.turning.length - 1) * EVERY + REST + 1.25) * height}px`;
    anchor.style.top = reader ? 0 : `${stops()[1] * height}px`;
    run();
  }
  const stops = () => [0, ...book.turning.map((_, i) => FIRST + i * EVERY + REST)];
  const scrolled = () => reader ? at : -intro.getBoundingClientRect().top / height;
  // The reader covers the page and the page under it stands still. The title and the cover keep their place on the screen.
  function showReader(on) {
    if (on === opened) return;
    const top = intro.getBoundingClientRect().top, tall = hero.offsetHeight;
    opened = on;
    if (on) intro.style.height = `${intro.offsetHeight}px`;
    hero.style.inset = on ? `${top}px 0 auto` : "";
    hero.style.height = on ? `${tall}px` : "";
    intro.classList.toggle("is-open", on);
    document.documentElement.classList.toggle("is-reading", on);
    if (!on) history.scrollRestoration = "auto";
    layout();
  }
  // The phone's own "back" closes the reader instead of leaving the page.
  const shut = () => {
    at = 0;
    magnify(false);
    // A leaf still in the air lands at once.
    if (book.single) { book.shutting = true; for (const leaf of book.turning.slice(1)) Object.assign(leaf, { t: Math.round(leaf.goal), speed: 0, held: null, hint: 0 }); }
    shown = 0;
    run();
  };
  const closeReader = () => { if (history.state?.magazine) history.back(); else shut(); };
  addEventListener("popstate", () => { if (at) shut(); });
  narrow.addEventListener("change", () => { at = 0; showReader(false); reader = narrow.matches; layout(); });
  // To another opening: the page itself stays still, so the scroll position can jump and the leaf turns by itself.
  function go(to) {
    if (to === undefined) return;
    if (!to) magnify(false);
    if (!reader) scrollTo({ top: scrollY + (to - scrolled()) * height, behavior: "instant" });
    else if (!to) return closeReader();
    else {
      if (!opened) {
        history.scrollRestoration = "manual"; // the page stays where it is on the way back
        if (!history.state?.magazine) history.pushState({ magazine: 1 }, "");
        showReader(true);
        setTimeout(beckon, 1500);
      }
      at = to;
    }
    shown = look.at = to;
    run();
  }
  // Just opened, the corner of the page lifts for a moment: it can be turned with a finger.
  function beckon() {
    const leaf = opened && !grip && !look.on && ahead();
    if (!leaf || leaf === book.leaves[0]) return;
    Object.assign(leaf, { hint: .2, corner: 1 });
    setTimeout(() => { leaf.hint = 0; }, 800);
  }
  function turn(direction) {
    const all = stops(), here = scrolled();
    go(direction > 0 ? all.find(stop => stop > here + .05) : all.findLast(stop => stop < here - .05));
  }
  function magnify(on, place = { x: -1, y: -1 }) {
    if (on === look.on) return;
    Object.assign(look, { on, at: scrolled() }, on && place);
    if (on && !book.close.on) Object.assign(book.close, place);
    magnifier.setAttribute("aria-pressed", String(on));
    view.classList.toggle("is-close", on);
    run();
  }

  function draw(now) {
    frame = 0;
    const seconds = Math.min(.04, (now - (last || now)) / 1000);
    last = now;
    const goal = Math.max(0, scrolled());
    shown = shown < 0 ? goal : shown + (goal - shown) * .14;
    lean.x += (pointer.x - lean.x) * .05;
    lean.y += (pointer.y - lean.y) * .05;
    if (goal > .02) fetchPapers();
    document.body.classList.toggle("in-magazine", goal > FIRST && (reader || goal < intro.offsetHeight / height - .4));
    // Scrolling on puts the magnifier away.
    if (look.on && Math.abs(goal - look.at) > .12) magnify(false);
    const { close } = book, on = close.on + ((look.on ? 1 : 0) - close.on) * .16;
    if (Math.abs(on - close.on) + (close.on && Math.abs(look.x - close.x) + Math.abs(look.y - close.y)) > .0005) {
      close.on = Math.abs(on - (look.on ? 1 : 0)) < .004 ? (look.on ? 1 : 0) : on;
      close.x += (look.x - close.x) * .16;
      close.y += (look.y - close.y) * .16;
      book.changed = true;
    }
    // When its picture is there, the flat cover gets thickness and turns a little to the side.
    const settle = book.ready ? step(0, 1100, now - book.ready) : 0;
    if (Math.abs(settle - book.settle) + Math.abs(lean.x - book.lean.x) + Math.abs(lean.y - book.lean.y) > .001) {
      Object.assign(book, { settle, lean: { ...lean } });
      book.changed = true;
    }
    book.step(shown, seconds);
    const first = book.leaves[0].t;
    if (opened && !at && first < .01) showReader(false);
    if (book.ready && book.changed) book.draw();
    if (book.ready) cover.classList.add("is-drawn");
    // Closed, it floats.
    book.sheet.style.transform = `translateY(${(Math.sin(now / 1500) * 5 * settle * (1 - step(0, .5, first))).toFixed(2)}px)`;
    const leave = 1 - step(.1, .42, first), tools = step(.35, .8, first);
    hero.style.opacity = leave;
    hero.style.visibility = leave ? "" : "hidden";
    bar.style.opacity = tools;
    bar.style.visibility = tools ? "visible" : "hidden";
    const over = goal > stops().at(-1) - .1;
    bar.querySelector("[data-leaf='1']").disabled = over;
    bar.classList.toggle("is-over", over); // the back cover shows the app: the bar then links to the App Store
    run();
  }
  const run = () => { if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw); };

  layout();
  new ResizeObserver(layout).observe(view);
  new ResizeObserver(layout).observe(cover);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (!visible) document.body.classList.remove("in-magazine"); run(); }).observe(intro);
  document.addEventListener("visibilitychange", run);
  view.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    const box = view.getBoundingClientRect();
    pointer.x = (event.clientX - box.left) / width * 2 - 1;
    pointer.y = (event.clientY - box.top) / height * 2 - 1;
    // Under the magnifier the page follows the mouse; it reaches its edge a little before the pointer does.
    if (look.on && !event.target.closest(".mag-bar")) { look.x = clamp(pointer.x * 1.25, -1, 1); look.y = clamp(pointer.y * 1.25, -1, 1); }
  });

  book.wake = run;
  book.load(0, 1);
  const loadPages = () => book.load(1, 99);
  if (document.readyState === "complete") loadPages(); else addEventListener("load", loadPages, { once: true });
  for (const type of ["pointerdown", "pointerup", "keydown"]) document.addEventListener(type, allowSound, true);
  const mute = bar.querySelector("[data-quiet]");
  mute.setAttribute("aria-pressed", String(quiet));
  mute.addEventListener("click", () => {
    quiet = !quiet;
    mute.setAttribute("aria-pressed", String(quiet));
    try { if (quiet) localStorage.setItem(QUIET_KEY, "1"); else localStorage.removeItem(QUIET_KEY); } catch { /* private mode */ }
    allowSound();
    fetchPapers();
  });
  magnifier.addEventListener("click", () => magnify(!look.on));
  bar.addEventListener("click", event => {
    const button = event.target.closest("[data-leaf]");
    if (button) turn(+button.dataset.leaf);
    else if (event.target.closest("[data-shut]")) go(0);
    else if (event.target.closest("a[href^='#']")) { at = 0; showReader(false); } // the link leads to a place on the page
  });
  // "Open the magazine" and the table of contents.
  hero.addEventListener("click", event => {
    const link = event.target.closest("[data-page]");
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    fetchPapers();
    go(stops()[book.single ? link.dataset.page - 1 : Math.floor(link.dataset.page / 2)]);
  });
  document.addEventListener("keydown", event => {
    if (!visible || !document.body.classList.contains("in-magazine") || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "ArrowRight") turn(1);
    else if (event.key === "ArrowLeft") turn(-1);
    else if (event.key === "Escape") look.on ? magnify(false) : go(0);
  });

  // Pages turn by dragging them, or with a click.
  // In the reader a finger may start anywhere. A tap at the sides turns the page, in the middle it brings the text closer;
  // so do two fingers moving apart.
  let grip = null, pinch = null;
  const fingers = new Map();
  const apart = () => { const [a, b] = fingers.values(); return Math.hypot(a.x - b.x, a.y - b.y); };
  const anywhere = event => opened && !event.target.closest("a, button") && { x: event.clientX / width, y: clamp(event.clientY / height), off: true };
  // The place on the page to bring closer, from -1 to 1.
  const closer = ({ x, y }) => ({ x: clamp((book.single ? x * 2 - 1 : x) * 1.25, -1, 1), y: clamp((y * 2 - 1) * 1.25, -1, 1) });
  // Browsers that don't stop scrolling for touch-action stop it here.
  let begun = null;
  view.addEventListener("touchstart", event => { begun = event.touches[0]; }, { passive: true });
  view.addEventListener("touchmove", event => {
    const now = event.touches[0];
    if (event.cancelable && (opened || Math.abs(now.clientX - begun.clientX) > Math.abs(now.clientY - begun.clientY))) event.preventDefault();
  }, { passive: false });
  const spot = event => {
    if (!book.now || event.target.closest("a, button")) return null;
    const box = view.getBoundingClientRect(), { spine, middle, w, h } = book.now;
    const x = (event.clientX - box.left - spine) / w, y = (event.clientY - box.top - middle) / h + .5;
    const left = book.single || book.leaves[0].t < .5 ? 0 : -1;
    return x > left - .06 && x < (book.closes && book.leaves.at(-1).t > .5 ? .02 : 1.06) && y > -.04 && y < 1.06 ? { x, y } : null;
  };
  // Where they are going counts, so the next page can be turned while this one is still in the air.
  const ahead = () => book.turning.find(leaf => leaf.goal < .5);
  const behind = () => book.turning.findLast(leaf => leaf.goal >= .5);
  function hint(at) {
    for (const leaf of book.leaves) leaf.hint = 0;
    if (!at || grip || look.on) return;
    const next = ahead(), before = behind();
    if (next && at.x > (next === book.leaves[0] ? 0 : .72)) { next.hint = next === book.leaves[0] ? .09 : .17; next.corner = at.y > .5 ? 1 : -1; }
    if (at.x < -.72 && before) { before.hint = -.17; before.corner = at.y > .5 ? 1 : -1; }
  }
  view.addEventListener("pointerdown", event => {
    const finger = event.pointerType === "touch", at = event.button ? null : spot(event) || finger && anywhere(event);
    if (finger && opened) {
      if (event.isPrimary) fingers.clear();
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (fingers.size === 2) {
        if (grip?.leaf) grip.leaf.held = null; // the page falls back to where it was
        grip = null;
        pinch = { from: apart(), at: at || { x: .5, y: .5 } };
      }
      if (fingers.size > 1) return;
    }
    if (!at) return;
    if (!finger) event.preventDefault(); // no text selection while dragging
    if (finger) for (const leaf of book.leaves) leaf.hint = 0;
    grip = { ...at, finger, id: event.pointerId, from: event.clientX, down: event.clientY, leaf: null, speed: 0, last: event.clientX, time: event.timeStamp, look: look.on && { ...look } };
  });
  view.addEventListener("pointermove", event => {
    if (fingers.has(event.pointerId)) fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch) {
      if (fingers.size === 2 && Math.abs(apart() / pinch.from - 1) > .15) { magnify(apart() > pinch.from, closer(pinch.at)); pinch.from = apart(); }
      return;
    }
    if (!grip || event.pointerId !== grip.id) {
      const at = event.pointerType === "touch" ? null : spot(event);
      hint(at);
      view.style.cursor = at ? look.on ? "zoom-out" : book.leaves[0].t < .5 ? "pointer" : "grab" : "";
      return;
    }
    const moved = event.clientX - grip.from;
    // Under the magnifier a finger moves the page instead of turning it.
    if (grip.look) {
      if (Math.hypot(moved, event.clientY - grip.down) > 6) grip.slid = true;
      if (event.pointerType !== "touch" || !book.free) return;
      look.x = clamp(grip.look.x - moved / (book.free.x || 1), -1, 1);
      look.y = clamp(grip.look.y - (event.clientY - grip.down) / (book.free.y || 1), -1, 1);
      return;
    }
    if (!grip.leaf) {
      if (Math.abs(moved) < (grip.finger ? 9 : 6) || grip.finger && Math.abs(moved) < Math.abs(event.clientY - grip.down) * .7) return;
      // On a spread the side decides which leaf it is, on a single page the direction does.
      const forward = book.single ? moved < 0 : grip.x > 0;
      const leaf = forward ? ahead() : behind();
      hint(null);
      if (!leaf) { grip = null; return; }
      Object.assign(grip, { leaf, forward, from: event.clientX, start: forward ? 1 : book.single ? .05 : -1, span: book.single ? forward ? .55 : .8 : Math.max(.4, Math.abs(grip.x)) });
      leaf.corner = clamp((grip.y - .5) * 3, -1, 1);
      view.setPointerCapture(event.pointerId);
      view.style.cursor = "grabbing";
    }
    const passed = Math.max(1, event.timeStamp - grip.time);
    grip.speed = mix(grip.speed, (event.clientX - grip.last) / passed, .5);
    grip.last = event.clientX; grip.time = event.timeStamp;
    grip.leaf.held = book.turnAt(clamp(grip.start + (event.clientX - grip.from) / book.now.w / grip.span, -1, 1), grip.leaf, clamp(grip.y - .5, -.5, .5));
  });
  const release = event => {
    fingers.delete(event.pointerId);
    if (pinch) { if (!fingers.size) pinch = null; return; }
    if (!grip || event.pointerId !== grip.id) return;
    const { leaf, x, y, off, forward, finger, slid } = grip, close = grip.look, down = event.clientY - grip.down, across = event.clientX - grip.from;
    const speed = event.timeStamp - grip.time > 90 ? 0 : grip.speed; // stopped before letting go
    grip = null;
    view.style.cursor = "";
    if (close) { if (!slid && event.type === "pointerup") magnify(false); return; }
    if (!leaf) {
      if (event.type !== "pointerup") return;
      hint(null);
      fetchPapers();
      // In the reader a swipe up or down turns the page too: nobody has to find out which way it goes.
      if (opened && finger) {
        if (Math.abs(down) > 36) return turn(down < 0 ? 1 : -1);
        const side = book.single ? x * 2 - 1 : x;
        if (Math.abs(side) > .5) turn(side);
        else if (!off) magnify(true, closer({ x, y }));
        return;
      }
      turn(book.single ? (x > .3 || book.leaves[0].t < .5 ? 1 : -1) : x > 0 ? 1 : -1);
      return;
    }
    // A finger has turned the page after a fifth of the screen, or with a flick.
    const over = event.type === "pointercancel" ? !forward : Math.abs(speed) > (finger ? .25 : .45) ? speed < 0
      : finger ? forward === Math.abs(across) > width * .2 : leaf.held > .5;
    leaf.held = null;
    go(stops()[book.leaves.indexOf(leaf) + (over ? 1 : 0)]);
  };
  view.addEventListener("pointerup", release);
  view.addEventListener("pointercancel", release);
  view.addEventListener("pointerleave", () => { if (!grip) { hint(null); view.style.cursor = ""; } });
})();
