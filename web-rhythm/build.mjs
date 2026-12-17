// Builds the website's rhythm exercise page from the app's own screen (app/src/views/beat.js):
//   ritim-egzersizi.html   the page (?lang=en for English)
//   assets/ritim/          its script, style and fonts
// Run after changing the exercise: `npm run rhythm`. Both outputs are committed; prepare-hosting.py
// publishes them until RHYTHM_END (web_templates.py).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const app = path.join(root, "app");
const ID = "prof-dr-sultan-tarlaci-tik-tak-capasi-isitsel-taktil-odak";
const { build } = await import(pathToFileURL(createRequire(path.join(app, "package.json")).resolve("vite")));

const read = file => JSON.parse(fs.readFileSync(path.join(root, "content", file), "utf8"));
const content = path.join(here, ".content");
const write = (file, data) => {
  fs.mkdirSync(path.dirname(path.join(content, file)), { recursive: true });
  fs.writeFileSync(path.join(content, file), JSON.stringify(data));
};
// Only this article goes into the bundle; content.js also needs one (already public) strategy to start.
write("strategies.json", { schemaVersion: 1, strategies: read("strategies.json").strategies.slice(0, 1) });
write("articles.json", { schemaVersion: 1, articles: read("articles.json").articles.filter(a => a.id === ID) });
for (const lang of ["en", "es"]) {
  write(`${lang}/strategies.json`, { schemaVersion: 1, strategies: {} });
  write(`${lang}/articles.json`, { schemaVersion: 1, articles: { [ID]: read(`${lang}/articles.json`).articles[ID] } });
}

const edit = (file, pairs) => ({
  match: id => id.split("?")[0].replaceAll("\\", "/").endsWith(file),
  run: code => pairs.reduce((text, [from, to]) => {
    if (!text.includes(from)) throw new Error(`${file}: "${from}" not found`);
    return text.replace(from, to);
  }, code),
});
const edits = [
  edit("app/src/web-funnel.js", [["webShowcase = !isNative", "webShowcase = false"]]), // the exercise runs here, in the browser
  edit("app/src/content.js", [["../assets/kapaklar/*.", "../assets/kapaklar/none-*."], ["../assets/stratejiler/*.", "../assets/stratejiler/none-*."]]),
  edit("app/src/i18n.js", [["export const lang = detect();", 'export const lang = new URLSearchParams(location.search).get("lang") === "en" ? "en" : "tr";']]),
  edit("app/src/views/beat.js", [
    ["const leave = () => back(articlePath);", 'const leave = () => document.dispatchEvent(new Event("rhythm:back"));'],
    ["you left the app", "you left the page"],
  ]),
  edit("app/src/locales/tr.js", [["you left the app", "you left the page"], ["uygulamadan çıktığın için ölçüm", "sayfadan çıktığın için ölçüm"]]),
];
const out = path.join(root, "assets", "ritim");
await build({
  root: here, base: "/assets/ritim/", configFile: false, publicDir: false, logLevel: "warn",
  resolve: { alias: [
    { find: "@content", replacement: content },
    { find: /^(@fontsource-variable\/.+)$/, replacement: path.join(app, "node_modules").replaceAll("\\", "/") + "/$1" },
  ] },
  plugins: [{ name: "rhythm", enforce: "pre", transform: (code, id) => edits.find(e => e.match(id))?.run(code) }],
  build: { target: "es2022", outDir: out, assetsDir: "", emptyOutDir: true, assetsInlineLimit: 0 },
});
fs.renameSync(path.join(out, "index.html"), path.join(root, "ritim-egzersizi.html"));
console.log("ritim-egzersizi.html and assets/ritim/ ready");
