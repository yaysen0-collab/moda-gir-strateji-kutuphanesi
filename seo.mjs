// Technical SEO + GEO: run by `npm run seo` (and `npm run build`).
//   - On every canonical page: canonical, hreflang (tr / en / x-default), og:url, og:image, the missing
//     og:title / og:description, Twitter Card and JSON-LD (Article, WebSite, Organization)
//   - sitemap.xml (lastmod: the day the page content really changed; kept in seo-lastmod.json)
//   - robots.txt (search engines + AI crawlers, pointing to the sitemap and llms.txt)
//   - llms.txt and llms-full.txt (the https://llmstxt.org format)
// Worksheet pages are noindex and hakkinda.html is a redirect: both are out of scope
// (worksheets only get the Firebase default-address redirect).
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

// Live site address: modagir.app (Firebase Hosting). Pass another address as an argument.
const SITE_URL = "https://modagir.app/";
const input = process.argv[2] ?? SITE_URL;
const base = new URL(input);
if (base.protocol !== "https:" || base.username || base.password || base.search || base.hash) {
  throw new Error("Give an HTTPS site address with no query and no credentials.");
}
if (!base.pathname.endsWith("/")) base.pathname += "/";

const root = new URL("./", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");
const pages = JSON.parse(read("web-content-manifest.json"))
  .filter(path => !path.startsWith("calisma-kartlari/") && path !== "hakkinda.html");
const OG_IMAGE = "assets/images/moda-gir-paylasim.png";
const LOGO = "assets/images/moda-gir-app-icon-512.png";
for (const file of [...pages, OG_IMAGE, LOGO]) {
  if (!existsSync(new URL(file, root))) throw new Error(`Page or image missing: ${file}`);
}
const strategies = JSON.parse(read("content/strategies.json")).strategies;
const articles = JSON.parse(read("content/articles.json")).articles.filter(a => !a.hidden); // hidden content is ignored
const settings = read("assets/js/settings.js");
const setting = name => (settings.match(new RegExp(`${name}:\\s*"(https://[^"\\s]+|[^"\\s]*@[^"\\s]+)"`)) || [])[1] || "";
// The App Store address the app itself uses (app/src/app-info.js), so the site and the app never disagree.
const APP_STORE_URL = (read("app/src/app-info.js").match(/APP_STORE_URL\s*=\s*"(https:\/\/apps\.apple\.com\/[^"\s]+)"/) || [])[1] || "";

const escape = value => String(value).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const unescape = value => value.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const absolute = path => new URL(path, base).href;
// Firebase Hosting cleanUrls: /stratejiler/x (no .html), the address the visitor actually lands on.
const canonical = path => absolute(path === "index.html" ? "./" : path.replace(/\.html$/, ""));
const isEnglish = path => path === "en.html" || path.startsWith("en/");
// Only two Spanish pages exist (for the Spanish App Store listing), paired with their Turkish pages.
const SPANISH = { "es/privacidad.html": "gizlilik.html", "es/contacto.html": "iletisim.html" };
const langOf = path => SPANISH[path] ? "es" : isEnglish(path) ? "en" : "tr";
// The same page in both languages (only pages that have a translation).
const PAIRS = { "index.html": "en.html", "hakkimizda.html": "en/about.html", "dergi.html": "en/magazine.html", "icerikler.html": "en/stories.html", "iletisim.html": "en/contact.html", "odak.html": "en/focus.html", "gizlilik.html": "en/privacy.html", "kullanim-kosullari.html": "en/terms.html" };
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

const SEO_BLOCK = /[ \t]*<!-- seo-tags -->[\s\S]*?<!-- \/seo-tags -->\r?\n?/g;
const LD_JSON = /<script type="application\/ld\+json">[\s\S]*?<\/script>/g;
const HOST_BLOCK = /[ \t]*<!-- seo-host -->[\s\S]*?<!-- \/seo-host -->\r?\n?/g;
// The visible date (top line of strategy and story pages). Removed before hashing: otherwise the date
// itself would "change" the content and lastmod would move to today on every build.
const DATE_BLOCK = /<!-- seo-date -->[\s\S]*?<!-- \/seo-date -->/g;
// The shared top menu and footer are not content: changing them does not affect the pages' updated dates.
const PAGE_FRAME = /<header[\s\S]*?<\/header>|<footer[\s\S]*?<\/footer>/g;
const strip = html => html.replace(SEO_BLOCK, "").replace(LD_JSON, "").replace(HOST_BLOCK, "").replace(DATE_BLOCK, "");

// ---------------------------------------------------------------- Firebase default addresses
// Firebase Hosting also serves the same files at the project's default addresses (<project>.web.app and
// <project>.firebaseapp.com); firebase.json cannot redirect by host. This small script moves the
// visitor from there to modagir.app and adds noindex to the page.
//   - Only the project's OWN two default addresses match. Preview channels
//     (<project>--<channel>-<hash>.web.app) do not: previews opened with `firebase hosting:channel:deploy`
//     keep working without a redirect. A trailing dot ("<project>.web.app.") is removed.
//   - Limit: both the redirect and the noindex are added with JavaScript. Crawlers that run no JS
//     (often Bingbot; GPTBot, ClaudeBot, PerplexityBot, OAI-SearchBot…) never see them and
//     read the web.app copy with a 200. For them the real protection is the canonical tag on every page
//     (the seo-tags block; always points to https://modagir.app/...); robots.txt and llms*.txt are
//     served the same on web.app.
//   - The definitive (server-side) fix: turn the default addresses off — Firebase console → Hosting →
//     default site domains (web.app / firebaseapp.com) — or move modagir.app to a separate hosting
//     site/target (firebase.json "target") and leave the default site with a single redirect page.
const firebaseProject = (() => {
  try { return JSON.parse(read(".firebaserc")).projects?.default || ""; } catch { return ""; }
})();
const hostPattern = `^${firebaseProject.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\.(web\\.app|firebaseapp\\.com)$`;
const hostGuard = firebaseProject ? [
  "  <!-- seo-host -->",
  `  <script>(function(h){h=h.replace(/\\.$/,"");if(h.indexOf("--")<0&&/${hostPattern}/.test(h)){var m=document.createElement("meta");m.name="robots";m.content="noindex";document.head.appendChild(m);location.replace(${JSON.stringify(base.origin)}+location.pathname+location.search+location.hash)}})(location.hostname)</script>`,
  "  <!-- /seo-host -->",
  "",
].join("\n") : "";
// Out-of-scope pages (worksheets: no canonical, no sitemap) only get this script; canonical pages
// get it below together with the seo-tags block. There is no hakkinda.html file (firebase.json 301).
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
  // English strategies and stories: title and summary from the page itself (og:), person and category from the Turkish source.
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

// ---------------------------------------------------------------- visible date + RSS
const CATEGORY = { "odaklanma": "Odaklanma", "karar-verme": "Karar Verme", "ogrenme": "Öğrenme",
  "zaman-yonetimi": "Zaman Yönetimi", "disiplin": "Disiplin", "yaraticilik": "Yaratıcılık" };
const TR_MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const trDate = iso => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${TR_MONTHS[m - 1]} ${y}`; };
const enDate = iso => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
// English pages with Article JSON-LD (the date shows, but they stay out of the RSS: the feed is Turkish).
const isEnglishArticle = path => {
  const match = path.match(/^en\/(strategies|stories)\/(.+)\.html$/);
  return Boolean(match && (match[1] === "strategies" ? strategyBySlug : articleBySlug)[match[2]]);
};
const rfc822 = iso => new Date(`${iso}T09:00:00+03:00`).toUTCString(); // RSS pubDate (morning in Istanbul)
// Pages with Article JSON-LD (Turkish strategies and stories only): the date shows and they enter the RSS.
const feedEntry = path => {
  let match = path.match(/^stratejiler\/(.+)\.html$/);
  if (match && strategyBySlug[match[1]]) return { kind: "strategy", item: strategyBySlug[match[1]] };
  match = path.match(/^icerikler\/(.+)\.html$/);
  if (match && articleBySlug[match[1]]) return { kind: "story", item: articleBySlug[match[1]] };
  return null;
};
// Google: the visible date must match datePublished/dateModified. Added to the page's first "eyebrow" line.
const withDate = (html, file, dates) => {
  const updated = dates.modified > dates.published;
  const iso = updated ? dates.modified : dates.published;
  const label = isEnglish(file) ? `${updated ? "Updated" : "Published"} <time datetime="${iso}">${enDate(iso)}</time>`
    : `${updated ? "Güncelleme" : "Yayın"} <time datetime="${iso}">${trDate(iso)}</time>`;
  const stamp = `<!-- seo-date --> · ${label}<!-- /seo-date -->`;
  const eyebrow = /(<div class="page-intro">\s*<p class="eyebrow">[^<]*)(<\/p>)/;
  if (!eyebrow.test(html)) throw new Error(`Could not add the date line (no page-intro/eyebrow): ${file}`);
  return html.replace(eyebrow, `$1${stamp}$2`);
};
const FEED = "rss.xml";
const feedItems = [];

// ---------------------------------------------------------------- tags on the pages
const sitemapEntries = [];
for (const file of pages) {
  const target = new URL(file, root);
  const html = strip(readFileSync(target, "utf8"));
  // Only visible content (<body>): shortening the <title> or description for search does not "update" the page.
  const hash = createHash("sha256").update(html.replace(/<head>[\s\S]*?<\/head>/, "").replace(PAGE_FRAME, "")).digest("hex").slice(0, 16);
  const entry = lastmod[file];
  const modified = entry?.hash === hash ? entry.date : today;
  lastmod[file] = { hash, date: modified };
  const dates = { published: firstCommit(file) > modified ? modified : firstCommit(file), modified };
  const feed = feedEntry(file);
  if (feed) feedItems.push({ ...feed, url: canonical(file), dates });

  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || "Moda Gir";
  const description = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || "";
  // The full title and summary for the share card: preferred over the <title>/description shortened for search.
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
    "  <!-- seo-tags -->",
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
    "  <!-- /seo-tags -->",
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
// Turkish strategies and stories, newest first. lastBuildDate is the latest content change, not today:
// when the content did not change, neither does the file.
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
  "    <description>Odaklanma bilimi: hakemli araştırmalara dayanan stratejiler, kaynağıyla. Keşfet • Anla • Kendine Uyarla • Dene. Yeni stratejiler ve özgün konuk hikâyeleri.</description>",
  "    <language>tr</language>",
  ...(newest ? [`    <lastBuildDate>${rfc822(newest)}</lastBuildDate>`] : []),
  ...feedItems.map(({ kind, item, url, dates }) => [
    "    <item>",
    `      <title>${xml(item.title)}</title>`,
    `      <link>${xml(url)}</link>`,
    `      <guid isPermaLink="true">${xml(url)}</guid>`,
    `      <pubDate>${rfc822(dates.published)}</pubDate>`,
    `      <category>${xml(kind === "strategy" ? (CATEGORY[item.category] || item.category) : "Özgün içerik")}</category>`,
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
  "> Moda Gir, odaklanma üzerine hakemli araştırmaları dört adımda (Keşfet • Anla • Kendine Uyarla • Dene) kısa okumalara ve günlük hayatta denenebilir adımlara dönüştüren bir odaklanma bilimi uygulamasıdır: modagir.app'te Türkçe bir strateji kütüphanesi ve özgün konuk hikâyeleri, iOS'ta aynı içerikle çalışan bir uygulama.",
  "",
  "- Dil: Türkçe (İngilizce tanıtım: https://modagir.app/en)",
  `- ${strategies.length} strateji, ${articles.length} özgün konuk hikâyesi. Her strateji hakemli bir araştırmaya dayanır ve kaynağını (DOI) gösterir.`,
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
  `- [Dergi](${canonical("dergi.html")}): Moda Gir Dergisi: tanıtım sayısı okunabilir, birinci sayı yolda`,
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

console.log(`SEO: ${pages.length} pages · sitemap ${sitemapEntries.length} URLs · robots.txt · llms.txt · llms-full.txt`);
