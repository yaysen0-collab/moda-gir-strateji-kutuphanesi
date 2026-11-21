"""Statik web sitesinin HTML şablonları (web-icerik-aktar.py kullanır).

Ortak üst menü ve alt bilgi burada durur; strateji, özgün içerik ve çalışma kartı sayfaları
`shell()` ile bu kabuğa yerleştirilir. Kök sayfalar (index.html, stratejiler.html, …) diskteki
hâlleri okunup `public_page()` ile güncellenir.
"""
from html import escape
import json
from pathlib import Path
import re
from urllib.parse import quote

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

WEEKLY = ('<div class="weekly"><p class="label">Moda Gir bülteni</p>'
          '<a class="action" href="{prefix}index.html#bulten">Bülteni keşfet <span aria-hidden="true">→</span></a></div>')

# Üst menü ve alt bilgi, iki dilde. "tr_only": İngilizce sayfadan Türkçe içeriğe giden bağlantı (hreflang="tr").
NAV = {
    'tr': [('index.html#nasil-calisir', 'Nasıl Çalışır'), ('stratejiler.html', 'Strateji Kütüphanesi'),
           ('icerikler.html', 'Özgün İçerikler'), ('gizlilik.html', 'Gizlilik')],
    'en': [('en.html#how-it-works', 'How It Works'), ('stratejiler.html', 'Strategy Library', 'tr_only'),
           ('en.html#stories', 'Original Stories'), ('en/privacy.html', 'Privacy')],
}
COPY = {
    'tr': {'home': 'index.html', 'home_label': 'Moda Gir ana sayfa', 'menu': 'Menü',
           'nav_label': 'Ana menü', 'cta': 'Erken Erişim', 'skip': 'İçeriğe geç', 'lang_group': 'Dil',
           'tagline': 'Bildirim gürültüsünü kapat, kendi moduna gir.',
           'explore': 'Keşfet', 'all': 'Strateji Kütüphanesi', 'cats': 'Kategoriler', 'stories': 'Özgün İçerikler',
           'how': 'Nasıl Çalışır', 'newsletter': 'Bülten', 'about': 'Hakkımızda', 'contact': 'İletişim',
           'copyright': '© 2026 Moda Gir', 'top': 'Yukarı ↑', 'strip': 'Sisli yeşil tepelerden oluşan dingin bir doğa şeridi'},
    'en': {'home': 'en.html', 'home_label': 'Moda Gir home', 'menu': 'Menu',
           'nav_label': 'Main menu', 'cta': 'Early Access', 'skip': 'Skip to content', 'lang_group': 'Language',
           'tagline': 'Silence the noise. Get into your mode.',
           'explore': 'Explore', 'all': 'Strategy Library', 'cats': 'Categories', 'stories': 'Original Stories',
           'how': 'How It Works', 'newsletter': 'Newsletter', 'about': 'About', 'contact': 'Contact',
           'copyright': '© 2026 Moda Gir', 'top': 'Back to top ↑', 'strip': 'A calm strip of misty green hills'},
}

# ---------------------------------------------------------------- uygulama bağlantısı (app/src/app-info.js)
def app_config():
    text = (ROOT / 'app/src/app-info.js').read_text(encoding='utf-8')
    value = lambda name: (re.search(rf'export const {name} = "([^"]*)"', text) or [None, ''])[1]
    return value('APP_STORE_URL'), value('APP_WAITLIST_URL'), value('SUPPORT_EMAIL')

def app_link():
    """Store page → waiting list → "notify me" e-mail, exactly like the app's appLink()."""
    store, waitlist, email = app_config()
    if store:
        return {'href': store, 'label': "App Store'da Aç", 'meta': 'iOS · ücretsiz indir', 'external': True}
    if waitlist:
        return {'href': waitlist, 'label': 'Uygulamada Dene', 'meta': 'iOS uygulaması · indirme bağlantısı', 'external': True}
    subject = quote('[Moda Gir] iOS uygulaması çıkınca haber ver')
    return {'href': f'mailto:{email}?subject={subject}', 'label': 'Uygulamada Dene', 'meta': 'iOS uygulaması yakında · çıkınca haber al', 'external': False}

def link_attrs(link):
    return ' target="_blank" rel="noopener"' if link['external'] else ''

def brand(lang, prefix):
    c = COPY[lang]
    return (f'<a class="brand" href="{prefix}{c["home"]}" aria-label="{c["home_label"]}"><span class="brand-mark mode-mark" aria-hidden="true">'
            f'<span></span><span></span><span></span></span><strong>Moda Gir</strong></a>')

def _link(item, prefix, current):
    href, label, *flag = item
    extra = ' hreflang="tr"' if flag else ''
    here = ' aria-current="page"' if href == current else ''
    return f'<a href="{prefix}{href}"{extra}{here}>{label}</a>'

