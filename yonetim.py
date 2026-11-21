"""Local strategy editor and static release builder. No external dependencies."""
import base64
import binascii
from datetime import date
from html import escape
from http.server import BaseHTTPRequestHandler, HTTPServer
from io import BytesIO
import json
from pathlib import Path
import re
import sys
import unicodedata
from urllib.parse import urlsplit
from uuid import uuid4
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent
DRAFTS = ROOT / ".moda-gir" / "stratejiler.json"
HOST = "127.0.0.1"
PORT = 8780
MAX_IMAGE = 5 * 1024 * 1024
MAX_REQUEST = MAX_IMAGE * 4 // 3 + 1024 * 1024
CATEGORIES = {
    "odaklanma": "Odaklanma", "karar-verme": "Karar Verme", "ogrenme": "Öğrenme",
    "zaman-yonetimi": "Zaman Yönetimi", "disiplin": "Disiplin", "yaraticilik": "Yaratıcılık",
}
STEPS = {"discover": "Keşfet", "understand": "Anla", "adapt": "Kendine Uyarla", "try": "Dene"}
STEP_TITLES = {
    "discover": "Yöntemin özü", "understand": "Neden işe yarar?",
    "adapt": "Kendi hayatına taşı", "try": "Bugün ne yapabilirsin?",
}
PUBLIC_PAGES = ("index.html", "stratejiler.html", "kategoriler.html", "hakkimizda.html", "en.html")
EXAMPLES = (
    "calisma-karti.html", "stratejiler/iki-yonlu-kapi-kararlari.html",
    "stratejiler/zinciri-kirma.html", "stratejiler/zaman-yonetimi.html",
    "assets/js/bulten.js", "assets/images/karar.jpg", "assets/images/disiplin.jpg", "assets/images/zaman.jpg",
)
PUBLIC_ASSETS = (
    "assets/css/site.css", "assets/css/visual.css", "assets/js/site.js",
    "assets/css/web-content.css",
    "assets/images/moda-gir-icon.png", "assets/images/moda-gir-paylasim.png",
    "assets/images/moda-gir-app-icon.png",
    "assets/images/kaset-deck.jpg", "assets/images/kaset-serit.png", "assets/images/kaset-hazne-kapagi.jpg",
    "assets/audio/moda-gir-kaset.wav",
)


def read(path):
    return (ROOT / path).read_text(encoding="utf-8-sig")


def drafts():
    return json.loads(DRAFTS.read_text(encoding="utf-8")) if DRAFTS.exists() else []


def slug_for(title, occupied):
    letters = unicodedata.normalize("NFKD", title.lower().replace("ı", "i"))
    base = re.sub(r"[^a-z0-9]+", "-", letters.encode("ascii", "ignore").decode()).strip("-")[:75] or "strateji"
    slug = base
    suffix = 2
    while slug in occupied:
        slug = f"{base}-{suffix}"
        suffix += 1
    return slug


def https_url(value):
    if not isinstance(value, str) or re.search(r"[\\\s\x00-\x1f\x7f]", value):
        return False
    try:
        url = urlsplit(value)
        host = url.hostname
        return (
            url.scheme == "https" and bool(host) and url.username is None and url.password is None
            and url.port != 0
        )
    except ValueError:
        return False


def image_content(image):
    if not isinstance(image, str) or len(image) > MAX_IMAGE * 4 // 3 + 100:
        raise ValueError("Kapak görseli en fazla 5 MB olabilir.")
    formats = (
        ("data:image/jpeg;base64,", "jpg", lambda blob: blob.startswith(b"\xff\xd8\xff")),
        ("data:image/png;base64,", "png", lambda blob: blob.startswith(b"\x89PNG\r\n\x1a\n")),
        ("data:image/webp;base64,", "webp", lambda blob: blob.startswith(b"RIFF") and blob[8:12] == b"WEBP"),
    )
    for prefix, extension, valid in formats:
        if image.startswith(prefix):
            try:
                blob = base64.b64decode(image[len(prefix):], validate=True)
            except binascii.Error:
                break
            if len(blob) <= MAX_IMAGE and valid(blob):
                return extension, blob
            break
    raise ValueError("Kapak için JPG, PNG veya WebP dosyası seç.")


