"""Statik web sitesinin HTML şablonları (web-icerik-aktar.py kullanır).

Ortak üst menü ve alt bilgi burada durur; strateji, özgün içerik ve çalışma kartı sayfaları
`shell()` ile bu kabuğa yerleştirilir. Kök sayfalar (index.html, stratejiler.html, …) diskteki
hâlleri okunup `public_page()` ile güncellenir.
"""
from html import escape
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent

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

BRAND = ('<a class="brand" href="../index.html" aria-label="Moda Gir ana sayfa"><span class="brand-mark mode-mark" aria-hidden="true">'
         '<span></span><span></span><span></span></span><span><strong>MODA GİR</strong><small>STRATEJİ KÜTÜPHANESİ</small></span></a>')

# Alt klasördeki sayfalar için (bağlantılar ../ ile başlar). Menü bağlantılarını
# web-icerik-aktar.py içindeki decorate() her sayfada yeniden yazar.
HEADER = (
    f'<header id="ust"><div class="wrap header-row">{BRAND}<details class="menu"><summary>Menü</summary></details>'
    '<nav aria-label="Ana menü"><a href="../index.html">Ana Sayfa</a><a href="../stratejiler.html">Stratejileri Keşfet</a>'
    '<a href="../kategoriler.html">Kategoriler</a><a href="../hakkimizda.html">Hakkımızda</a><a href="../index.html#bulten">Bülten</a></nav>'
    '<a class="action header-cta" href="../stratejiler.html">Kütüphaneye Git<span aria-hidden="true">→</span></a>'
    '<div class="language-switch" role="group" aria-label="Dil">\n'
    '      <span aria-current="true" aria-label="Türkçe">TR</span>\n'
    '      <a href="../en.html" lang="en" hreflang="en" aria-label="English preview">EN</a>\n'
    '    </div></div></header>'
)

WEEKLY = ('<div class="weekly"><p class="label">Moda Gir bülteni</p>'
          '<a class="action" href="{prefix}index.html#bulten">Bülteni keşfet <span aria-hidden="true">→</span></a></div>')

FOOTER = (
    f'<footer class="footer"><div class="wrap"><div class="footer-grid"><div class="footer-brand">{BRAND}'
    '<p>Güçlü fikirleri keşfet, özünü anla<br>ve kendi hayatında dene.</p></div>'
    '<div class="footer-links"><p class="label">Keşfet</p><a href="../stratejiler.html">Tüm Stratejiler</a>'
    '<a href="../kategoriler.html">Kategoriler</a><a href="../index.html#nasil-calisir">Nasıl Çalışır?</a></div>'
    '<div class="footer-links"><p class="label">Moda Gir</p><a href="../hakkimizda.html">Hakkımızda</a>'
    '<a href="../index.html#manifesto">Manifesto</a></div>'
    + WEEKLY.format(prefix="../") +
    '</div><div class="footer-bottom"><span>© Moda Gir. Tüm hakları saklıdır.</span><span>İstanbul · Türkiye</span>'
    '<a href="#ust">Yukarı dön ↑</a></div></div></footer>'
)


def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def paragraphs(value):
    return "".join(f"<p>{escape(line)}</p>" for line in value.splitlines() if line.strip())


def footer(text, prefix=""):
    """Kök sayfaların alt bilgisindeki "Haftanın fikri" kutusunu bülten bağlantısıyla değiştirir."""
    return re.sub(r'<div class="weekly">[\s\S]*?</div>', lambda _: WEEKLY.format(prefix=prefix), text)


def card(item):
    title = escape(item["title"])
    category = CATEGORIES[item["category"]]
    href = f"stratejiler/{item['slug']}.html"
    search = escape(" ".join((item["title"], category, item["summary"], item["person"])))
    credit = f'<p class="credit">{escape(item["person"])}</p>' if item["person"] else ""
    return (
        f'<article class="card" data-category="{item["category"]}" data-search="{search}" data-intents="{escape(item["intents"])}">'
        '<div class="generated-card-cover"><span class="generated-cover" aria-hidden="true"></span></div><div class="card-body">'
        f'<p class="label">{category} · {item["minutes"]} dk</p><h3><a href="{href}">{title}</a></h3>'
        f'<p>{escape(item["summary"])}</p>{credit}<a class="action" href="{href}" aria-label="{title} stratejisini keşfet">'
        'Stratejiyi keşfet<span aria-hidden="true">↗</span></a></div></article>'
    )


def shell(title, description, body, *, worksheet=False):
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
<body class="{page_class}"><a class="skip" href="#icerik">İçeriğe geç</a>{HEADER}
<main id="icerik">{body}</main>{'' if worksheet else FOOTER}</body></html>"""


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
            sections.append(f'<a class="action" href="../calisma-kartlari/{item["slug"]}.html">Çalışma kartı sorularına göz at <span aria-hidden="true">→</span></a>')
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


def replace_example_cards(html, articles):
    return re.sub(r'<div class="cards">[\s\S]*?</article></div>', lambda _: f'<div class="cards">{articles}</div>', html, count=1)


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
