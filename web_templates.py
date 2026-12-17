"""HTML templates of the static website (used by build-web-pages.py).

The shared top menu and footer live here; strategy, original and worksheet pages are placed
in this shell with `shell()`. Root pages (index.html, stratejiler.html, …) are read from disk
and updated with `public_page()`.
"""
from datetime import datetime
from html import escape
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent

# The rhythm exercise stays on the website until this moment (web-rhythm/README.md); the same date is in web-rhythm/main.js.
RHYTHM_END = datetime.fromisoformat("2027-01-01T00:00:00+03:00")



# A title and description that search results do not cut off (only <title> and the meta description; the page's
# h1 and the share card (og:) keep the full text). Google cuts after roughly 60-65 characters.
TITLE_MAX, DESCRIPTION_MAX = 65, 160


def search_title(title, brand):
    """When `Title · Brand` does not fit, try in turn: without the brand, without brackets, the part before the colon."""
    no_paren = re.sub(r"\s*\([^)]*\)\s*$", "", title)
    before_colon = title.split(": ")[0] if ": " in title else title
    if not brand:
        return title
    for option in (f"{title} · {brand}", title, f"{no_paren} · {brand}", no_paren,
                   f"{before_colon} · {brand}", before_colon):
        if len(option) <= TITLE_MAX:
            return option
    return title


def search_description(text):
    """Shortens a long description at the end of a sentence, otherwise at a word boundary."""
    text = " ".join(text.split())
    if len(text) <= DESCRIPTION_MAX:
        return text
    cut = text[:DESCRIPTION_MAX]
    end = cut.rfind(". ")
    if end >= 90:
        return cut[:end + 1]
    return cut[:cut.rfind(" ")].rstrip(",;:–—-") + "…"


def _split_brand(title):
    for brand in ("Moda Gir", "Taped In"):
        if title.endswith(" · " + brand):
            return title[:-len(brand) - 3], brand
    return title, ""


def rhythm_open():
    return datetime.now(RHYTHM_END.tzinfo) < RHYTHM_END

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

# Top menu and footer in both languages. "tr_only": a link from an English page to Turkish content (hreflang="tr").
NAV = {
    'tr': [('index.html', 'Ana Sayfa'), ('stratejiler.html', 'Stratejileri Keşfet'), ('icerikler.html', 'Özgün İçerikler'),
           ('kategoriler.html', 'Kategoriler'), ('hakkimizda.html', 'Hakkımızda'), ('iletisim.html', 'İletişim'),
           ('index.html#bulten', 'Bülten')],
    'en': [('en.html', 'Home'), ('en/strategies.html', 'Strategies'), ('en.html#stories', 'Stories'),
           ('en/about.html', 'About'), ('en/contact.html', 'Contact'), ('en.html#newsletter', 'Newsletter')],
}
COPY = {
    'tr': {'home': 'index.html', 'home_label': 'Moda Gir ana sayfa', 'library': 'STRATEJİ KÜTÜPHANESİ', 'menu': 'Menü',
           'nav_label': 'Ana menü', 'cta': 'Kütüphaneye Git', 'skip': 'İçeriğe geç', 'lang_group': 'Dil',
           'tagline': 'Güçlü fikirleri keşfet, özünü anla<br>ve kendi hayatında dene.',
           'explore': 'Keşfet', 'all': 'Tüm Stratejiler', 'cats': 'Kategoriler', 'how': 'Nasıl Çalışır?',
           'about': 'Hakkımızda', 'contact': 'İletişim', 'copyright': '© 2026 Moda Gir. Tüm hakları saklıdır.', 'top': 'Yukarı dön ↑'},
    'en': {'home': 'en.html', 'home_label': 'Moda Gir home', 'library': 'STRATEGY LIBRARY', 'menu': 'Menu',
           'nav_label': 'Main menu', 'cta': 'Go to the library', 'skip': 'Skip to content', 'lang_group': 'Language',
           'tagline': 'Discover powerful ideas, grasp their essence<br>and try them in your own life.',
           'explore': 'Explore', 'all': 'All strategies', 'cats': 'Stories', 'how': 'How it works',
           'about': 'About', 'contact': 'Contact', 'copyright': '© 2026 Moda Gir. All rights reserved.', 'top': 'Back to top ↑'},
}

