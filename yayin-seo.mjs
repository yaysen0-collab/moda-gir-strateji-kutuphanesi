// Teknik SEO + GEO: `npm run seo` (ve `npm run build`) çalıştırır.
//   - Her kanonik sayfaya: canonical, hreflang (tr / en / x-default), og:url, og:image, eksikse
//     og:title / og:description, Twitter Card ve JSON-LD (Article, WebSite, Organization)
//   - sitemap.xml (lastmod: sayfa içeriği gerçekten değiştiği gün; seo-lastmod.json tutar)
//   - robots.txt (arama motorları + yapay zekâ tarayıcıları, sitemap ve llms.txt referansı)
//   - llms.txt ve llms-full.txt (https://llmstxt.org biçimi)
// Çalışma kartı sayfaları noindex, hakkinda.html bir yönlendirme: ikisi de kapsam dışı
// (çalışma kartları yalnızca Firebase varsayılan adres yönlendirmesini alır).
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

// Canlı site adresi: modagir.app (Firebase Hosting). Başka bir adres için argüman olarak ver.
const SITE_URL = "https://modagir.app/";
const input = process.argv[2] ?? SITE_URL;
const base = new URL(input);
if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) {
  throw new Error("Sorgu veya kimlik bilgisi içermeyen bir HTTPS site adresi gir.");
}
if (!base.pathname.endsWith("/")) base.pathname += "/";

