import { existsSync, readFileSync, writeFileSync } from "node:fs";

const input = process.argv[2];
if (!input) {
  console.error("Kullanım: node yayin-seo.mjs <canlı HTTPS site adresi>");
  process.exit(1);
}
const base = new URL(input);
if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) {
  throw new Error("Sorgu veya kimlik bilgisi içermeyen bir HTTPS site adresi gir.");
}
if (!base.pathname.endsWith("/")) base.pathname += "/";

const pages = [
  ["index.html", "assets/images/moda-gir-paylasim.png"],
  ["stratejiler.html", "assets/images/moda-gir-paylasim.png"],
  ["kategoriler.html", "assets/images/moda-gir-paylasim.png"],
  ["hakkimizda.html", "assets/images/moda-gir-paylasim.png"],
  ["stratejiler/iki-yonlu-kapi-kararlari.html", "assets/images/karar.jpg"],
  ["stratejiler/zinciri-kirma.html", "assets/images/disiplin.jpg"],
  ["stratejiler/zaman-yonetimi.html", "assets/images/zaman.jpg"]
];
const root = new URL("./", import.meta.url);
for (const [file, image] of [...pages, ["calisma-karti.html", "assets/images/karar.jpg"]]) {
  if (!existsSync(new URL(file, root)) || !existsSync(new URL(image, root))) {
    throw new Error(`Sayfa veya görsel eksik: ${file}`);
  }
}
const escape = value => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const canonical = path => escape(new URL(path === "index.html" ? "./" : path, base).href);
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