def brand(lang, prefix):
    c = COPY[lang]
    return (f'<a class="brand" href="{prefix}{c["home"]}" aria-label="{c["home_label"]}"><span class="brand-mark mode-mark" aria-hidden="true">'
            f'<span></span><span></span><span></span></span><span><strong>MODA GİR</strong><small>{c["library"]}</small></span></a>')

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
        library = f'{prefix}stratejiler.html'
    else:
        switch = (f'<a href="{prefix}{alternate or "index.html"}" lang="tr" hreflang="tr" aria-label="Türkçe">TR</a>'
                  '<span aria-current="true" aria-label="English">EN</span>')
        library = f'{prefix}en/strategies.html'
    return (f'<header id="ust"><div class="wrap header-row">{brand(lang, prefix)}<details class="menu"><summary>{c["menu"]}</summary></details>'
            f'<nav aria-label="{c["nav_label"]}">{nav}</nav>'
            f'<a class="action header-cta" href="{library}">{c["cta"]}<span aria-hidden="true">→</span></a>'
            f'<div class="language-switch" role="group" aria-label="{c["lang_group"]}">\n      {switch}\n    </div></div></header>')

def footer_html(lang, prefix=''):
    c = COPY[lang]
    if lang == 'tr':
        explore = (f'<a href="{prefix}stratejiler.html">{c["all"]}</a><a href="{prefix}kategoriler.html">{c["cats"]}</a>'
                   f'<a href="{prefix}index.html#nasil-calisir">{c["how"]}</a>')
        about = (f'<a href="{prefix}hakkimizda.html">{c["about"]}</a><a href="{prefix}iletisim.html">{c["contact"]}</a>'
                 f'<a href="{prefix}index.html#manifesto">Manifesto</a>')
        weekly = WEEKLY.format(prefix=prefix)
    else:
        explore = (f'<a href="{prefix}en/strategies.html">{c["all"]}</a><a href="{prefix}en.html#stories">{c["cats"]}</a>'
                   f'<a href="{prefix}en.html#how-it-works">{c["how"]}</a>')
        about = (f'<a href="{prefix}en/about.html">{c["about"]}</a><a href="{prefix}en/contact.html">{c["contact"]}</a>'
                 f'<a href="{prefix}en.html#manifesto">Manifesto</a>')
        weekly = ('<div class="weekly"><p class="label">Moda Gir newsletter</p>'
                  f'<a class="action" href="{prefix}en.html#newsletter">Get the newsletter <span aria-hidden="true">→</span></a></div>')
    return (f'<footer class="footer"><div class="wrap"><div class="footer-grid"><div class="footer-brand">{brand(lang, prefix)}'
            f'<p>{c["tagline"]}</p></div>'
            f'<div class="footer-links"><p class="label">{c["explore"]}</p>{explore}</div>'
            f'<div class="footer-links"><p class="label">Moda Gir</p>{about}</div>{weekly}'
            f'</div><div class="footer-bottom"><span>{c["copyright"]}</span>'
            f'<a href="#ust">{c["top"]}</a></div></div></footer>')

# For Turkish pages in a subfolder (links start with ../). decorate() rewrites the menu.
HEADER = header_html('tr', '../')
FOOTER = footer_html('tr', '../')

def page(lang, title, description, body, *, prefix='', current='', alternate='', body_class='hero'):
    """The bilingual page shell for the root or a subfolder (contact, English home page)."""
    c = COPY[lang]
    locale = 'tr_TR' if lang == 'tr' else 'en_US'
    return f"""<!doctype html>
<html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(search_title(*_split_brand(title)))}</title><meta name="description" content="{escape(search_description(description))}">
<meta property="og:title" content="{escape(title)}"><meta property="og:description" content="{escape(description)}">
<meta property="og:type" content="website"><meta property="og:locale" content="{locale}"><meta property="og:site_name" content="Moda Gir">
<link rel="icon" href="{prefix}assets/images/moda-gir-icon.png" type="image/png">
<link rel="stylesheet" href="{prefix}assets/css/site.css"><link rel="stylesheet" href="{prefix}assets/css/visual.css"><link rel="stylesheet" href="{prefix}assets/css/web-content.css">
<script defer src="{prefix}assets/js/settings.js"></script><script defer src="{prefix}assets/js/site.js"></script></head>
<body class="{body_class}"><a class="skip" href="#icerik">{c["skip"]}</a>{header_html(lang, prefix, current, alternate)}
<main id="icerik">{body}</main>{footer_html(lang, prefix)}</body></html>"""

