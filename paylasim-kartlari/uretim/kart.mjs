// Share cards for the people behind an original piece: post (4:5) and story (9:16), 2x.
// Run: node paylasim-kartlari/uretim/kart.mjs (needs Microsoft Edge and app/node_modules)
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { launch, sleep } from "./cdp.mjs";
const ROOT = fileURLToPath(new URL("../../", import.meta.url)).replaceAll("\\", "/"), APP = ROOT + "app/";
const OUT = ROOT + "paylasim-kartlari/"; mkdirSync(OUT, { recursive: true });
const url = p => pathToFileURL(p).href;
const articles = JSON.parse(readFileSync(ROOT + "content/articles.json", "utf8")).articles;
const CARDS = [
  { file: "sultan-tarlaci", match: "tarlaci", name: ["Prof. Dr.", "Sultan Tarlacı"], role: "Nöroloji & Nörobilim, Üsküdar Üniversitesi Tıp Fakültesi", cta: "Bu ritmi 45 saniye sen de dene",
    lead: "Dikkat ve zamanlama bozukluğu olan hastalarıma özellikle metronom veya mekanik saatin düzenli ‘tik tak, tik tak’ sesini öneriyorum;",
    key: " bu ses dikkati tek bir işitsel uyarana sabitlemek ve zihinsel dağınıklığı azaltmak için güzel bir araçtır.", end: "",
    bg: "#020202", ink: "#fbf6ea", soft: "#c9bfa8", accent: "#e9c46a", size: [44, 47], pos: ["50% 0", "50% 0"], fit: [[810, 10], [1080, 40]] },
  { file: "ahmet-serif-izgoren", match: "izgoren", name: ["", "Ahmet Şerif İzgören"], role: "Yazar, Eğitmen & Girişimci", cta: "Sen de 45 dakika köşene çekil",
    lead: "Kitap yazacağımda, cep telefonumu kapatıp, bir kafe, kütüphane ya da bahçe, birkaç özel yerim var çalışmayı sevdiğim orada yazarım,",
    key: " çevreyi hiç duymam.", end: "",
    bg: "#170c0a", ink: "#fbf0e6", soft: "#d8bfb0", accent: "#f0a35e", size: [49, 56], whole: true, pos: ["50% 0", "62% 0"] },
];
for (const c of CARDS) { // the words must be the approved ones, letter for letter
  const a = articles.find(x => x.slug.includes(c.match)), body = a.sections.map(s => s.body).join(" ").replace(/['’‘]/g, "'");
  if (!body.includes((c.lead + c.key).replace(/['’‘]/g, "'"))) throw new Error("quote differs: " + c.file);
  c.photo = url(APP + "assets/" + a.cover.src);
}
const html = (c, story) => {
  const H = story ? 1920 : 1350, photoH = story ? 1010 : 800, i = story ? 1 : 0;
  return `<!doctype html><html lang="tr"><meta charset="utf-8">
<link rel="stylesheet" href="${url(APP + "node_modules/@fontsource-variable/bricolage-grotesque/standard.css")}">
<link rel="stylesheet" href="${url(APP + "node_modules/@fontsource-variable/dm-sans/index.css")}">
<style>
*{box-sizing:border-box;margin:0}html,body{overflow:hidden}
body{width:1080px;height:${H}px;background:${c.bg};color:${c.ink};font-family:"DM Sans Variable";position:relative}
.photo{position:absolute;inset:0 0 auto;height:${photoH}px;width:1080px;object-fit:cover;object-position:${c.pos[i]}}
.fade{position:absolute;inset:0 0 auto;height:${photoH + 2}px;background:linear-gradient(to bottom, ${c.bg}66 0, ${c.bg}00 18%, ${c.bg}00 42%, ${c.bg}b0 74%, ${c.bg} 100%)}
${c.fit ? `.photo{width:${c.fit[i][0]}px;height:${c.fit[i][0] * .75}px;left:${(1080 - c.fit[i][0]) / 2}px;top:${c.fit[i][1]}px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)}.fade{top:${c.fit[i][1]}px;height:${c.fit[i][0] * .75 + 2}px;background:linear-gradient(to bottom,transparent 66%,${c.bg} 97%)}` : ""}
${c.whole ? "blockquote b{white-space:nowrap}" : ""}
.text{position:absolute;left:84px;right:84px;bottom:${story ? 350 : 76}px}
blockquote{font:500 ${c.size[i]}px/1.24 "Bricolage Grotesque Variable";letter-spacing:-.012em;color:${c.soft};text-wrap:pretty;text-indent:-.32em}
blockquote b{font-weight:700;color:${c.ink}}
.who{margin-top:${story ? 52 : 42}px;display:flex;align-items:flex-end;justify-content:space-between;gap:40px}
.name{font:800 ${story ? 58 : 54}px/1.02 "Bricolage Grotesque Variable";letter-spacing:-.02em;color:${c.accent}}
.name small{display:block;font-size:30px;font-weight:600;letter-spacing:0;margin-bottom:6px}
.role{margin-top:14px;font-size:27px;line-height:1.35;color:${c.ink}}
.foot{margin-top:${story ? 48 : 40}px;padding-top:34px;border-top:2px solid ${c.ink}33;display:flex;align-items:center;gap:24px}
.foot>img{width:96px;height:96px;border-radius:23px;box-shadow:0 0 0 1.5px ${c.ink}2b}
.cta{font:700 36px/1.15 "Bricolage Grotesque Variable";letter-spacing:-.01em;color:${c.ink}}
.cta small{display:block;margin-top:9px;font:500 26px/1.2 "DM Sans Variable";letter-spacing:0;color:${c.soft}}
.cta small b{color:${c.accent};font-weight:700}
.ig{margin-left:auto;display:grid;justify-items:end;gap:9px;font:700 28px/1 "DM Sans Variable";color:${c.ink}}
.ig svg{width:36px;height:36px;fill:none;stroke:${c.accent};stroke-width:2}
</style><body><img class="photo" src="${c.photo}"><div class="fade"></div>
<div class="text"><blockquote>“${c.lead} <b>${c.key.trim()}”</b></blockquote>
<div class="who"><div><p class="name">${c.name[0] ? `<small>${c.name[0]}</small>` : ""}${c.name[1]}</p><p class="role">${c.role}</p></div></div>
<div class="foot"><img src="${url(APP + "store-assets/app-icon-1024.png")}"><p class="cta">${c.cta}<small>Moda Gir’de ücretsiz · <b>modagir.app</b></small></p><p class="ig"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5.2"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.2" cy="6.8" r=".7" fill="${c.accent}"/></svg>@modagir1</p></div></div>`;
};
// A missing stylesheet or font file would otherwise only show as a default font in the finished card.
const READY = `document.fonts.ready.then(async () => {
  const loaded = new Set([...document.fonts].filter(f => f.status === "loaded").map(f => f.family.replace(/["']/g, "")));
  const missing = ["Bricolage Grotesque Variable", "DM Sans Variable"].filter(f => !loaded.has(f));
  if (missing.length) throw new Error("Font not loaded: " + missing.join(", ") + ". Run npm ci in app/ first.");
  await Promise.all([...document.images].map(i => i.decode()));
})`;
const app = await launch();
try {
  for (const c of CARDS) for (const story of [false, true]) {
    const tpl = new URL("./tpl-kart.html", import.meta.url); writeFileSync(tpl, html(c, story));
    await app.viewport(1080, story ? 1920 : 1350, 2);
    await app.goto("about:blank", 100); await app.goto(tpl.href, 900);
    await app.evaluate(READY); await sleep(300);
    await app.shot(`${OUT}${c.file}-${story ? "hikaye" : "gonderi"}.png`);
    console.log(c.file, story, await app.evaluate(`document.querySelector(".text").getBoundingClientRect().top`));
  }
} finally { await app.close(); rmSync(new URL("./tpl-kart.html", import.meta.url), { force: true }); }
