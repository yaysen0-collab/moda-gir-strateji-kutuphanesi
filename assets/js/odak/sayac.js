// Web odak sayacı (odak.html, en/focus.html): uygulamadaki "Acil Durum"un tarayıcı karşılığı.
// Dakika sorulmaz, sayaç ileri sayar. Başlangıç anı bu tarayıcıda saklanır; sayfa yenilenirse
// kaldığı yerden sürer. segments.js ve card-art.js app/src'den kopyadır (web-icerik-aktar.py).
import { paintSegments, segmentClock } from "./segments.js";
import { drawCard } from "./card-art.js";

const KEY = "modagir:odak";
const MAX_MS = 8 * 60 * 60_000; // unutulan sayaç burada kendiliğinden biter
const QUIET_MS = 5000;
const english = document.documentElement.lang === "en";
const text = english
  ? { brand: "Taped In", line: "of pure focus.", done: time => `You focused for ${time}`, file: "taped-in-focus.png", tab: "Focus", on: "Full screen", off: "Exit full screen" }
  : { brand: "Moda Gir", line: "boyunca odaktaydım.", done: time => `${time} odaklandın`, file: "moda-gir-odak.png", tab: "Odak", on: "Tam ekran", off: "Tam ekrandan çık" };

const root = document.querySelector("[data-odak]");
const $ = name => root.querySelector(`[data-${name}]`);
const face = $("rakamlar"), spoken = $("sure"), confirmCard = $("onay"), canvas = $("kart");
const pageTitle = document.title;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

const store = {
  get() { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } },
  set(value) { try { localStorage.setItem(KEY, String(value)); } catch { /* gizli mod: yalnızca bu sayfa */ } },
  clear() { try { localStorage.removeItem(KEY); } catch { /* aynı */ } },
};

const format = ms => {
  const s = Math.floor(ms / 1000);
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, "0")).join(":");
};

face.innerHTML = segmentClock("00:00:00");
const digits = face.firstElementChild;
let startedAt = 0, ticker = 0, quiet = 0, testing = false, shown = "", lock = null;

const show = clock => {
  if (clock === shown) return;
  shown = clock;
  if (!testing) paintSegments(digits, clock);
  spoken.textContent = clock;
  document.title = startedAt ? `${clock} · ${text.tab}` : pageTitle;
};
const setState = state => { document.body.dataset.odakDurum = state; };
const confirming = () => !confirmCard.hidden;

function tick() {
  const ms = Date.now() - startedAt;
  if (ms >= MAX_MS) finish();
  else show(format(Math.max(0, ms)));
}

async function awake() {
  if (!startedAt || lock || document.visibilityState !== "visible" || !navigator.wakeLock) return;
  try {
    lock = await navigator.wakeLock.request("screen");
    lock.addEventListener("release", () => { lock = null; });
    if (!startedAt) lock.release();
  } catch { /* pil tasarrufu: ekran kendi ayarıyla kararır */ }
}

// Birkaç saniye dokunulmazsa düğmeler ve imleç geri çekilir.
function wake() {
  root.classList.remove("is-quiet");
  clearTimeout(quiet);
  if (startedAt) quiet = setTimeout(() => { if (!confirming()) root.classList.add("is-quiet"); }, QUIET_MS);
}

function run(from, fresh) {
  startedAt = from;
  store.set(from);
  setState("calisiyor");
  if (fresh && !reduced.matches) { // dijital saatin açılışı: bir an tüm çubuklar yanar
    testing = true;
    paintSegments(digits, "88:88:88");
    root.classList.add("is-testing");
    setTimeout(() => {
      testing = false;
      root.classList.remove("is-testing");
      paintSegments(digits, shown);
    }, 650);
  }
  shown = "";
  clearInterval(ticker);
  ticker = setInterval(tick, 250);
  awake();
  wake();
  $("bitir").focus({ preventScroll: true });
  tick();
}

function stop() {
  clearInterval(ticker);
  clearTimeout(quiet);
  startedAt = 0;
  store.clear();
  lock?.release();
  confirmCard.hidden = true;
  root.classList.remove("is-quiet", "is-confirming");
  document.title = pageTitle;
}

async function finish() {
  const began = startedAt, ended = Math.min(Date.now(), began + MAX_MS), clock = format(ended - began);
  stop();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  setState("bitti");
  scrollTo(0, 0);
  $("sonuc").textContent = text.done(clock);
  $("sonuc").focus({ preventScroll: true });
  const save = $("indir"), share = $("paylas");
  save.disabled = share.disabled = true;
  await drawCard(canvas, { clock, startedAt: began, endedAt: ended }, {
    brand: text.brand, line: text.line, locale: english ? "en-US" : "tr-TR",
    display: '"Bricolage Grotesque", system-ui, sans-serif', sans: '"DM Sans", system-ui, sans-serif',
  });
  save.disabled = share.disabled = false;
  share.hidden = !navigator.canShare?.({ files: [new File([""], text.file, { type: "image/png" })] });
}

function ask() {
  confirmCard.hidden = false;
  root.classList.remove("is-quiet");
  root.classList.add("is-confirming");
  $("kal").focus({ preventScroll: true });
}
function stay() {
  confirmCard.hidden = true;
  root.classList.remove("is-confirming");
  wake();
  $("bitir").focus({ preventScroll: true });
}

const image = () => new Promise(resolve => canvas.toBlob(resolve, "image/png"));
async function download() {
  const url = URL.createObjectURL(await image());
  Object.assign(document.createElement("a"), { href: url, download: text.file }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function share() {
  try {
    await navigator.share({ files: [new File([await image()], text.file, { type: "image/png" })] });
  } catch (error) {
    if (error.name !== "AbortError") download();
  }
}
const toggleFull = () =>
  (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});

$("basla").addEventListener("click", () => run(Date.now(), true));
$("yeniden").addEventListener("click", () => run(Date.now(), true));
$("bitir").addEventListener("click", ask);
$("kal").addEventListener("click", stay);
$("cik").addEventListener("click", finish);
$("indir").addEventListener("click", download);
$("paylas").addEventListener("click", share);
const full = $("tam");
full.hidden = !document.documentElement.requestFullscreen; // iPhone Safari'de yok
full.addEventListener("click", toggleFull);
document.addEventListener("fullscreenchange", () => { full.textContent = document.fullscreenElement ? text.off : text.on; });
["pointermove", "pointerdown", "keydown"].forEach(type =>
  document.addEventListener(type, () => { if (startedAt) wake(); }, { passive: true }));
document.addEventListener("keydown", event => {
  if (!startedAt || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === "Escape") (confirming() ? stay : ask)();
  else if (event.key.toLowerCase() === "f" && !full.hidden) toggleFull();
});
document.addEventListener("visibilitychange", () => {
  if (startedAt && document.visibilityState === "visible") { awake(); tick(); }
});
// Aynı sayaç başka bir sekmede bitirildi ya da yeniden başlatıldı.
addEventListener("storage", event => {
  if (event.key !== KEY || !startedAt) return;
  if (store.get()) startedAt = store.get();
  else { stop(); setState("hazir"); show("00:00:00"); }
});

$("basla").disabled = false;
// Sayaç kendiliğinden başlamaz; yalnızca yarım kalan oturum sürer.
if (store.get()) run(Math.min(store.get(), Date.now()), false);
