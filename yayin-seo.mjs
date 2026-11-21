import { existsSync, readFileSync, writeFileSync } from "node:fs";

// Canlı site adresi: modagir.app (Firebase Hosting). Başka bir adres için argüman olarak ver.
const SITE_URL = "https://modagir.app/";
const input = process.argv[2] ?? SITE_URL;
const base = new URL(input);
if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) {
  throw new Error("Sorgu veya kimlik bilgisi içermeyen bir HTTPS site adresi gir.");
}
if (!base.pathname.endsWith("/")) base.pathname += "/";

const rootManifest = new URL("web-content-manifest.json", import.meta.url);
const pages = existsSync(rootManifest)
  ? JSON.parse(readFileSync(rootManifest, "utf8")).filter(path => !path.startsWith("calisma-kartlari/") && path !== "en.html" && path !== "hakkinda.html").map(path => [path, "assets/images/moda-gir-paylasim.png"])
  : ["index.html", "stratejiler.html", "kategoriler.html", "hakkimizda.html"].map(path => [path, "assets/images/moda-gir-paylasim.png"]);
const root = new URL("./", import.meta.url);
for (const [file, image] of pages) {
  if (!existsSync(new URL(file, root)) || !existsSync(new URL(image, root))) {
    throw new Error(`Sayfa veya görsel eksik: ${file}`);
  }
}
const escape = value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
// Firebase Hosting cleanUrls: /stratejiler/x (no .html), the address the visitor actually lands on.
const canonical = path => escape(new URL(path === "index.html" ? "./" : path.replace(/\.html$/, ""), base).href);
for (const [file, image] of pages) {
  const target = new URL(file, root);
  const html = readFileSync(target, "utf8").replace(/  <!-- yayın-seo -->[\s\S]*?  <!-- \/yayın-seo -->\r?\n/g, "");
  const tags = [
    "  <!-- yayın-seo -->",
    `  <link rel="canonical" href="${canonical(file)}">`,
    `  <meta property="og:url" content="${canonical(file)}">`,
    `  <meta property="og:image" content="${escape(new URL(image, base).href)}">`,
    "  <!-- /yayın-seo -->",
    ""
  ];
  writeFileSync(target, html.replace("</head>", tags.join("\n") + "</head>"));
}
const sitemap = pages.map(([file]) => `  <url><loc>${canonical(file)}</loc></url>`);
writeFileSync(new URL("sitemap.xml", root), [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...sitemap,
  "</urlset>",
  ""
].join("\n"));
writeFileSync(new URL("robots.txt", root), `User-agent: *\nAllow: /\n\nSitemap: ${new URL("sitemap.xml", base).href}\n`);