def read(path):
    return (ROOT / path).read_text(encoding="utf-8")


def paragraphs(value):
    return "".join(f"<p>{escape(line)}</p>" for line in value.splitlines() if line.strip())


def footer(text, prefix=""):
    """Replaces the "Idea of the week" box in the root pages' footer with the newsletter link."""
    return re.sub(r'<div class="weekly">[\s\S]*?</div>', lambda _: WEEKLY.format(prefix=prefix), text)


# The source link's label (same rule as sourceLinkLabel in app/src/content.js): paper / DOI /
# Google Scholar → "Araştırmayı İncele ↗"; biography, essay, interview → "Kaynağı İncele ↗".
RESEARCH_HOSTS = re.compile(r"(^|\.)(doi\.org|scholar\.google\.com|pubmed\.ncbi\.nlm\.nih\.gov|ncbi\.nlm\.nih\.gov|jstor\.org|nature\.com|science\.org|pnas\.org|sciencedirect\.com|springer\.com|wiley\.com|sagepub\.com|apa\.org)$")


def source_label(url):
    return "Araştırmayı İncele ↗" if RESEARCH_HOSTS.search(urlsplit(url).hostname or "") else "Kaynağı İncele ↗"


def source_link(url, css="source-link"):
    return f'<a class="{css}" href="{escape(url)}" target="_blank" rel="noopener">{source_label(url)}</a>'