def header_html(lang, prefix='', current='', alternate=''):
    """alternate: the same page in the other language (path from the site root)."""
    c = COPY[lang]
    nav = ''.join(_link(item, prefix, current) for item in NAV[lang])
    if lang == 'tr':
        switch = ('<span aria-current="true" aria-label="Türkçe">TR</span>'
                  f'<a href="{prefix}{alternate or "en.html"}" lang="en" hreflang="en" aria-label="English">EN</a>')
    else:
        switch = (f'<a href="{prefix}{alternate or "index.html"}" lang="tr" hreflang="tr" aria-label="Türkçe">TR</a>'
                  '<span aria-current="true" aria-label="English">EN</span>')
    link = app_link()
    return (f'<header id="ust"><div class="wrap header-row">{brand(lang, prefix)}<details class="menu"><summary>{c["menu"]}</summary></details>'
            f'<nav aria-label="{c["nav_label"]}">{nav}</nav>'
            f'<div class="language-switch" role="group" aria-label="{c["lang_group"]}">\n      {switch}\n    </div>'
            f'<a class="header-cta" href="{escape(link["href"])}"{link_attrs(link)}>{c["cta"]}</a></div></header>')

def footer_html(lang, prefix=''):
    """Sade alt bilgi: bağlantılar, yasal satır, tam genişlikte "moda gir" imzası ve doğa şeridi.
    decorate() (web-icerik-aktar.py) .footer-brand <p>'sine sosyal ikonları, .footer-bottom <span>'ine
    gizlilik/koşullar/çerez bağlantılarını ekler."""
    c = COPY[lang]
    if lang == 'tr':
        explore = (f'<a href="{prefix}stratejiler.html">{c["all"]}</a><a href="{prefix}kategoriler.html">{c["cats"]}</a>'
                   f'<a href="{prefix}icerikler.html">{c["stories"]}</a><a href="{prefix}index.html#nasil-calisir">{c["how"]}</a>')
        about = (f'<a href="{prefix}hakkimizda.html">{c["about"]}</a><a href="{prefix}iletisim.html">{c["contact"]}</a>'
                 f'<a href="{prefix}index.html#bulten">{c["newsletter"]}</a>')
    else:
        explore = (f'<a href="{prefix}stratejiler.html" hreflang="tr">{c["all"]}</a><a href="{prefix}kategoriler.html" hreflang="tr">{c["cats"]}</a>'
                   f'<a href="{prefix}en.html#stories">{c["stories"]}</a><a href="{prefix}en.html#how-it-works">{c["how"]}</a>')
        about = (f'<a href="{prefix}hakkimizda.html" hreflang="tr">{c["about"]}</a><a href="{prefix}en/contact.html">{c["contact"]}</a>'
                 f'<a href="{prefix}en.html#newsletter">{c["newsletter"]}</a>')
    return (f'<footer class="footer"><div class="wrap"><div class="footer-grid"><div class="footer-brand">{brand(lang, prefix)}'
            f'<p>{c["tagline"]}</p></div>'
            f'<div class="footer-links"><p class="label">{c["explore"]}</p>{explore}</div>'
            f'<div class="footer-links"><p class="label">Moda Gir</p>{about}</div>'
            f'</div><div class="footer-bottom"><span>{c["copyright"]}</span>'
            f'<a href="#ust">{c["top"]}</a></div>'
            f'<p class="footer-signature" aria-hidden="true">moda gir</p></div>'
            f'<img class="footer-strip" src="{prefix}assets/images/doga/serit.svg" width="1600" height="240" alt="{c["strip"]}" loading="lazy" decoding="async"></footer>')

# Alt klasördeki Türkçe sayfalar için (bağlantılar ../ ile başlar). Menüyü decorate() yeniden yazar.
HEADER = header_html('tr', '../')
FOOTER = footer_html('tr', '../')

def page(lang, title, description, body, *, prefix='', current='', alternate='', body_class=''):
    """Kök ya da alt klasördeki iki dilli sayfa kabuğu (iletişim, İngilizce ana sayfa)."""
    c = COPY[lang]
    locale = 'tr_TR' if lang == 'tr' else 'en_US'
    return f"""<!doctype html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title><meta name="description" content="{escape(description)}">
<meta property="og:title" content="{escape(title)}"><meta property="og:description" content="{escape(description)}">
<meta property="og:type" content="website"><meta property="og:locale" content="{locale}"><meta property="og:site_name" content="Moda Gir">
<link rel="icon" href="{prefix}assets/images/moda-gir-icon.png" type="image/png">
<link rel="stylesheet" href="{prefix}assets/css/site.css"><link rel="stylesheet" href="{prefix}assets/css/visual.css"><link rel="stylesheet" href="{prefix}assets/css/web-content.css"><link rel="stylesheet" href="{prefix}assets/css/dingin.css">
<script defer src="{prefix}assets/js/ayarlar.js"></script><script defer src="{prefix}assets/js/site.js"></script></head>
<body class="{body_class}"><a class="skip" href="#icerik">{c["skip"]}</a>{header_html(lang, prefix, current, alternate)}
<main id="icerik">{body}</main>{footer_html(lang, prefix)}</body></html>"""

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
    return html  # JSON-LD yapısal veri yayin-seo.mjs tarafından eklenir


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