def save(payload):
    if not isinstance(payload, dict):
        raise ValueError("Strateji alanları okunamadı.")
    entries = drafts()
    previous = next((row for row in entries if row["id"] == payload.get("id")), None)
    if payload.get("id") and previous is None:
        raise ValueError("Bu strateji bulunamadı.")
    if previous and payload.get("revision") != previous["revision"]:
        raise ValueError("Bu strateji başka bir sekmede güncellendi. Sayfayı yenileyip tekrar aç.")

    fields = ("title", "summary", "person", "source", "source_url", "intents", "alt", "worksheet",
              "try_action", "try_minutes", *STEPS, *(f"{key}_title" for key in STEPS))
    item = {}
    for key in fields:
        value = payload.get(key, "")
        if not isinstance(value, str) or len(value) > (180 if key == "title" else 90 if key.endswith("_title") else 16000):
            raise ValueError("Bir metin alanı izin verilen uzunluğu aşıyor.")
        item[key] = value.strip()
    if not item["title"]:
        raise ValueError("Taslağa bir başlık yaz.")
    item["category"] = payload.get("category")
    if not isinstance(item["category"], str) or item["category"] not in CATEGORIES:
        raise ValueError("Bir kategori seç.")
    if item["source_url"] and not https_url(item["source_url"]):
        raise ValueError("Kaynak bağlantısı https:// ile başlamalı.")
    if item["try_action"] not in {"", "focus", "calendar", "none"}:
        raise ValueError("Dene aksiyonu için listedeki seçeneklerden birini kullan.")
    if item["try_minutes"] and not (item["try_minutes"].isdigit() and 1 <= int(item["try_minutes"]) <= 180):
        raise ValueError("Dene aksiyonunun süresi 1 ile 180 dakika arasında olmalı.")
    if len(item["worksheet"].splitlines()) > 5:
        raise ValueError("Bir sayfalık çalışma kartı için en fazla beş soru yaz.")
    item["image"] = payload.get("image") or (previous or {}).get("image", "")
    if item["image"]:
        image_content(item["image"])
    item["ready"] = payload.get("ready") is True
    if item["ready"] and any(not item[key] for key in ("summary", *STEPS)):
        raise ValueError("Yayına hazır demeden önce kısa özeti ve dört strateji bölümünü doldur.")
    item["minutes"] = max(1, (sum(len(item[key].split()) for key in STEPS) + 199) // 200)
    item["id"] = previous["id"] if previous else uuid4().hex
    item["revision"] = uuid4().hex
    item["slug"] = previous["slug"] if previous else slug_for(item["title"], {row["slug"] for row in entries})
    item["updated"] = date.today().isoformat()
    if previous:
        entries[entries.index(previous)] = item
    else:
        entries.append(item)
    DRAFTS.parent.mkdir(parents=True, exist_ok=True)
    temp = DRAFTS.with_suffix(".tmp")
    temp.write_text(json.dumps(entries, ensure_ascii=False, indent=2), encoding="utf-8")
    temp.replace(DRAFTS)
    return item


def paragraphs(value):
    return "".join(f"<p>{escape(line)}</p>" for line in value.splitlines() if line.strip())


def cover(item):
    if not item["image"]:
        return ""
    extension, _ = image_content(item["image"])
    return f"assets/gorseller/{item['slug']}.{extension}"


def component(text, tag):
    match = re.search(rf"<{tag}(?:\s[^>]*)?>[\s\S]*?</{tag}>", text)
    if not match:
        return ""
    return match.group()


def footer(text, prefix=""):
    return re.sub(
        r'<div class="weekly">[\s\S]*?</div>',
        f'<div class="weekly"><p class="label">Moda Gir bülteni</p>'
        f'<a class="action" href="{prefix}index.html#bulten">Bülteni keşfet <span aria-hidden="true">→</span></a></div>',
        text,
    )


def card(item):
    title = escape(item["title"])
    category = CATEGORIES[item["category"]]
    image = cover(item)
    href = f"stratejiler/{item['slug']}.html"
    illustration = f'<img src="{image}" alt="" loading="lazy" decoding="async">' if image else '<span class="generated-cover" aria-hidden="true"></span>'
    search = escape(" ".join((item["title"], category, item["summary"], item["person"])))
    credit = f'<p class="credit">{escape(item["person"])}</p>' if item["person"] else ""
    return (
        f'<article class="card" data-category="{item["category"]}" data-search="{search}" data-intents="{escape(item["intents"])}">'
        f'<div class="generated-card-cover">{illustration}</div><div class="card-body">'
        f'<p class="label">{category} · {item["minutes"]} dk</p><h3><a href="{href}">{title}</a></h3>'
        f'<p>{escape(item["summary"])}</p>{credit}<a class="action" href="{href}" aria-label="{title} stratejisini keşfet">'
        'Stratejiyi keşfet<span aria-hidden="true">↗</span></a></div></article>'
    )


def shell(title, description, body, *, worksheet=False):
    sample = read("stratejiler/iki-yonlu-kapi-kararlari.html")
    header = component(sample, "header")
    bottom = footer(component(sample, "footer"), "../")
    robots = '<meta name="robots" content="noindex">' if worksheet else ""
    page_class = "worksheet-page" if worksheet else ""
    return f"""<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)} · Moda Gir</title><meta name="description" content="{escape(description)}">
<meta property="og:title" content="{escape(title)} · Moda Gir"><meta property="og:description" content="{escape(description)}">
<meta property="og:type" content="{'website' if worksheet else 'article'}">{robots}
<link rel="icon" href="../assets/images/moda-gir-icon.png" type="image/png">
<link rel="stylesheet" href="../assets/css/site.css"><link rel="stylesheet" href="../assets/css/visual.css">
<script defer src="../assets/js/site.js"></script></head>
<body class="{page_class}"><a class="skip" href="#icerik">İçeriğe geç</a>{header}
<main id="icerik">{body}</main>{'' if worksheet else bottom}</body></html>"""


def article(item, related=()):
    title = escape(item["title"])
    sections = ['<div class="strategy-flow" role="group" aria-label="Strateji adımları">']
    for key, default_title in STEP_TITLES.items():
        extra = ""
        if key == "discover" and item["person"]:
            extra = f'<p class="label">Kaynak kişi · {escape(item["person"])}</p>'
        heading = escape(item.get(f"{key}_title") or default_title)
        sections.append(f'<section class="strategy-step"><h2>{heading}</h2>{extra}{paragraphs(item[key])}')
        if key == "try" and item["worksheet"]:
            sections.append(f'<a class="action" href="../calisma-kartlari/{item["slug"]}.html">Yazdırılabilir çalışma kartı <span aria-hidden="true">→</span></a>')
        sections.append("</section>")
    sections.append("</div>")
    if item["source"] or item["source_url"]:
        source = paragraphs(item["source"])
        link = f'<p><a href="{escape(item["source_url"])}">Kaynağı aç ↗</a></p>' if item["source_url"] else ""
        sections.append(f"<section><h2>Kaynaklar</h2>{source}{link}</section>")
    if related:
        links = "".join(f'<li><a href="{other["slug"]}.html">{escape(other["title"])}</a></li>' for other in related)
        sections.append(f'<section class="related"><h2>Benzer stratejiler</h2><ul>{links}</ul></section>')
    html = shell(item["title"], item["summary"], f"""
<section class="section paper"><div class="wrap"><a class="action back" data-tape-intro href="../stratejiler.html">← Kütüphaneye dön</a>
<div class="article-lead article-lead--text"><div class="page-intro">
<p class="eyebrow">{CATEGORIES[item["category"]]} · {item["minutes"]} dk</p>
<h1>{title}</h1><p>{escape(item["summary"])}</p></div></div>
<div class="article-content">{''.join(sections)}</div></div></section>""")
    schema = json.dumps({
        "@context": "https://schema.org", "@type": "Article", "headline": item["title"],
        "description": item["summary"], "inLanguage": "tr", "articleSection": CATEGORIES[item["category"]],
        "author": {"@type": "Organization", "name": "Moda Gir"},
    }, ensure_ascii=False).replace("<", "\\u003c")
    return html.replace("</head>", f'<script type="application/ld+json">{schema}</script></head>', 1)



def worksheet(item):
    questions = "".join(
        f'<li><strong>{escape(question)}</strong><div class="writing-lines" aria-hidden="true"><i></i><i></i><i></i></div></li>'
        for question in item["worksheet"].splitlines() if question.strip()
    )
    return shell(item["title"] + " · Çalışma kartı", "Yazdırılabilir çalışma kartı", f"""
<div class="wrap"><article class="worksheet"><p class="eyebrow">Moda Gir · Çalışma kartı</p>
<h1>{escape(item["title"])}</h1><p>Tarih ______________________</p><ol>{questions}</ol>
<div class="no-print"><button class="button action" type="button" data-print hidden>Yazdır</button>
<a class="under action" href="../stratejiler/{item["slug"]}.html">Stratejiye dön</a></div></article></div>""", worksheet=True)


def replace_example_cards(html, articles):
    return re.sub(r'<div class="cards">[\s\S]*?</article></div>', lambda _: f'<div class="cards">{articles}</div>', html, count=1)


def public_page(path, items):
    html = footer(read(path))
    if path == "stratejiler.html":
        html = replace_example_cards(html, "".join(map(card, items)))
        prompts = []
        for item in items:
            phrase = next((text.strip() for text in item["intents"].split(",") if text.strip()), "")
            if phrase and phrase not in prompts:
                prompts.append(phrase)
        buttons = "".join(f'<button type="button" data-prompt="{escape(p)}">{escape(p)}</button>' for p in prompts[:3])
        replacement = f'<div class="library-prompts" role="group" aria-label="Arama önerileri">{buttons}</div>' if buttons else ""
        html = re.sub(r'<div class="library-prompts"[\s\S]*?</div>', lambda _: replacement, html, count=1)
        html = re.sub(r'placeholder="Örn\.[^"]+"', 'placeholder="Örn. bir konu veya strateji adı"', html, count=1)
    if path == "index.html":
        first = items[0]
        title = escape(first["title"])
        html = replace_example_cards(html, "".join(map(card, items[:3])))
        hero = f'<a class="hero-figure strategy-preview" href="stratejiler/{first["slug"]}.html"><div class="strategy-sheet"><p class="eyebrow">{CATEGORIES[first["category"]]} · {first["minutes"]} dk</p><h2>{title}</h2><p>{escape(first["summary"])}</p><span class="action">Stratejiyi keşfet <span aria-hidden="true">↗</span></span></div></a>'
        html = re.sub(r'<a class="hero-figure strategy-preview"[\s\S]*?</a>', lambda _: hero, html, count=1)
        html = re.sub(r'<div class="how-intro">[\s\S]*?</ol>', lambda _: how_it_works(first), html, count=1)
        html = re.sub(r'<div class="manifesto-experiment">[\s\S]*?</div></div></section>', '</div></section>', html, count=1)
        html = re.sub(r'<article class="newsletter-issue"[\s\S]*?</article>', '', html, count=1)
    if path == "hakkimizda.html":
        html = html.replace('href="calisma-karti.html">Çalışma kartını aç', 'href="index.html#nasil-calisir">Nasıl çalışır?')
    return re.sub(r'  <!-- yayın-seo -->[\s\S]*?  <!-- /yayın-seo -->\s*', '', html)


def how_it_works(item):
    intro = f'<div class="how-intro"><p class="eyebrow">Nasıl çalışır?</p><h2>Bir fikri <em>harekete geçir.</em></h2><p>{escape(item["title"])} üzerinden dört adımı gör.</p></div>'
    rows = []
    for number, (key, label) in enumerate(STEPS.items(), 1):
        opened = " open" if number == 1 else ""
        excerpt = item[key].splitlines()[0]
        if len(excerpt) > 250:
            excerpt = excerpt[:247].rsplit(" ", 1)[0] + "…"
        rows.append(f'<li class="step"><details name="uygulama"{opened}><summary><span class="num" aria-hidden="true">{number:02}</span>{label}</summary><div class="step-copy"><p>{escape(excerpt)}</p><a href="stratejiler/{item["slug"]}.html">Stratejiyi aç →</a></div></details></li>')
    return intro + '<ol class="steps">' + "".join(rows) + "</ol>"


def build(site_url=""):
    items = [item for item in drafts() if item["ready"]]
    manifest = ROOT / "web-content-manifest.json"
    imported = json.loads(manifest.read_text(encoding="utf-8")) if manifest.exists() else []
    if not items and not imported:
        raise ValueError("Yayın paketi için en az bir stratejiyi yayına hazır olarak kaydet.")
    site_url = site_url.strip()
    if site_url:
        if not https_url(site_url) or urlsplit(site_url).query or urlsplit(site_url).fragment:
            raise ValueError("Yayın adresini https:// ile başlayan bir site adresi olarak gir.")
        site_url = site_url.rstrip("/") + "/"
    pages = {path: read(path) for path in imported}
    if items:
        pages.update({path: public_page(path, items) for path in PUBLIC_PAGES})
    images = {}
    for item in items:
        path = f"stratejiler/{item['slug']}.html"
        related = [other for other in items if other["id"] != item["id"] and other["category"] == item["category"]][:3]
        pages[path] = article(item, related)
        if cover(item):
            images[cover(item)] = image_content(item["image"])[1]
        if item["worksheet"]:
            pages[f"calisma-kartlari/{item['slug']}.html"] = worksheet(item)
    robots = "User-agent: *\nAllow: /\n"
    output = BytesIO()
    settings = read("assets/js/bulten.js")
    username = re.search(r'\bbuttondownUsername\s*:\s*"([a-z0-9][a-z0-9_-]*)"', settings, re.I)
    newsletter = {"buttondownUsername": username.group(1) if username else ""}
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        archive.writestr("assets/js/bulten.js", "window.modaGirBulten = " + json.dumps(newsletter) + ";\n")
        for asset in PUBLIC_ASSETS:
            archive.write(ROOT / asset, asset)
        for name, data in images.items():
            archive.writestr(name, data)
        sitemap = []
        for path, contents in pages.items():
            if site_url and not path.startswith("calisma-kartlari/"):
                address = escape(site_url + ("" if path == "index.html" else path))
                item = next((row for row in items if path == f"stratejiler/{row['slug']}.html"), None)
                image = cover(item) if item else ""
                image = escape(site_url + (image or "assets/images/moda-gir-paylasim.png"))
                tags = f'<link rel="canonical" href="{address}"><meta property="og:url" content="{address}"><meta property="og:image" content="{image}">'
                contents = contents.replace("</head>", tags + "</head>", 1)
                sitemap.append(f"<url><loc>{address}</loc></url>")
            archive.writestr(path, contents)
        if site_url:
            robots += f"Sitemap: {site_url}sitemap.xml\n"
            archive.writestr("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + "".join(sitemap) + "</urlset>")
        archive.writestr("robots.txt", robots)
    return output.getvalue()


class Editor(BaseHTTPRequestHandler):
    def send(self, data, kind, status=200, filename=""):
        if isinstance(data, str):
            data = data.encode()
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("X-Frame-Options", "DENY")
        if filename:
            self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
        self.end_headers()
        self.wfile.write(data)

    def json(self, data, status=200):
        self.send(json.dumps(data, ensure_ascii=False), "application/json; charset=utf-8", status)

    def allowed_host(self):
        return self.headers.get("Host") == f"{HOST}:{PORT}"

    def static_file(self, path):
        target = ROOT / path
        types = {".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
                 ".js": "text/javascript; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".wav": "audio/wav"}
        self.send(target.read_bytes(), types[target.suffix])

    def do_GET(self):
        if not self.allowed_host():
            self.send_error(403)
            return
        path = urlsplit(self.path).path
        if path in ("/", "/yonetim"):
            self.send(read("yonetim.html"), "text/html; charset=utf-8")
        elif path == "/api/stratejiler":
            self.json(drafts())
        elif path.lstrip("/") in (*PUBLIC_PAGES, *PUBLIC_ASSETS):
            self.static_file(path.lstrip("/"))
        else:
            for item in drafts():
                slug = item["slug"]
                if path == f"/stratejiler/{slug}.html":
                    self.send(article(item), "text/html; charset=utf-8")
                    return
                if path == f"/calisma-kartlari/{slug}.html" and item["worksheet"]:
                    self.send(worksheet(item), "text/html; charset=utf-8")
                    return
                image = cover(item)
                if image and path == "/" + image:
                    extension, blob = image_content(item["image"])
                    self.send(blob, "image/" + ("jpeg" if extension == "jpg" else extension))
                    return
            if path.lstrip("/") in EXAMPLES:
                self.static_file(path.lstrip("/"))
            else:
                self.send_error(404)

    def do_POST(self):
        origin = f"http://{HOST}:{PORT}"
        if not self.allowed_host() or self.headers.get("Origin") != origin:
            self.send_error(403)
            return
        if self.headers.get_content_type() != "application/json":
            self.send_error(415)
            return
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= MAX_REQUEST:
                raise ValueError("İstek boyutu geçersiz.")
            payload = json.loads(self.rfile.read(size))
            if self.path == "/api/stratejiler":
                self.json(save(payload))
            elif self.path == "/api/yayin-paketi" and isinstance(payload, dict):
                self.send(build(payload.get("site_url", "")), "application/zip", filename="moda-gir-yayin.zip")
            else:
                self.send_error(404)
        except (ValueError, TypeError, AttributeError) as error:
            self.json({"error": str(error)}, 400)
        except OSError:
            self.json({"error": "Dosya işlemi tamamlanamadı. Yerel klasöre yazma erişimini kontrol et."}, 500)


if __name__ == "__main__":
    print(f"Moda Gir yönetimi · http://{HOST}:{PORT}", flush=True)
    # Process one save at a time so two simultaneous edits cannot overwrite each other.
    try:
        with HTTPServer((HOST, PORT), Editor) as server:
            if "--ac" in sys.argv:
                import webbrowser
                webbrowser.open(f"http://{HOST}:{PORT}/")
            server.serve_forever()
    except KeyboardInterrupt:
        sys.exit(0)