def card(item):
    title = escape(item["title"])
    category = CATEGORIES[item["category"]]
    href = f"stratejiler/{item['slug']}.html"
    search = escape(" ".join((item["title"], category, item["summary"], item["person"])))
    credit = f'<p class="credit">{escape(item["person"])}</p>' if item["person"] else ""
    if item["source_url"]:
        credit += f'<p class="card-source">{source_link(item["source_url"])}</p>'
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
<title>{escape(search_title(title, "Moda Gir"))}</title><meta name="description" content="{escape(search_description(description))}">
<meta property="og:title" content="{escape(title)} · Moda Gir"><meta property="og:description" content="{escape(description)}">
<meta property="og:type" content="{'website' if worksheet else 'article'}">{robots}
<link rel="icon" href="../assets/images/moda-gir-icon.png" type="image/png">
<link rel="stylesheet" href="../assets/css/site.css"><link rel="stylesheet" href="../assets/css/visual.css">
<script defer src="../assets/js/site.js"></script></head>
<body class="{page_class}"><a class="skip" href="#icerik">İçeriğe geç</a>{HEADER}
<main id="icerik">{body}</main>{'' if worksheet else FOOTER}</body></html>"""


def article(item, related=(), guide=""):
    """guide: the web-only hands-on guide HTML that follows the four steps (web-guide.json)."""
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
    sections.append(guide)
    if item["source"] or item["source_url"]:
        source = paragraphs(item["source"])
        link = f'<p>{source_link(item["source_url"])}</p>' if item["source_url"] else ""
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
    return html  # JSON-LD structured data is added by seo.mjs


def replace_example_cards(html, articles):
    return re.sub(r'<div class="cards">[\s\S]*?</article></div>', lambda _: f'<div class="cards">{articles}</div>', html, count=1)


# An at-a-glance answer to "How is it different from Forest / Pomodoro?" (the same text as the app's
# first-launch card: WELCOME_COMPARE in app/src/app-info.js). The English is in build-web-pages.py.
HOW_COMPARE = {
    "tr": ("Sayaçtan farkı ne?", [
        ("Sıradan sayaçlar (Pomodoro / Forest)", "Zaten masaya oturmuşken süre tutar; başlamakta zorlanıyorsan işe yaramaz.", False),
        ("Moda Gir", "Çalışırken açık duran bir kronometre değil: masaya oturamadığın o ilk 30 saniyelik direnci kıran, tek tuşla Rahatsız Etme'yi açan ve 27+ bilimsel stratejiyle sana özel başlama ritüeli kuran bir odak istasyonu.", True),
    ], "Diğer uygulamaları teknik olarak kilitlemeyiz; Rahatsız Etme modu, fiziksel uzaklaştırma ve iOS Kestirme kilidiyle telefonu masadan tamamen ayırmayı hedefleriz."),
    "en": ("How is it different from a timer?", [
        ("Ordinary timers (Pomodoro / Forest)", "They time you once you’re already at your desk; if starting is the hard part, they don’t help.", False),
        ("Moda Gir", "Not a stopwatch that runs while you work: a focus station that breaks the first 30 seconds of resistance before you sit down, turns on Do Not Disturb in one tap and builds a starting ritual for you from 27+ research-backed strategies.", True),
    ], "We don’t technically lock other apps; we aim to get the phone off your desk entirely with Do Not Disturb, physical distance and an iOS Shortcut lock."),
}


def how_compare(lang="tr"):
    title, rows, note = HOW_COMPARE[lang]
    items = "".join(
        f'<div class="how-compare-row{" is-us" if us else ""}"><dt>{escape(name)}</dt><dd>{escape(text)}</dd></div>'
        for name, text, us in rows)
    return (f'<div class="how-compare"><p class="how-compare-title">{escape(title)}</p>'
            f'<dl>{items}</dl><p class="how-compare-note">{escape(note)}</p></div>')


def how_it_works(item):
    intro = f'<div class="how-intro"><p class="eyebrow">Nasıl çalışır?</p><h2>Bir fikri <em>harekete geçir.</em></h2><p>{escape(item["title"])} üzerinden dört adımı gör.</p>{how_compare("tr")}</div>'
    rows = []
    for number, (key, label) in enumerate(STEPS.items(), 1):
        opened = " open" if number == 1 else ""
        excerpt = item[key].splitlines()[0]
        if len(excerpt) > 250:
            excerpt = excerpt[:247].rsplit(" ", 1)[0] + "…"
        rows.append(f'<li class="step"><details name="uygulama"{opened}><summary><span class="num" aria-hidden="true">{number:02}</span>{label}</summary><div class="step-copy"><p>{escape(excerpt)}</p><a href="stratejiler/{item["slug"]}.html">Stratejiyi aç →</a></div></details></li>')
    return intro + '<ol class="steps">' + "".join(rows) + "</ol>"


def category_index(items):
    """The bottom of the categories page: each category's strategies with name, source and link."""
    groups = []
    for key, label in CATEGORIES.items():
        members = [item for item in items if item["category"] == key]
        if not members:
            continue
        links = "".join(
            f'<li><a href="stratejiler/{item["slug"]}.html">{escape(item["title"])}</a>'
            + (f' <span>· {escape(item["person"])}</span>' if item.get("person") else "") + "</li>" for item in members)
        groups.append(f'<div><h3>{label} <span>{len(members)} strateji</span></h3><ul role="list">{links}</ul></div>')
    return ('<section class="section paper category-index" aria-labelledby="category-index-title"><div class="wrap">'
            '<h2 id="category-index-title">Kategorilere göre bütün stratejiler</h2>'
            '<p>Her strateji bir kişinin deneyimine ya da bir araştırmaya dayanır ve dört adımda anlatılır: '
            'yöntemin özü, neden işe yaradığı, kendi hayatına nasıl taşıyacağın ve bugün ne yapabileceğin. '
            'Bir başlığa dokun, stratejiyi oku ve Moda Gir uygulamasında kendi çalışma kartınla dene.</p>'
            f'<div class="category-index-groups">{"".join(groups)}</div></div></section>')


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
    if path == "kategoriler.html":
        html = re.sub(r'<section class="section paper category-index"[\s\S]*?</section>\s*', '', html)
        html = html.replace("</main>", category_index(items) + "\n</main>", 1)
    if path == "hakkimizda.html":
        html = html.replace('href="calisma-karti.html">Çalışma kartını aç', 'href="index.html#nasil-calisir">Nasıl çalışır?')
        # The EN switch leads to the English About page (en/about.html), not the English home page.
        html = re.sub(r'<a href="[^"]*" lang="en" hreflang="en" aria-label="English">EN</a>',
                      '<a href="en/about.html" lang="en" hreflang="en" aria-label="English">EN</a>', html, count=1)
    return re.sub(r'  <!-- seo-tags -->[\s\S]*?  <!-- /seo-tags -->\s*', '', html)