const root = new URL("./", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");
const pages = JSON.parse(read("web-content-manifest.json"))
  .filter(path => !path.startsWith("calisma-kartlari/") && path !== "hakkinda.html");
const OG_IMAGE = "assets/images/moda-gir-paylasim.png";
const LOGO = "assets/images/moda-gir-app-icon-512.png";
for (const file of [...pages, OG_IMAGE, LOGO]) {
  if (!existsSync(new URL(file, root))) throw new Error(`Sayfa veya görsel eksik: ${file}`);
}
const strategies = JSON.parse(read("content/strategies.json")).strategies;
const articles = JSON.parse(read("content/articles.json")).articles.filter(a => !a.hidden); // gizlenen içerik yok sayılır
const settings = read("assets/js/ayarlar.js");
const setting = name => (settings.match(new RegExp(`${name}:\\s*"(https://[^"\\s]+|[^"\\s]*@[^"\\s]+)"`)) || [])[1] || "";
// The App Store address the app itself uses (app/src/app-info.js), so the site and the app never disagree.
const APP_STORE_URL = (read("app/src/app-info.js").match(/APP_STORE_URL\s*=\s*"(https:\/\/apps\.apple\.com\/[^"\s]+)"/) || [])[1] || "";

const escape = value => String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const unescape = value => value.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const absolute = path => new URL(path, base).href;
// Firebase Hosting cleanUrls: /stratejiler/x (no .html), the address the visitor actually lands on.
const canonical = path => absolute(path === "index.html" ? "./" : path.replace(/\.html$/, ""));
const isEnglish = path => path === "en.html" || path.startsWith("en/");
// Yalnızca iki İspanyolca sayfa var (App Store'un İspanyolca sayfası için): Türkçe karşılıklarıyla.
const SPANISH = { "es/privacidad.html": "gizlilik.html", "es/contacto.html": "iletisim.html" };
const langOf = path => SPANISH[path] ? "es" : isEnglish(path) ? "en" : "tr";
// Aynı sayfanın iki dildeki karşılığı (yalnızca çevirisi olan sayfalar).
const PAIRS = { "index.html": "en.html", "hakkimizda.html": "en/about.html", "iletisim.html": "en/contact.html", "odak.html": "en/focus.html", "gizlilik.html": "en/privacy.html", "kullanim-kosullari.html": "en/terms.html" };
// Strategy and story pages pair by slug: stratejiler/x ↔ en/strategies/x, icerikler/x ↔ en/stories/x.
const SLUG_PAIRS = [["stratejiler/", "en/strategies/"], ["icerikler/", "en/stories/"]];
const counterpart = path => {
  if (path === "stratejiler.html") return "en/strategies.html";
  if (path === "en/strategies.html") return "stratejiler.html";
  for (const [tr, en] of SLUG_PAIRS) {
    if (path.startsWith(tr)) return en + path.slice(tr.length);
    if (path.startsWith(en)) return tr + path.slice(en.length);
  }
  return PAIRS[SPANISH[path] ?? path] || Object.keys(PAIRS).find(tr => PAIRS[tr] === path);
};

const SEO_BLOCK = /[ \t]*<!-- yayın-seo -->[\s\S]*?<!-- \/yayın-seo -->\r?\n?/g;
const LD_JSON = /<script type="application\/ld\+json">[\s\S]*?<\/script>/g;
const HOST_BLOCK = /[ \t]*<!-- yayın-host -->[\s\S]*?<!-- \/yayın-host -->\r?\n?/g;
// Görünür tarih (strateji ve hikâye sayfalarının üst satırında). Hash'ten önce silinir: yoksa tarihin
// kendisi içeriği "değiştirir" ve lastmod her build'de bugüne kayardı.
const DATE_BLOCK = /<!-- yayın-tarih -->[\s\S]*?<!-- \/yayın-tarih -->/g;
// Üst menüdeki Acil Durum bağlantısı içerik değildir: sayfanın güncellenme tarihini etkilemez.
const TIMER_LINK = /<a [^>]*class="header-acil"[\s\S]*?<\/a>/;
const strip = html => html.replace(SEO_BLOCK, "").replace(LD_JSON, "").replace(HOST_BLOCK, "").replace(DATE_BLOCK, "");

// ---------------------------------------------------------------- Firebase varsayılan adresleri
// Firebase Hosting aynı dosyaları projenin varsayılan adreslerinde de sunar (<proje>.web.app ve
// <proje>.firebaseapp.com); firebase.json adrese (host'a) göre yönlendirme yapamaz. Bu küçük betik
// ziyaretçiyi oradan modagir.app'e taşır ve sayfaya noindex ekler.
//   - Yalnızca projenin KENDİ iki varsayılan adresi eşleşir. Önizleme kanalları
//     (<proje>--<kanal>-<hash>.web.app) eşleşmez: `firebase hosting:channel:deploy` ile açılan
//     önizlemeler yönlendirilmeden çalışmaya devam eder. Sondaki nokta ("<proje>.web.app.") silinir.
//   - Sınır: hem yönlendirme hem noindex JavaScript ile eklenir. JS çalıştırmayan tarayıcılar
//     (çoğu zaman Bingbot; GPTBot, ClaudeBot, PerplexityBot, OAI-SearchBot…) bunları görmez ve
//     web.app kopyasını 200 ile okur. Onlar için asıl koruma her sayfadaki canonical etiketidir
//     (yayın-seo bloğu; hep https://modagir.app/... gösterir); robots.txt ve llms*.txt de web.app'te
//     aynen sunulur.
//   - Kesin (sunucu tarafı) çözüm: varsayılan adresleri kapatmak — Firebase konsolu → Hosting →
//     varsayılan site alan adları (web.app / firebaseapp.com) ayarı — ya da modagir.app'i ayrı bir
//     hosting sitesine/hedefine (firebase.json "target") taşıyıp varsayılan siteyi tek bir yönlendirme
//     sayfasıyla bırakmak.
const firebaseProject = (() => {
  try { return JSON.parse(read(".firebaserc")).projects?.default || ""; } catch { return ""; }
})();
const hostPattern = `^${firebaseProject.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\.(web\\.app|firebaseapp\\.com)$`;
const hostGuard = firebaseProject ? [
  "  <!-- yayın-host -->",
  `  <script>(function(h){h=h.replace(/\\.$/,"");if(h.indexOf("--")<0&&/${hostPattern}/.test(h)){var m=document.createElement("meta");m.name="robots";m.content="noindex";document.head.appendChild(m);location.replace(${JSON.stringify(base.origin)}+location.pathname+location.search+location.hash)}})(location.hostname)</script>`,
  "  <!-- /yayın-host -->",
  "",
].join("\n") : "";
// Kapsam dışı sayfalar (çalışma kartları: kanonik/sitemap yok) yalnızca bu betiği alır; kanonik
// sayfalara aşağıda yayın-seo bloğuyla birlikte eklenir. hakkinda.html dosyası yok (firebase.json 301).
for (const file of JSON.parse(read("web-content-manifest.json"))) {
  if (pages.includes(file) || !file.endsWith(".html") || !existsSync(new URL(file, root))) continue;
  const target = new URL(file, root);
  const html = strip(readFileSync(target, "utf8"));
  writeFileSync(target, hostGuard ? html.replace("</head>", hostGuard + "</head>") : html);
}

// ---------------------------------------------------------------- lastmod / datePublished
const lastmodFile = new URL("seo-lastmod.json", root);
const lastmod = existsSync(lastmodFile) ? JSON.parse(readFileSync(lastmodFile, "utf8")) : {};
const today = new Date().toISOString().slice(0, 10);
const firstCommit = path => {
  try {
    return execFileSync("git", ["log", "--diff-filter=A", "--follow", "--format=%cs", "--", path], { cwd: new URL(".", root), encoding: "utf8" })
      .trim().split("\n").filter(Boolean).pop() || today;
  } catch {
    return today;
  }
};

// ---------------------------------------------------------------- JSON-LD
const publisher = {
  "@type": "Organization", "@id": `${absolute("./")}#organization`, name: "Moda Gir", alternateName: "Taped In", url: absolute("./"),
  logo: { "@type": "ImageObject", url: absolute(LOGO), width: 512, height: 512 },
};
const sameAs = ["INSTAGRAM_URL", "YOUTUBE_URL", "TIKTOK_URL"].map(setting).filter(Boolean);
const bySlug = list => Object.fromEntries(list.map(item => [item.slug, item]));
const strategyBySlug = bySlug(strategies);
const articleBySlug = bySlug(articles);

function structuredData(path, title, description, dates, full) {
  const url = canonical(path);
  const page = { url, mainEntityOfPage: { "@type": "WebPage", "@id": url }, inLanguage: langOf(path) };
  let match = path.match(/^stratejiler\/(.+)\.html$/);
  if (match && strategyBySlug[match[1]]) {
    const s = strategyBySlug[match[1]];
    return {
      "@context": "https://schema.org", "@type": "Article", ...page,
      headline: s.title.slice(0, 110), description: s.summary,
      image: [absolute(`assets/images/kapaklar/${s.slug}.svg`), absolute(OG_IMAGE)],
      datePublished: dates.published, dateModified: dates.modified,
      author: { "@id": publisher["@id"], "@type": "Organization", name: "Moda Gir", url: absolute("./") },
      publisher, articleSection: s.category, keywords: s.intents.join(", "),
      ...(s.person ? { about: { "@type": "Person", name: s.person } } : {}),
      ...(s.source?.note ? { citation: s.source.note } : {}),
    };
  }
  match = path.match(/^icerikler\/(.+)\.html$/);
  if (match && articleBySlug[match[1]]) {
    const a = articleBySlug[match[1]];
    return {
      "@context": "https://schema.org", "@type": "Article", ...page,
      headline: a.title.slice(0, 110), description: a.summary, image: [absolute(OG_IMAGE)],
      datePublished: dates.published, dateModified: dates.modified,
      author: { "@id": publisher["@id"], "@type": "Organization", name: "Moda Gir", url: absolute("./") },
      publisher, genre: "Röportaj",
      about: { "@type": "Person", name: a.person, ...(a.role ? { jobTitle: a.role } : {}) },
    };
  }
  // İngilizce strateji ve hikâyeler: başlık ve özet sayfanın kendisinden (og:), kişi ve kategori Türkçe kaynaktan.
  match = path.match(/^en\/(strategies|stories)\/(.+)\.html$/);
  const source = match && (match[1] === "strategies" ? strategyBySlug : articleBySlug)[match[2]];
  if (source) {
    return {
      "@context": "https://schema.org", "@type": "Article", ...page,
      headline: unescape(full.title).slice(0, 110), description: unescape(full.description),
      image: match[1] === "strategies" ? [absolute(`assets/images/kapaklar/${source.slug}.svg`), absolute(OG_IMAGE)] : [absolute(OG_IMAGE)],
      datePublished: dates.published, dateModified: dates.modified,
      author: { "@id": publisher["@id"], "@type": "Organization", name: "Moda Gir", url: absolute("./") },
      publisher, ...(match[1] === "strategies" ? { articleSection: source.category } : { genre: "Interview" }),
      ...(source.person ? { about: { "@type": "Person", name: source.person, ...(source.role ? { jobTitle: source.role } : {}) } } : {}),
    };
  }
  if (path === "index.html" || path === "en.html") {
    return {
      "@context": "https://schema.org",
      "@graph": [
        { ...publisher, ...(sameAs.length ? { sameAs } : {}),
          ...(setting("CONTACT_EMAIL") ? { email: setting("CONTACT_EMAIL") } : {}) },
        { "@type": "WebSite", "@id": `${absolute("./")}#website`, url: absolute("./"), name: "Moda Gir", alternateName: "Taped In",
          inLanguage: ["tr", "en"], publisher: { "@id": publisher["@id"] }, description: unescape(description) },
        ...(APP_STORE_URL ? [{
          "@type": "MobileApplication", "@id": `${absolute("./")}#app`, name: isEnglish(path) ? "Taped In" : "Moda Gir",
          alternateName: isEnglish(path) ? "Moda Gir" : "Taped In", operatingSystem: "iOS, iPadOS",
          applicationCategory: "ProductivityApplication",
          applicationSubCategory: isEnglish(path) ? "Focus and getting started" : "Odaklanma ve başlama",
          inLanguage: ["tr", "en"], url: canonical(path), installUrl: APP_STORE_URL, downloadUrl: APP_STORE_URL,
          image: absolute(LOGO), description: unescape(description), publisher: { "@id": publisher["@id"] },
          offers: { "@type": "Offer", price: "0", priceCurrency: "TRY", availability: "https://schema.org/InStock" },
        }] : []),
      ],
    };
  }
  return { "@context": "https://schema.org", "@type": "WebPage", ...page, name: unescape(title), description: unescape(description),
    isPartOf: { "@id": `${absolute("./")}#website` } };
}

// ---------------------------------------------------------------- görünür tarih + RSS
const CATEGORY = { "odaklanma": "Odaklanma", "karar-verme": "Karar Verme", "ogrenme": "Öğrenme",
  "zaman-yonetimi": "Zaman Yönetimi", "disiplin": "Disiplin", "yaraticilik": "Yaratıcılık" };
const TR_MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const trDate = iso => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${TR_MONTHS[m - 1]} ${y}`; };
const enDate = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
// Article JSON-LD alan İngilizce sayfalar (tarih görünür ama RSS'e girmez: besleme Türkçe).
const isEnglishArticle = path => {
  const match = path.match(/^en\/(strategies|stories)\/(.+)\.html$/);
  return Boolean(match && (match[1] === "strategies" ? strategyBySlug : articleBySlug)[match[2]]);
};
const rfc822 = iso => new Date(`${iso}T09:00:00+03:00`).toUTCString(); // RSS pubDate (İstanbul sabahı)
// Article JSON-LD alan sayfalar (yalnızca Türkçe strateji ve hikâyeler): tarih görünür, RSS'e girer.
const feedEntry = path => {
  let match = path.match(/^stratejiler\/(.+)\.html$/);
  if (match && strategyBySlug[match[1]]) return { kind: "Strateji", item: strategyBySlug[match[1]] };
  match = path.match(/^icerikler\/(.+)\.html$/);
  if (match && articleBySlug[match[1]]) return { kind: "Hikâye", item: articleBySlug[match[1]] };
  return null;
};
// Google: görünür tarih, datePublished/dateModified ile aynı olmalı. Sayfanın ilk "eyebrow" satırına eklenir.
const withDate = (html, file, dates) => {
  const updated = dates.modified > dates.published;
  const iso = updated ? dates.modified : dates.published;
  const label = isEnglish(file) ? `${updated ? "Updated" : "Published"} <time datetime="${iso}">${enDate(iso)}</time>`
    : `${updated ? "Güncelleme" : "Yayın"} <time datetime="${iso}">${trDate(iso)}</time>`;
  const stamp = `<!-- yayın-tarih --> · ${label}<!-- /yayın-tarih -->`;
  const eyebrow = /(<div class="page-intro">\s*<p class="eyebrow">[^<]*)(<\/p>)/;
  if (!eyebrow.test(html)) throw new Error(`Tarih satırı eklenemedi (page-intro/eyebrow yok): ${file}`);
  return html.replace(eyebrow, `$1${stamp}$2`);
};
const FEED = "rss.xml";
const feedItems = [];

// ---------------------------------------------------------------- sayfalara etiketler
const sitemapEntries = [];
for (const file of pages) {
  const target = new URL(file, root);
  const html = strip(readFileSync(target, "utf8"));
  // Yalnızca görünen içerik (<body>): <title> veya açıklamayı arama için kısaltmak sayfayı "güncellemez".
  const hash = createHash("sha256").update(html.replace(/<head>[\s\S]*?<\/head>/, "").replace(TIMER_LINK, "")).digest("hex").slice(0, 16);
  const entry = lastmod[file];
  const modified = entry?.hash === hash ? entry.date : today;
  lastmod[file] = { hash, date: modified };
  const dates = { published: firstCommit(file) > modified ? modified : firstCommit(file), modified };
  const feed = feedEntry(file);
  if (feed) feedItems.push({ ...feed, url: canonical(file), dates });

  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || "Moda Gir";
  const description = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
  // Paylaşım kartındaki tam başlık ve özet: arama sonucu için kısaltılmış <title>/description'dan önce.
  const full = {
    title: ((html.match(/<meta property="og:title" content="([^"]*)"/) || [])[1] || title).replace(/ · (Moda Gir|Taped In)$/, ""),
    description: (html.match(/<meta property="og:description" content="([^"]*)"/) || [])[1] || description,
  };
  const self = canonical(file);
  const other = counterpart(file);
  const trFile = SPANISH[file] ?? (isEnglish(file) ? other : file);
  const trUrl = canonical(trFile);
  const esFile = Object.keys(SPANISH).find(es => SPANISH[es] === trFile);
  const alternates = [
    `  <link rel="alternate" hreflang="tr" href="${escape(trUrl)}">`,
    ...(other || isEnglish(file) ? [`  <link rel="alternate" hreflang="en" href="${escape(isEnglish(file) ? self : canonical(other))}">`] : []),
    ...(esFile ? [`  <link rel="alternate" hreflang="es" href="${escape(canonical(esFile))}">`] : []),
    `  <link rel="alternate" hreflang="x-default" href="${escape(trUrl)}">`,
  ];
  const image = absolute(OG_IMAGE);
  const tags = [
    "  <!-- yayın-seo -->",
    `  <link rel="canonical" href="${escape(self)}">`,
    ...alternates,
    `  <link rel="alternate" type="application/rss+xml" title="Moda Gir · stratejiler ve hikâyeler" href="${escape(absolute(FEED))}">`,
    `  <meta property="og:url" content="${escape(self)}">`,
    ...(html.includes('property="og:title"') ? [] : [`  <meta property="og:title" content="${title}">`]),
    ...(html.includes('property="og:description"') ? [] : [`  <meta property="og:description" content="${description}">`]),
    `  <meta property="og:image" content="${escape(image)}">`,
    '  <meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">',
    '  <meta name="twitter:card" content="summary_large_image">',
    `  <meta name="twitter:title" content="${title}">`,
    `  <meta name="twitter:description" content="${description}">`,
    `  <meta name="twitter:image" content="${escape(image)}">`,
    `  <script type="application/ld+json">${JSON.stringify(structuredData(file, title, description, dates, full)).replace(/</g, "\\u003c")}</script>`,
    "  <!-- /yayın-seo -->",
    "",
  ];
  const body = feed || isEnglishArticle(file) ? withDate(html, file, dates) : html;
  writeFileSync(target, body.replace("</head>", tags.join("\n") + hostGuard + "</head>"));
  const alt = other
    ? [...new Set([file, other, trFile, ...(esFile ? [esFile] : [])])].map(p => `    <xhtml:link rel="alternate" hreflang="${langOf(p)}" href="${escape(canonical(p))}"/>`)
      .concat(`    <xhtml:link rel="alternate" hreflang="x-default" href="${escape(trUrl)}"/>`) : [];
  sitemapEntries.push([`  <url>`, `    <loc>${escape(self)}</loc>`, `    <lastmod>${modified}</lastmod>`, ...alt, `  </url>`].join("\n"));
}
writeFileSync(lastmodFile, JSON.stringify(Object.fromEntries(Object.entries(lastmod).filter(([p]) => pages.includes(p)).sort()), null, 2) + "\n");

writeFileSync(new URL("sitemap.xml", root), [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ...sitemapEntries,
  "</urlset>",
  "",
].join("\n"));

// ---------------------------------------------------------------- rss.xml
// Türkçe strateji ve hikâyeler, en yeni yayın önce. lastBuildDate bugün değil en son içerik değişikliği:
// içerik değişmediyse dosya da değişmez.
feedItems.sort((a, b) => b.dates.published.localeCompare(a.dates.published) || a.url.localeCompare(b.url));
const xml = value => escape(value).replaceAll(">", "&gt;");
const newest = feedItems.reduce((max, f) => (f.dates.modified > max ? f.dates.modified : max), "");
writeFileSync(new URL(FEED, root), [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
  "  <channel>",
  "    <title>Moda Gir · stratejiler ve hikâyeler</title>",
  `    <link>${xml(absolute("./"))}</link>`,
  `    <atom:link href="${xml(absolute(FEED))}" rel="self" type="application/rss+xml"/>`,
  "    <description>Başarılı insanların odaklanma ve başlama yöntemleri: Keşfet • Anla • Kendine Uyarla • Dene. Yeni stratejiler ve özgün konuk hikâyeleri.</description>",
  "    <language>tr</language>",
  ...(newest ? [`    <lastBuildDate>${rfc822(newest)}</lastBuildDate>`] : []),
  ...feedItems.map(({ kind, item, url, dates }) => [
    "    <item>",
    `      <title>${xml(item.title)}</title>`,
    `      <link>${xml(url)}</link>`,
    `      <guid isPermaLink="true">${xml(url)}</guid>`,
    `      <pubDate>${rfc822(dates.published)}</pubDate>`,
    `      <category>${xml(kind === "Strateji" ? (CATEGORY[item.category] || item.category) : "Özgün içerik")}</category>`,
    `      <description>${xml(item.summary)}</description>`,
    "    </item>",
  ].join("\n")),
  "  </channel>",
  "</rss>",
  "",
].join("\n"));

// ---------------------------------------------------------------- robots.txt
const AI_CRAWLERS = ["GPTBot", "OAI-SearchBot", "ChatGPT-User", "Google-Extended", "PerplexityBot", "ClaudeBot", "Claude-SearchBot", "Applebot-Extended"];
writeFileSync(new URL("robots.txt", root), [
  "# Moda Gir · arama motorları ve yapay zekâ tarayıcıları siteyi tarayabilir.",
  `# LLM rehberi: ${absolute("llms.txt")} · tam metin: ${absolute("llms-full.txt")}`,
  "",
  "User-agent: *",
  "Allow: /",
  "",
  ...AI_CRAWLERS.flatMap(bot => [`User-agent: ${bot}`, "Allow: /", ""]),
  `Sitemap: ${absolute("sitemap.xml")}`,
  "",
].join("\n"));

