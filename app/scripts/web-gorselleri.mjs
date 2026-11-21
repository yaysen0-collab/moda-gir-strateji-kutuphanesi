// Web vitrini görselleri, uygulamanın kendi arayüzünden (birebir aynı görünüm):
//   ../assets/images/kapaklar/<strateji-slug>.webp   strateji kartı kapağı (720×360, 2:1)
//   ../assets/images/ekranlar/<icerik-slug>.webp      özgün içerik okuma ekranı (780×1688, iPhone 390×844 @2x)
//
//   npm run build && node scripts/web-gorselleri.mjs
//
// dist/ derlemesini `vite preview` ile açar, headless Chrome'u DevTools protokolüyle sürer ve
// ekran görüntülerini sharp ile WebP'ye çevirir. Yeni bir strateji ya da içerik eklendiğinde
// yeniden çalıştır, ardından kökte `npm run build` (web sayfaları bu dosyalara bağlanır).
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const APP = fileURLToPath(new URL("..", import.meta.url));
const ROOT = join(APP, "..");
const OUT_COVERS = join(ROOT, "assets/images/kapaklar");
const OUT_SCREENS = join(ROOT, "assets/images/ekranlar");
const CHROME = process.env.CHROME_PATH ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PREVIEW_PORT = 4391, DEBUG_PORT = 9391;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const strategies = JSON.parse(readFileSync(join(ROOT, "content/strategies.json"), "utf8")).strategies;
const articles = JSON.parse(readFileSync(join(ROOT, "content/articles.json"), "utf8")).articles;
if (!existsSync(join(APP, "dist/index.html"))) throw new Error("Önce derle: npm run build");
mkdirSync(OUT_COVERS, { recursive: true });
mkdirSync(OUT_SCREENS, { recursive: true });

// ---------------------------------------------------------------- önizleme sunucusu + Chrome
const preview = spawn(process.execPath, [join(APP, "node_modules/vite/bin/vite.js"), "preview", "--port", String(PREVIEW_PORT), "--strictPort"],
  { cwd: APP, stdio: "ignore" });
const profile = mkdtempSync(join(tmpdir(), "modagir-gorsel-"));
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-color-profile=srgb",
  `--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${profile}`, "about:blank"], { stdio: "ignore" });

async function waitFor(check, what) {
  for (let i = 0; i < 100; i++) {
    try { const value = await check(); if (value) return value; } catch { /* henüz hazır değil */ }
    await sleep(150);
  }
  throw new Error(`${what} açılmadı`);
}

const BASE = `http://localhost:${PREVIEW_PORT}/`;
await waitFor(async () => (await fetch(BASE)).ok, "vite preview");
const page = await waitFor(async () => (await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json()).find(t => t.type === "page"), "Chrome");
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(resolve => ws.addEventListener("open", resolve, { once: true }));
let nextId = 0;
const pending = new Map();
ws.addEventListener("message", event => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++nextId;
  pending.set(id, message => (message.error ? reject(new Error(`${method}: ${message.error.message}`)) : resolve(message.result)));
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;

async function open(route, { width, height }) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: true });
  await send("Page.navigate", { url: `${BASE}#${route}` });
  await waitFor(() => evaluate("document.readyState === 'complete' && !!document.querySelector('#view > *')"), route);
  // Açılış kaseti ve ekran geçişi görüntüye girmesin.
  await evaluate(`(() => { document.getElementById('splash')?.remove();
    const s = document.createElement('style'); s.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}';
    document.head.append(s); document.getElementById('view').classList.remove('enter-push','enter-fade'); })()`);
  await evaluate("document.fonts.ready.then(() => true)");
  await sleep(250);
}

async function shoot(clip, file, quality) {
  const { data } = await send("Page.captureScreenshot", { format: "png", clip: { ...clip, scale: 1 } });
  await sharp(Buffer.from(data, "base64")).webp({ quality, effort: 6 }).toFile(file);
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  // Lokal ilerleme ve kaset ambiyansı görüntüyü etkilemesin: her zaman ilk açılış hâli.
  await send("Page.addScriptToEvaluateOnNewDocument", { source: "try { localStorage.clear(); } catch {}" });

  // ---------------------------------------------------------------- kapaklar (Stratejiler sekmesi)
  await open("/stratejiler", { width: 400, height: 900 });
  // Tek sütun, büyük ("feature") kart; kapak alanı 360×180: çizimin kendi 2:1 oranı, kırpılmaz.
  await evaluate(`(() => { const s = document.createElement('style');
    s.textContent = '.grid{grid-template-columns:1fr!important}.tile{width:360px;border:0!important;border-radius:0!important}.tile-art{height:180px!important;border-radius:0!important}';
    document.head.append(s);
    document.querySelectorAll('.tile-grid').forEach(t => { t.classList.remove('tile-grid'); t.classList.add('tile-feature'); }); })()`);
  await sleep(200);
  for (const item of strategies) {
    // Uygulamada sayfa değil iç kaydırma alanı ([data-scroll]) kayar: kartı önce görünüme getir.
    const rect = await evaluate(`(() => { const el = document.querySelector('.tile[href="#/strateji/${item.slug}"] .tile-art');
      if (!el) return null; el.scrollIntoView({ block: 'center', behavior: 'instant' });
      const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; })()`);
    await sleep(60);
    if (!rect) throw new Error(`Kapak bulunamadı: ${item.slug}`);
    await shoot(rect, join(OUT_COVERS, `${item.slug}.webp`), 86);
  }
  console.log(`${strategies.length} kapak → assets/images/kapaklar/`);

  // ---------------------------------------------------------------- özgün içerik ekranları
  for (const item of articles) {
    await open(`/icerik/${item.slug}`, { width: 390, height: 844 });
    // Web sürümüne özgü "Uygulamada Dene" çubuğu uygulama ekranında yok.
    await evaluate(`document.querySelectorAll('.cta-bar').forEach(bar => { if (bar.querySelector('a[href^="mailto:"], a[target="_blank"]')) bar.remove(); })`);
    await sleep(100);
    await shoot({ x: 0, y: 0, width: 390, height: 844 }, join(OUT_SCREENS, `${item.slug}.webp`), 82);
  }
  console.log(`${articles.length} ekran → assets/images/ekranlar/`);
} finally {
  ws.close();
  chrome.kill();
  preview.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
}
