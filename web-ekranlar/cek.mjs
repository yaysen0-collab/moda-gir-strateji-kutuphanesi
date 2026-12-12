// Sitedeki "Bunu uygulamada dene" kutusunun telefon ekranları: her strateji ve yazı için uygulamanın kendi sayfası.
// Çalıştır: npm run ekranlar   (yalnızca bazıları: npm run ekranlar -- <slug> <slug>)
// Yeni strateji/yazı eklenince ya da uygulamanın sayfa tasarımı değişince yeniden çalıştırılır, sonra npm run build.
// Uygulamayı geçici bir adreste açar, görünmeyen Chrome ile fotoğraflar: assets/images/uygulama/ekran/<tr|en>/<slug>.webp
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.dirname(here), app = path.join(root, "app");
const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const only = process.argv.slice(2);
const read = file => JSON.parse(fs.readFileSync(path.join(root, "content", file), "utf8"));
const pages = [
  ...read("strategies.json").strategies.map(s => ["strateji", s.slug]),
  ...read("articles.json").articles.filter(a => !a.hidden).map(a => ["icerik", a.slug]),
].filter(([, slug]) => !only.length || only.includes(slug));
const sleep = ms => new Promise(done => setTimeout(done, ms));

const server = await createServer({ configFile: path.join(app, "vite.config.js"), root: app, logLevel: "error",
  cacheDir: path.join(os.tmpdir(), "moda-gir-ekran-vite"), server: { host: "localhost", port: 5193, strictPort: true, open: false } });
await server.listen();
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "moda-gir-ekran-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=9393", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
let tab;
for (let i = 0; i < 60 && !tab; i++) {
  await sleep(250);
  try { tab = (await (await fetch("http://127.0.0.1:9393/json")).json()).find(t => t.type === "page"); } catch { /* not up yet */ }
}
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise(done => (ws.onopen = done));
let id = 0;
const waiting = new Map();
ws.onmessage = m => { const msg = JSON.parse(m.data); waiting.get(msg.id)?.(msg); };
const call = (method, params = {}) => new Promise(done => { waiting.set(++id, done); ws.send(JSON.stringify({ id, method, params })); });
const run = async expression => (await call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result.result?.value;

// iPhone status bar (the app leaves this space empty; iOS draws it).
const STATUS = `<svg xmlns="http://www.w3.org/2000/svg" width="390" height="54" viewBox="0 0 390 54" fill="#fff" style="fill:#fff;stroke:none;width:390px;height:54px;max-width:none;position:fixed;inset:0 0 auto;z-index:99999;pointer-events:none"><rect x="133" y="11" width="124" height="35" rx="17.5" fill="#000"/><text x="66" y="35" font-family="Arial,sans-serif" font-weight="700" font-size="16.5" text-anchor="middle">9:41</text><rect x="293" y="29" width="3" height="5" rx="1"/><rect x="298" y="27" width="3" height="7" rx="1"/><rect x="303" y="24" width="3" height="10" rx="1"/><rect x="308" y="21" width="3" height="13" rx="1"/><rect x="321" y="21.5" width="25" height="12" rx="3.6" fill="none" stroke="#fff" stroke-opacity=".55"/><rect x="323" y="23.5" width="21" height="8" rx="2"/><rect x="347.5" y="25.5" width="1.6" height="4" rx=".8" fill-opacity=".6"/></svg>`;

await call("Page.enable");
await call("Page.addScriptToEvaluateOnNewDocument", { source: fs.readFileSync(path.join(here, "ios-taklidi.js"), "utf8") });
await call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1.6, mobile: true });
await call("Emulation.setSafeAreaInsetsOverride", { insets: { top: 54, bottom: 20, topMax: 54, bottomMax: 20 } });
let bytes = 0;
for (const lang of ["tr", "en"]) {
  const folder = path.join(root, "assets/images/uygulama/ekran", lang);
  fs.mkdirSync(folder, { recursive: true });
  await call("Page.navigate", { url: `http://localhost:5193/?lang=${lang}` });
  await sleep(6000);
  await run(`import(performance.getEntriesByType("resource").map(e=>e.name).filter(n=>n.includes("/src/store.js")).at(-1)).then(m=>m.update(s=>{s.settings.welcomed=true;s.session=null}))`);
  await run(`document.querySelector(".welcome")?.remove();document.body.insertAdjacentHTML("beforeend",${JSON.stringify(STATUS)});location.hash="/stratejiler"`);
  await sleep(800);
  for (const [kind, slug] of pages) {
    await run(`location.hash="/${kind}/${slug}"`);
    await sleep(1100);
    if (!(await run(`document.querySelector("#view h1, .immersive h1, h1")?.textContent`)) || await run(`!document.querySelector("img[src*='webp'],[style*='webp']")`))
      throw new Error(`Ekran açılmadı: ${lang}/${slug}`);
    const shot = await call("Page.captureScreenshot", { format: "webp", quality: 78 });
    const data = Buffer.from(shot.result.data, "base64");
    fs.writeFileSync(path.join(folder, `${slug}.webp`), data);
    bytes += data.length;
  }
}
ws.close();
chrome.kill();
await server.close();
console.log(`${pages.length} sayfa × 2 dil: ${(bytes / 1e6).toFixed(1)} MB`);
process.exit(0);