// ---------------------------------------------------------------- llms.txt / llms-full.txt
const STEP = [["discover", "Keşfet"], ["understand", "Anla"], ["adapt", "Kendine Uyarla"], ["try", "Dene"]];
const md = text => String(text).replace(/\r\n/g, "\n").trim();
const email = setting("CONTACT_EMAIL");
const intro = [
  "# Moda Gir",
  "",
  "> Moda Gir, başarılı insanların odaklanma ve başlama yöntemlerini dört adımda (Keşfet • Anla • Kendine Uyarla • Dene) günlük hayatta denenebilir hâle getiren bir odaklanma istasyonudur: modagir.app'te Türkçe bir strateji kütüphanesi ve özgün konuk hikâyeleri, iOS'ta aynı içerikle çalışan bir uygulama.",
  "",
  "- Dil: Türkçe (İngilizce tanıtım: https://modagir.app/en)",
  `- ${strategies.length} strateji, ${articles.length} özgün konuk hikâyesi. Her strateji bir kaynağa (kişi, kitap ya da araştırma) dayanır.`,
  "- Her stratejinin dört adımı: Keşfet (yöntemin özü), Anla (neden işe yarar), Kendine Uyarla (kendi hayatına taşı), Dene (bugün atılacak somut adım).",
  ...(APP_STORE_URL ? [`- iOS uygulaması (iPhone ve iPad, ücretsiz; İngilizce adı Taped In): ${APP_STORE_URL}`] : []),
  ...(email ? [`- İletişim: ${email}`] : []),
  "",
];
const strategyLine = s => `- [${s.title}](${canonical(`stratejiler/${s.slug}.html`)}): ${s.summary} (${CATEGORY[s.category] || s.category}${s.person ? ` · ${s.person}` : ""})`;
const articleLine = a => `- [${a.title}](${canonical(`icerikler/${a.slug}.html`)}): ${a.summary} (${a.person}${a.role ? `, ${a.role}` : ""})`;
writeFileSync(new URL("llms.txt", root), [
  ...intro,
  "## Ana sayfalar",
  "",
  `- [Ana sayfa](${absolute("./")}): Moda Gir'in tanıtımı, öne çıkan stratejiler ve konuk hikâyeleri`,
  `- [Stratejiler](${canonical("stratejiler.html")}): ${strategies.length} stratejinin tamamı, kategori ve arama ile`,
  `- [Özgün içerikler](${canonical("icerikler.html")}): başarılı isimlerle yapılmış özgün odaklanma röportajları`,
  `- [Kategoriler](${canonical("kategoriler.html")}): stratejilerin konulara göre dağılımı`,
  `- [Odak Sayacı](${canonical("odak.html")}): süre seçmeden başlayan, ileri sayan ücretsiz tam ekran web sayacı`,
  `- [Hakkımızda](${canonical("hakkimizda.html")}): Moda Gir'in neden kurulduğu`,
  `- [İletişim](${canonical("iletisim.html")}): destek, iş birliği ve röportaj talepleri`,
  `- [English](${canonical("en.html")}): English overview (the app is called Taped In in English)`,
  `- [Focus Timer](${canonical("en/focus.html")}): free full-screen web timer that counts up, no length to pick`,
  `- [About](${canonical("en/about.html")}): why Taped In (Moda Gir) was built`,
  `- [Contact](${canonical("en/contact.html")}): contact page in English`,
  `- [Gizlilik ve çerezler](${canonical("gizlilik.html")}): uygulamada analiz aracı yok; web sitesinde yalnızca onayla çerezsiz Umami istatistiği`,
  "",
  "## Stratejiler",
  "",
  ...strategies.map(strategyLine),
  "",
  "## Özgün içerikler",
  "",
  ...articles.map(articleLine),
  "",
  "## Optional",
  "",
  `- [Tam metin](${absolute("llms-full.txt")}): tüm stratejilerin dört adımı, kaynakları ve konuk röportajlarının tam metni`,
  "",
].join("\n"));

const strategyFull = s => {
  const out = [`## ${s.title}`, "", `- Adres: ${canonical(`stratejiler/${s.slug}.html`)}`, `- Kategori: ${CATEGORY[s.category] || s.category}`];
  if (s.person) out.push(`- Kaynak kişi: ${s.person}`);
  if (s.intents?.length) out.push(`- Aranan ihtiyaçlar: ${s.intents.join(", ")}`);
  out.push("", `**Özet:** ${md(s.summary)}`, "");
  for (const [key, label] of STEP) {
    const step = s.steps[key];
    out.push(`### ${label}: ${step.title}`, "", md(step.body), "");
    const prompts = (step.actions || []).flatMap(action => action.prompts || []);
    if (prompts.length) out.push("Kendine sor:", "", ...prompts.map(p => `- ${p}`), "");
  }
  if (s.source?.note) out.push(`**Kaynak:** ${md(s.source.note)}${s.source.url ? ` (${s.source.url})` : ""}`, "");
  return out.join("\n");
};
const articleFull = a => {
  const out = [`## ${a.title}`, "", `- Adres: ${canonical(`icerikler/${a.slug}.html`)}`, `- Konuk: ${a.person}${a.role ? ` (${a.role})` : ""}`,
    "", `**Özet:** ${md(a.summary)}`, ""];
  for (const section of a.sections) out.push(`### ${section.heading}`, "", md(section.body), "");
  if (a.try) out.push(`### ${a.try.title}`, "", md(a.try.body), "");
  if (a.source?.note) out.push(`**Kaynak:** ${md(a.source.note)}${a.source.url ? ` (${a.source.url})` : ""}`, "");
  return out.join("\n");
};
writeFileSync(new URL("llms-full.txt", root), [
  ...intro,
  `Bu dosya ${absolute("llms.txt")} dizinindeki her içeriğin tam metnidir.`,
  "",
  "# Stratejiler",
  "",
  ...strategies.map(strategyFull),
  "# Özgün içerikler (konuk röportajları)",
  "",
  ...articles.map(articleFull),
].join("\n"));

console.log(`SEO: ${pages.length} sayfa · sitemap ${sitemapEntries.length} adres · robots.txt · llms.txt · llms-full.txt`);
