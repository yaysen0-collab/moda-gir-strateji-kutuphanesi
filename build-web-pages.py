"""Read-only mobile content import. Writes only web HTML and web manifest."""
import colorsys
import json
import math
from pathlib import Path
from html import escape as e
from urllib.parse import quote
import re
import shutil
import web_templates as web
ROOT = Path(__file__).resolve().parent

def load():
    # Originals with "hidden": true are temporarily unpublished (no page, no card, no place in the lists).
    articles = [a for a in json.loads((ROOT/'content/articles.json').read_text(encoding='utf-8'))['articles'] if not a.get('hidden')]
    return json.loads((ROOT/'content/strategies.json').read_text(encoding='utf-8'))['strategies'], articles

# ---------------------------------------------------------------- hands-on guide (web only)
# web-guide.json: "who it is for, an example, common mistakes, questions" under the four steps. Mobile content
# (content/) does not change; a strategy page without a guide is built as before.
# Collapsible panels (<details>): the text stays in the HTML for search engines and AI to read;
# the visitor opens only the heading they are curious about.
GUIDE_LABELS = {
    'tr': ('Kimler için?', 'Örnek: adım adım bir oturum', 'Sık yapılan hatalar', 'Sık sorulan sorular'),
    'en': ('Who is it for?', 'A worked example', 'Common mistakes', 'Frequently asked questions'),
}
GUIDE_HEADING = {'tr': ('Daha derine in', 'Merak ettiğin başlığa dokun.'),
                 'en': ('Go deeper', 'Tap a topic to open it.')}

def load_guides():
    path = ROOT/'web-guide.json'
    return json.loads(path.read_text(encoding='utf-8'))['strategies'] if path.exists() else {}

GUIDES = load_guides()

def guide_html(slug, lang):
    g = (GUIDES.get(slug) or {}).get(lang)
    if not g:
        return ''
    who, example, mistakes, faq = GUIDE_LABELS[lang]
    panels = [(who, web.paragraphs(g['who'])), (example, web.paragraphs(g['example']))]
    if g.get('mistakes'):
        panels.append((mistakes, '<ul>' + ''.join(f'<li>{e(m)}</li>' for m in g['mistakes']) + '</ul>'))
    if g.get('faq'):
        panels.append((faq, ''.join(f'<h4>{e(x["q"])}</h4>{web.paragraphs(x["a"])}' for x in g['faq'])))
    title, hint = GUIDE_HEADING[lang]
    items = ''.join(f'<details class="guide-item"><summary><span class="guide-num" aria-hidden="true">{n:02d}</span>'
                    f'<h3>{label}</h3></summary><div class="guide-body">{body}</div></details>'
                    for n, (label, body) in enumerate(panels, 1))
    return f'<section class="strategy-guide"><h2>{title}</h2><p class="guide-hint">{hint}</p>{items}</section>'

def adapt(s):
    item = {**s, 'image':'', 'source':s['source']['note'], 'source_url':s['source'].get('url') or '', 'intents':', '.join(s['intents']), 'worksheet':'', 'ready':True}
    for key, step in s['steps'].items():
        item[key] = step['body']
        item[key+'_title'] = step['title']
    prompts = [p for a in s['steps']['try'].get('actions',[]) for p in a.get('prompts',[])]
    item['worksheet'] = '\n'.join(prompts)
    return item

# ---------------------------------------------------------------- app card (web showcase)
# The interactive "04 Dene" tools (timer, notes, calendar file) are not offered on the web.
# Their place is taken by one card: this very page in the app (a real screenshot on a phone) and a link to the app;
# the link settings are read from app/src/app-info.js so both stay in step.
def app_config():
    text = (ROOT/'app/src/app-info.js').read_text(encoding='utf-8')
    value = lambda name: (re.search(rf'export const {name} = "([^"]*)"', text) or [None, ''])[1]
    return value('APP_STORE_URL'), value('APP_WAITLIST_URL'), value('SUPPORT_EMAIL')

def app_link():
    """Store page → waiting list → "notify me" e-mail, exactly like the app's appLink()."""
    store, waitlist, email = app_config()
    if store:
        return {'href':store, 'label':"App Store'da Aç", 'meta':'iOS · ücretsiz indir', 'external':True}
    if waitlist:
        return {'href':waitlist, 'label':'Uygulamada Dene', 'meta':'iOS uygulaması · indirme bağlantısı', 'external':True}
    subject = quote('[Moda Gir] iOS uygulaması çıkınca haber ver')
    return {'href':f'mailto:{email}?subject={subject}', 'label':'Uygulamada Dene', 'meta':'iOS uygulaması yakında · çıkınca haber al', 'external':False}

def link_attrs(link):
    return ' target="_blank" rel="noopener"' if link['external'] else ''

def app_card(link, title, prefix, slug, field, lang):
    """The app card at the end of the page: this page's real screen in the app, on a phone, with the page's own photo (blurred) behind it.
    Screens: npm run screens (web-screens/capture.mjs). Until new content has its screen captured, the card shows no phone."""
    photo = photo_path(field, prefix)
    screen = f'assets/images/uygulama/ekran/{lang}/{slug}.webp'
    shown = (ROOT/screen).exists()
    if not shown:
        print(f'No app screen: {lang}/{slug} → npm run screens -- {slug}')
    return (f'<div class="app-try{"" if shown else " app-try--plain"}" data-app-try>'
            + (f'<img class="app-try-photo" src="{photo}" width="1400" height="1050" alt="" loading="lazy" decoding="async">' if photo else '')
            + f'<div class="app-try-copy"><h3>{title}</h3>'
            f'<a class="app-try-button" href="{e(link["href"])}"{link_attrs(link)}><span class="app-try-play" aria-hidden="true">▶</span>'
            f'<span><strong>{e(link["label"])}</strong><small>{e(link["meta"])}</small></span></a></div>'
            + (f'<img class="app-try-phone" src="{prefix}{screen}" width="624" height="1350" alt="" loading="lazy" decoding="async">' if shown else '')
            + '</div>')

def app_try_card(slug, field, prefix='../'):
    return app_card(app_link(), 'Bunu uygulamada dene', prefix, slug, field, 'tr')

def photo_hero(html, field, prefix, alt=''):
    """As in the app: the title sits on the page's own cover photo. The photo spans the whole row under the menu
    (outside the reading column); the back link is on the photo too. Without a photo the title stays as it is."""
    photo = photo_path(field, prefix)
    if not photo:
        return html
    new, count = re.subn(
        r'(<div class="wrap strategy-read[^"]*">)(<a [^>]*class="action back"[^>]*>[^<]*</a>|<a class="action back"[^>]*>[^<]*</a>)\s*'
        r'(<div class="article-lead[^"]*">)?\s*<div class="page-intro">([\s\S]*?)</div>(?(3)\s*</div>)', lambda m: (
        f'<header class="photo-hero"><img src="{photo}" width="1400" height="1050" alt="{e(alt)}" fetchpriority="high" decoding="async">'
        f'<div class="wrap strategy-read">{m[2]}<div class="page-intro">{m[4]}</div></div></header>{m[1]}'), html, count=1)
    if not count:
        raise SystemExit(f'Title not found: {photo}')
    return new

def strategy_hero(html, strategy, prefix, invitation, alt=''):
    """Strategy page: a title on a photo with the cassette player under it (site.js data-tape-story), the same layout as story pages."""
    html = html.replace('class="action back" data-tape-intro', 'class="action back"', 1)
    html = html.replace('<div class="article-content">', f'<div class="story-tape" data-tape-story data-invitation="{invitation}" hidden></div><div class="article-content">', 1)
    return photo_hero(html, strategy.get('photo'), prefix, alt)

def worksheet_page(s, item):
    """calisma-kartlari/<slug>.html: the questions in an editorial card (read-only), then the app card.
    The same reading column as strategy pages (strategy-read): back link, title and card line up."""
    questions = [q.strip() for q in item['worksheet'].splitlines() if q.strip()]
    total = len(questions)
    rows = ''.join(f'<li class="ws-q"><span class="ws-no" aria-hidden="true">{n:02}<small>/{total:02}</small></span>'
                   f'<p>{e(q)}</p></li>' for n, q in enumerate(questions, 1))
    steps = ''.join('<i></i>' for _ in questions)
    return web.shell(item['title'] + ' · Çalışma kartı', 'Bu stratejinin çalışma kartı soruları; kartları Moda Gir uygulamasında doldur.', f"""
<section class="section paper"><div class="wrap strategy-read"><a class="action back" href="../stratejiler/{s["slug"]}.html">← Stratejiye dön</a>
<div class="article-lead article-lead--text"><div class="page-intro"><p class="eyebrow">Moda Gir · Çalışma kartı</p><h1>{e(item["title"])}</h1>
<p>Bu kartlardaki sorulara Moda Gir uygulamasında yanıt verebilir, notlarını cihazında saklayabilirsin.</p></div></div>
<div class="article-content"><section class="ws-sheet" aria-labelledby="ws-baslik"><div class="ws-sheet-head"><h2 id="ws-baslik">Kartlardaki sorular</h2>
<span class="ws-progress" aria-hidden="true">{steps}</span></div><ol class="ws-questions">{rows}</ol></section>{app_try_card(s['slug'], s.get('photo'))}</div></div></section>""", worksheet=True)

# ---------------------------------------------------------------- English About (en/about.html)
# Same sections, classes and order as hakkimizda.html (kept by hand), so both share one design.
def about_page_en():
    """The English counterpart of hakkimizda.html. In English the app is called Taped In."""
    body = """<section class="about-hero" aria-labelledby="about-title">
  <div class="wrap about-hero-grid">
    <div>
      <p class="eyebrow">About</p>
      <h1 id="about-title">What do you do with <em>an idea you read?</em></h1>
      <p>Taped In is a science-of-focus app: it turns peer-reviewed research into short reads and steps you can try in everyday life. In Turkish, it goes by <span lang="tr">Moda Gir</span>.</p>
    </div>
    <a class="about-founder-link" href="#founders-note">
      <span class="eyebrow">Founder’s note</span>
      <span class="action">Why I built Moda Gir <span aria-hidden="true">↘</span></span>
    </a>
  </div>
</section>

<section class="about-story" id="founders-note" aria-labelledby="founder-title">
  <div class="wrap about-story-grid">
    <h2 id="founder-title">Why I built Moda Gir</h2>
    <div class="about-letter">
      <p>Every day we hear new advice about focus: get up early, put your phone in another room, work for 25 minutes, rest for 5. At some point I started asking myself: which of these does research actually support?</p>
      <p>When I went back to the sources, the picture changed. Some advice rests on solid studies that confirm one another. Some rests on a single small experiment or a weak source. That’s why every strategy in Moda Gir rests on a peer-reviewed study and shows its source. When I describe what the research found, I also write what it didn’t.</p>
      <p>So much of our daily life happens on screens. Still, underlining a sentence in a book, writing a question in the margin and coming back to that page days later has a value of its own for me. Pen and paper slow my thoughts down and let me see them in front of me. While building Moda Gir, I wanted to make room for that experience too. You can discover a method on screen, then open your notebook and write, in your own words, how you’ll try it.</p>
      <p>A research finding describes an average, not your day. Someone who starts their day early to write is a good example. When I adapt that method to my own day, I might set aside fifteen minutes for writing at the time I’m calmest. The hour changes to fit my life; the idea of making room for writing in advance stays. That’s why I turn every strategy into a step you can adapt to your own hours, resources and priorities. At the end of your experiment, you can ask yourself one question: Do I want to keep this in my life?</p>
      <div class="about-signoff"><strong>Moda Gir</strong><span>Founder and developer of Moda Gir</span></div>
    </div>
  </div>
</section>

<section class="about-practice" aria-labelledby="practice-title">
  <div class="wrap">
    <h2 id="practice-title">How do you bring a method into your own life?</h2>
    <div class="about-practice-grid">
      <article class="about-practice-card">
        <h3>Pick a question as you read.</h3>
        <p>When a method in a book or a strategy article catches your eye, think about which part of your work it could make easier.</p>
        <a class="action" href="../stratejiler.html" hreflang="tr">Explore the strategies <span aria-hidden="true">→</span></a>
      </article>
      <article class="about-practice-card">
        <h3>Write the first step on paper.</h3>
        <p>Write down when and where you’ll try the method. Then note what worked and what you’d change next time.</p>
        <a class="action" href="../en.html#how-it-works">How it works <span aria-hidden="true">→</span></a>
      </article>
    </div>
  </div>
</section>
<section class="manifesto" id="manifesto" aria-label="Manifesto">
  <div class="wrap manifesto-inner">
    <p class="eyebrow">Manifesto</p>
    <blockquote>“There’s plenty of advice about focus. We tell you what the research shows, <em>and what it doesn’t</em>.”</blockquote>
  </div>
</section>"""
    return web.page('en', 'About Taped In: The Science of Focus',
                    'Where Taped In comes from, and our approach to trying what we read in our own lives.',
                    body, prefix='../', current='en/about.html', alternate='hakkimizda.html', body_class='')

def decorate(html, nested=False, current=""):
    prefix = '../' * current.count('/') if current else ('../' if nested else '')
    # The browser tools script is gone (see app_try_card); drop it from pages written earlier.
    html = re.sub(r'<script defer src="(?:\.\./)?assets/js/web-content\.js"></script>', '', html)
    if 'assets/css/web-content.css' not in html:
        html = html.replace('</head>', f'<link rel="stylesheet" href="{prefix}assets/css/web-content.css"></head>')
    links = web.NAV['tr']
    nav = ''.join(f'<a href="{prefix}{href}"'+(' aria-current="page"' if current==href else '')+f'>{label}</a>' for href,label in links)
    html = re.sub(r'<nav aria-label="Ana menü">[\s\S]*?</nav>',lambda _: '<nav aria-label="Ana menü">'+nav+'</nav>',html,count=1)
    english = '<html lang="en"' in html
    # Site settings (form addresses, social accounts, Umami) load before site.js on every page.
    if 'assets/js/settings.js' not in html:
        html = re.sub(r'(<script defer src="((?:\.\./)*)assets/js/site\.js"></script>)',
                      lambda m: f'<script defer src="{m.group(2)}assets/js/settings.js"></script>' + m.group(1), html, count=1)
    # Footer: a link to change cookie preferences later (opens the cookie notice again).
    html = re.sub(r'<button type="button" class="cookie-prefs"[^>]*>[^<]*</button>', '', html)
    html = re.sub(r'<a class="footer-(?:privacy|terms)"[^>]*>[^<]*</a>', '', html)
    label = 'Cookie preferences' if english else 'Çerez Tercihleri'
    policy = (f'<a class="footer-privacy" href="{prefix}en/privacy.html">Privacy &amp; cookies</a><a class="footer-terms" href="{prefix}en/terms.html">Terms of use</a>' if english
              else f'<a class="footer-privacy" href="{prefix}gizlilik.html">Gizlilik ve KVKK</a><a class="footer-terms" href="{prefix}kullanim-kosullari.html">Kullanım Koşulları</a>')
    html = re.sub(r'(<div class="footer-bottom"><span>[^<]*</span>)',
                  lambda m: m.group(1) + policy + f'<button type="button" class="cookie-prefs" data-cookie-prefs>{label}</button>', html, count=1)
    # Social media icons in the footer (every page, both languages): remove the old ones, then add them to the brand column.
    html = re.sub(r'<div class="footer-social"[^>]*>[\s\S]*?</div>', '', html)
    icons = footer_social('en' if '<html lang="en"' in html else 'tr')
    if icons:
        html = re.sub(r'(<div class="footer-brand">[\s\S]*?</p>)', lambda m: m.group(1) + icons, html, count=1)
    # Top menu: the red Emergency button next to "Kütüphaneye Git" (except on the timer page itself). seo.mjs
    # ignores this link when it works out a page's date, so pages are not marked "updated today".
    html = re.sub(r'<a [^>]*class="header-emergency"[\s\S]*?</a>', '', html)
    key = TIMER_COPY['en' if english else 'tr']
    if current not in ('odak.html', 'en/focus.html'):
        link = f'<a href="{prefix}{key["path"]}" class="header-emergency">{SIREN}<span>{key["key"]}<small>{key["key_small"]}</small></span></a>'
        html = re.sub(r'(<a class="action header-cta"[\s\S]*?</a>)', lambda m: m.group(1) + link, html, count=1)
    # Footer, first link column: the focus timer. Only on the main pages: added to strategies and stories,
    # it would make seo.mjs count all of them as "updated today".
    html = re.sub(r'<a class="footer-timer"[^>]*>[^<]*</a>', '', html)
    timer = TIMER_COPY['en' if english else 'tr']
    if current in TIMER_FOOTER:
        html = re.sub(r'(<div class="footer-links">[\s\S]*?)(</div>)',
                      lambda m: f'{m.group(1)}<a class="footer-timer" href="{prefix}{timer["path"]}">{timer["footer"]}</a>{m.group(2)}', html, count=1)
    if english:
        html = english_brand(html)
    return html

# The English site carries the app's English name. A deliberate mention of the Turkish name is
# written as <span lang="tr">Moda Gir</span> and kept; the domain (modagir.app) is never touched.
def english_brand(html):
    html = re.sub(r'(?<!<span lang="tr">)Moda Gir', 'Taped In', html)
    return html.replace('MODA GİR', 'TAPED IN')

# Official accounts are read from assets/js/settings.js (the same source as the contact page); an empty address is not shown.
SOCIAL_ACCOUNTS = (('instagram', 'INSTAGRAM_URL', 'Instagram'), ('youtube', 'YOUTUBE_URL', 'YouTube'), ('tiktok', 'TIKTOK_URL', 'TikTok'))

def social_urls():
    text = (ROOT/'assets/js/settings.js').read_text(encoding='utf-8')
    urls = {}
    for key, setting, _ in SOCIAL_ACCOUNTS:
        m = re.search(rf'{setting}:\s*"(https://[^"\s]+)"', text)
        if m:
            urls[key] = m.group(1)
    return urls

def footer_social(lang):
    urls = social_urls()
    if not urls:
        return ''
    group = 'Sosyal medya' if lang == 'tr' else 'Social media'
    label = (lambda name: f'Moda Gir {name} hesabı') if lang == 'tr' else (lambda name: f'Moda Gir on {name}')
    links = ''.join(f'<a href="{e(urls[key])}" target="_blank" rel="noopener" aria-label="{label(name)}">{SOCIAL_ICONS[key]}</a>'
                    for key, _, name in SOCIAL_ACCOUNTS if key in urls)
    return f'<div class="footer-social" role="group" aria-label="{group}">{links}</div>'


# ---------------------------------------------------------------- strategy covers (SVG)
# A vivid gradient and a crisp analogue cassette from each strategy's signature colour (accentColor).
# No text on the cover; the small motif on the label shows the strategy's theme. The files are
# rewritten as assets/images/kapaklar/<slug>.svg on every build (vector: sharp at any size).
def _rgb(hexcolor):
    return tuple(int(hexcolor[i:i+2], 16) / 255 for i in (1, 3, 5))

def _hex(r, g, b):
    return '#' + ''.join(f'{round(max(0, min(1, c)) * 255):02X}' for c in (r, g, b))

def _hls(h, l, s):
    return _hex(*colorsys.hls_to_rgb(h % 1, max(0, min(1, l)), max(0, min(1, s))))

def _luminance(hexcolor):
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in _rgb(hexcolor)]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]

def palette(accent):
    """Pulls the signature colour into a vivid range: grey or very dark tones turn saturated and bright too."""
    h, l, sat = colorsys.rgb_to_hls(*_rgb(accent))
    sat = max(sat, 0.82)
    l = min(max(l, 0.44), 0.56)
    mid = _hls(h, l, sat)
    return {
        'deep': _hls(h - 0.03, l * 0.52, min(1, sat + 0.08)),
        'mid': mid,
        'bright': _hls(h + 0.075, min(l + 0.16, 0.72), sat),
        'label_ink': _hls(h, 0.2, sat),
        'light': _luminance(mid) > 0.24,  # dark text and lines on light backgrounds (amber, yellow, green)
    }

COVER_MOTIFS = {
    'dikkat': '<circle cx="72" cy="-31" r="27" stroke-dasharray="2 6"/><circle cx="72" cy="-31" r="18"/><circle cx="72" cy="-31" r="9"/><circle cx="72" cy="-31" r="3.5" fill="{ink}"/>',
    'baslama': '<path d="M24 -6h20v-14h20v-14h20v-14h14"/><path d="M104 -60v22l17-11z" fill="{ink}" stroke="none"/><circle cx="24" cy="-6" r="4" fill="{ink}"/>',
    'hazirlik': '<rect x="44" y="-62" width="72" height="40" rx="5" opacity=".4"/><rect x="36" y="-54" width="72" height="40" rx="5" opacity=".7"/><rect x="28" y="-46" width="72" height="40" rx="5" fill="#FFF8EC"/><path d="M38 -34h44M38 -25h52M38 -16h30"/>',
    'zihin': '<path d="M14 -46q14 -18 28 0t28 0t28 0t28 0"/><path opacity=".6" d="M14 -30q14 -14 28 0t28 0t28 0t28 0"/><path opacity=".35" d="M14 -14q14 -10 28 0t28 0t28 0t28 0"/>',
    'planlama': ''.join(f'<rect x="{18 + (i % 5) * 21}" y="{-60 + (i // 5) * 21}" width="15" height="15" rx="3.5"'
                        + (' fill="{ink}"' if i == 7 else ' opacity=".5"' if i == 8 else '') + '/>' for i in range(15)),
}
THEME_BY_CATEGORY = {'odaklanma': 'dikkat', 'disiplin': 'baslama', 'zaman-yonetimi': 'planlama',
                     'karar-verme': 'hazirlik', 'ogrenme': 'zihin', 'yaraticilik': 'zihin'}

def cover_svg(strategy):
    c = palette(strategy['accentColor'])
    line = '#1A1230' if c['light'] else '#FFFFFF'
    ribbon = '#1A1230' if c['light'] else '#E2FC83'
    ink = c['label_ink']
    theme = strategy.get('theme') or THEME_BY_CATEGORY.get(strategy['category'], 'dikkat')
    motif = COVER_MOTIFS.get(theme, COVER_MOTIFS['dikkat']).replace('{ink}', ink)
    ticks = ''.join(f'<path d="M{44 + i * 9} {326 if i % 5 else 318}V334"/>' for i in range(26))
    teeth = lambda cx: ''.join(
        f'<rect x="{cx - 2.5}" y="34" width="5" height="9" rx="1.5" transform="rotate({k * 60} {cx} 46)"/>' for k in range(6))
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 360" width="720" height="360">
<defs>
<linearGradient id="g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="{c['deep']}"/><stop offset=".55" stop-color="{c['mid']}"/><stop offset="1" stop-color="{c['bright']}"/></linearGradient>
<radialGradient id="glow" cx=".84" cy=".08" r=".62"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".5"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
<radialGradient id="shade" cx=".08" cy="1.05" r=".75"><stop offset="0" stop-color="#05030C" stop-opacity=".38"/><stop offset="1" stop-color="#05030C" stop-opacity="0"/></radialGradient>
</defs>
<rect width="720" height="360" fill="url(#g)"/><rect width="720" height="360" fill="url(#shade)"/><rect width="720" height="360" fill="url(#glow)"/>
<g fill="none" stroke="{line}" stroke-opacity=".16" stroke-width="2"><circle cx="70" cy="340" r="110"/><circle cx="70" cy="340" r="165"/><circle cx="70" cy="340" r="220" stroke-dasharray="3 9"/></g>
<g stroke="{line}" stroke-opacity=".6" stroke-width="2.5" stroke-linecap="round">{ticks}</g>
<g transform="translate(452 180) rotate(-7) scale(1.12)">
<path d="M-620 168C-430 168-260 70-55 46" fill="none" stroke="{ribbon}" stroke-width="8" stroke-linecap="round"/>
<rect x="-178" y="-112" width="356" height="224" rx="24" fill="#0D0A1C" fill-opacity=".34" stroke="{line}" stroke-width="3.5"/>
<g fill="{line}" fill-opacity=".85"><circle cx="-156" cy="-90" r="5"/><circle cx="156" cy="-90" r="5"/><circle cx="-156" cy="90" r="5"/><circle cx="156" cy="90" r="5"/></g>
<rect x="-150" y="-90" width="300" height="100" rx="12" fill="#FFF8EC"/>
<path d="M-150 -78a12 12 0 0 1 12-12h276a12 12 0 0 1 12 12v12h-300z" fill="{c['bright']}"/>
<path d="M-150 -66h300" stroke="{ink}" stroke-opacity=".25" stroke-width="2"/>
<g stroke="{ink}" stroke-opacity=".32" stroke-width="2.5" stroke-linecap="round"><path d="M-132 -46h112M-132 -30h112M-132 -14h80"/></g>
<g fill="none" stroke="{ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">{motif}</g>
<rect x="-84" y="24" width="168" height="44" rx="22" fill="#0B0816" fill-opacity=".62" stroke="{line}" stroke-width="2.5"/>
<circle cx="-55" cy="46" r="31" fill="{c['deep']}" stroke="{line}" stroke-width="2.5"/><circle cx="55" cy="46" r="20" fill="{c['deep']}" stroke="{line}" stroke-width="2.5"/>
<g fill="#FFF8EC">{teeth(-55)}{teeth(55)}</g>
<circle cx="-55" cy="46" r="8" fill="#FFF8EC"/><circle cx="55" cy="46" r="8" fill="#FFF8EC"/>
<path d="M-98 112l14-26h168l14 26" fill="none" stroke="{line}" stroke-width="3" stroke-linejoin="round"/>
<g fill="none" stroke="{line}" stroke-width="2.5"><circle cx="-52" cy="99" r="5"/><circle cx="52" cy="99" r="5"/></g>
</g>
</svg>
"""

def write_covers(strategies):
    folder = ROOT/'assets/images/kapaklar'
    folder.mkdir(parents=True, exist_ok=True)
    for strategy in strategies:
        target = folder/f'{strategy["slug"]}.svg'
        svg = cover_svg(strategy)
        if not target.exists() or target.read_text(encoding='utf-8') != svg:
            target.write_text(svg, encoding='utf-8')

def cover_path(slug, prefix=''):
    path = f'assets/images/kapaklar/{slug}.svg'
    if not (ROOT/path).is_file():
        raise SystemExit(f'Cover missing: {path}')
    return prefix + path

# Real photos: the very same files as the app's covers (app/assets/…) are copied to assets/images/… on the
# site. Strategy: "photo" in content/strategies.json, story: "cover" in content/articles.json.
PHOTO_DIRS = {'stratejiler': 'stratejiler', 'kapaklar': 'hikayeler'}

def sync_photos():
    for source, target in PHOTO_DIRS.items():
        src, dst = ROOT/'app/assets'/source, ROOT/'assets/images'/target
        dst.mkdir(parents=True, exist_ok=True)
        for file in src.glob('*.webp'):
            out = dst/file.name
            if not out.exists() or out.read_bytes() != file.read_bytes():
                shutil.copyfile(file, out)

def photo_path(field, prefix=''):
    """content'teki "stratejiler/x.webp" ya da "kapaklar/x.webp" → sitedeki yolu (yoksa None)."""
    src = (field or {}).get('src') or ''
    folder, _, name = src.partition('/')
    if folder not in PHOTO_DIRS or not name:
        return None
    path = f'assets/images/{PHOTO_DIRS[folder]}/{name}'
    return prefix + path if (ROOT/'app/assets'/folder/name).is_file() else None

def card_art(strategy, prefix=''):
    """Card cover: the strategy's real photo (only a dark shade on top); without a photo, a cassette cover in the
    signature colour. No text or number on the cover."""
    photo = photo_path(strategy.get('photo'), prefix)
    if photo:
        return (f'<img class="strategy-cover strategy-photo" src="{photo}" width="1200" height="900" '
                'alt="" loading="lazy" decoding="async"><span class="photo-shade" aria-hidden="true"></span>')
    return (f'<img class="strategy-cover" src="{cover_path(strategy["slug"], prefix)}" width="720" height="360" '
            'alt="" loading="lazy" decoding="async">')

# ---------------------------------------------------------------- "Gerçek isimler, gerçek hikâyeler" (real names, real stories)
# Each guest's most striking line: an EXACT excerpt of the story's "Alıntı" text (… marks a cut).
# The build checks that the excerpt really appears in that text; no made-up quote gets in.
QUOTES = {
    'bager-akbay-rituelsiz-derin-odak': 'Ben bir probleme dalarsam ‘ölmeyiz değil mi?’ diye düşünmek gerekiyor. Çünkü o kadar derin dalıyorum ki her şeyi unutabiliyorum.',
    'murat-gulsoy-defter-tutmak': 'Defter tutmak.',
    'ebru-ataca-istikrar-tekrar-ve-hayal-gucu': '…sürekli hayal etmek, araştırmak ve ‘bundan daha fazlası ne olabilir?’i düşünmek.',
    'cok-yogunum-dusuncesi-zihnin-bir-uretimi': '‘Çok yoğunum’ düşüncesi de zihnin bir üretimi bence.',
    '10-ay-tukenmeden-uretmenin-sirri-2-aylik-kapanis': 'Ben bildiklerimi insanlara aktarırken ve onlara faydalı olurken motive oluyorum.',
    'derek-sivers-gunde-23-saat-cevrimdisi-odak': 'Medya sessizliği bir boşluk yaratır ve kendi düşüncelerin o boşluğu doldurmak için genişler.',
    'turker-kilic-zorluk-denizlerinden-inci': 'Ben kendimi üretirken Beethoven’ın stiline yakın görüyorum; uğraşarak derinlerden ‘zorluk denizlerinden’ inci çıkaranlara...',
    'prof-dr-sultan-tarlaci-tik-tak-capasi-isitsel-taktil-odak': 'Bu ritmi bir dikkat çapası olarak kullanıp zihnin başka düşüncelere kaydığını fark ettiklerinde yeniden sese dönmelerini öneriyorum.',
    'ahmet-serif-izgoren-telefonu-kapat-ozel-kosene-gec': '…orada yazarım, çevreyi hiç duymam.',
}


def story_quote(article):
    quote_section = (next((s for s in article['sections'] if s['heading'].strip().lower() == 'alıntı'), None)
                     or next((s for s in article['sections'] if '“' in s['body'] and '—' in s['body']), None))
    source = quote_section['body'] if quote_section else ''
    picked = QUOTES.get(article['slug'])
    if not picked:  # new content: the first sentence of the "Alıntı" text
        text = source.split('—')[0].strip().strip('“”"')
        picked = re.split(r'(?<=[.!?])\s', text)[0]
    excerpt = picked.strip('…').strip()
    if excerpt.lower() not in source.lower():
        raise SystemExit(f'Quote excerpt not in the story: {article["slug"]}')
    return picked

def en_text(kind, item_id):
    """The English text of a strategy / article from content/en/*.json (the same text the app shows)."""
    doc = json.loads((ROOT/f'content/en/{kind}.json').read_text(encoding='utf-8'))[kind]
    if item_id not in doc:
        raise SystemExit(f'English content missing: {item_id}')
    return doc[item_id]

def quote_card(article, number, lang='tr'):
    """Original card: the photo on top with no text or shade over it; below it the person's quote, name and
    "Stratejiyi Oku". The first card is wide. lang='en': the EN_ARTICLES translation."""
    href = f'icerikler/{article["slug"]}.html'
    if lang == 'en':
        tr = EN_ARTICLES[article['slug']]
        en = en_text('articles', article['id'])
        quote, role_text, summary = tr['quote'], en.get('role') or tr['role'], en.get('summary') or tr['summary']
        read, extra = 'Read the strategy', ' hreflang="tr"'
    else:
        quote, role_text, summary = story_quote(article), article.get('role'), article['summary']
        read, extra = 'Stratejiyi Oku', ''
    role = f'<small>{e(role_text)}</small>' if role_text else ''
    photo = photo_path(article.get('cover'))  # cards are on pages in the root folder (index.html, en.html, icerikler.html)
    # width/height: the photos' real size (1400×1050, 4:3); the browser reserves the space in advance.
    media = (f'<img src="{photo}" width="1400" height="1050" alt="" loading="lazy" decoding="async">' if photo
             else f'<span style="background:{palette(article.get("accentColor") or "#4936B9")["mid"]}"></span>')
    lead = f'<p class="quote-summary">{e(summary)}</p>' if number == 1 else ''
    return (f'<article class="quote-card"><div class="quote-photo">{media}</div><div class="quote-body">'
            f'<blockquote class="quote-text"><p>“{e(quote)}”</p></blockquote>{lead}'
            f'<p class="quote-person"><strong>{e(article["person"])}</strong>{role}</p>'
            f'<a class="quote-link" href="{href}"{extra} aria-label="{read}: {e(article["person"])}">{read} <span aria-hidden="true">→</span></a></div></article>')

APPLE_LOGO = ('<svg aria-hidden="true" viewBox="0 0 24 28" fill="currentColor"><path d="M17 6c1-1 2-3 2-5-2 0-4 1-5 2-1 1-2 3-2 5 2 0 4-1 5-2ZM21 16c0-3 2-5 3-5-1-2-3-3-5-3-2 0-3 1-5 1s-3-1-5-1c-3 0-6 3-6 7 0 3 1 7 3 10 1 2 2 3 4 3s3-1 5-1 3 1 5 1c2 0 3-2 4-4 1-2 2-4 2-4-3-1-5-2-5-4Z"/></svg>')

def hero_app_badge(lang='tr'):
    """The App Store badge at the top of the home page (hero); goes straight to the store when there is a store address."""
    store = app_config()[0]
    if store:
        href, attrs = e(store), ' target="_blank" rel="noopener"'
        small, strong = ('Şimdi indir', 'App Store’da') if lang == 'tr' else ('Download now', 'on the App Store')
    else:
        href, attrs = ('#uygulama' if lang == 'tr' else '#app'), ''
        small, strong = ('Moda Gir iOS uygulaması', 'App Store’da') if lang == 'tr' else ('Moda Gir for iOS', 'On the App Store')
    return (f'<a class="hero-app-soon" href="{href}"{attrs}>{APPLE_LOGO}<span><small>{small}</small>'
            f'<strong>{strong}</strong></span><i class="soon-dot" aria-hidden="true"></i></a>')

def add_hero_badge(html, lang):
    html = re.sub(r'<a class="hero-app-soon"[\s\S]*?</a>', '', html)
    return re.sub(r'(<div class="hero-actions">[\s\S]*?</div>)', lambda m: m.group(1) + hero_app_badge(lang), html, count=1)

def app_promo():
    return '''<section class="section app-launch" id="uygulama" aria-labelledby="app-launch-title"><div class="wrap"><div class="app-launch-panel"><div class="app-launch-copy"><p class="eyebrow">Moda Gir · iOS</p><h2 id="app-launch-title">Biraz daha az gürültü.<br><em>Biraz daha sen.</em></h2><p>Sevdiğin stratejiler ve kendi odak alanın artık cebinde. Moda Gir uygulamasını iPhone’una indir.</p><div class="app-store-soon"><svg aria-hidden="true" viewBox="0 0 24 28" fill="currentColor"><path d="M17 6c1-1 2-3 2-5-2 0-4 1-5 2-1 1-2 3-2 5 2 0 4-1 5-2ZM21 16c0-3 2-5 3-5-1-2-3-3-5-3-2 0-3 1-5 1s-3-1-5-1c-3 0-6 3-6 7 0 3 1 7 3 10 1 2 2 3 4 3s3-1 5-1 3 1 5 1c2 0 3-2 4-4 1-2 2-4 2-4-3-1-5-2-5-4Z"/></svg><span><small>Şimdi indir</small><strong>App Store’da</strong></span><span class="soon-dot" aria-hidden="true"></span></div></div><div class="app-launch-visual"><span class="app-orbit app-orbit--one" aria-hidden="true"></span><span class="app-orbit app-orbit--two" aria-hidden="true"></span><span class="app-spark" aria-hidden="true">✦</span><img src="assets/images/moda-gir-app-icon-512.png" srcset="assets/images/moda-gir-app-icon-512.png 512w, assets/images/moda-gir-app-icon-1024.png 1024w" sizes="(max-width:700px) 138px, 158px" width="512" height="512" alt="Moda Gir uygulama logosu" loading="lazy" decoding="async"><span class="app-icon-caption">Kendi moduna geç.</span></div></div></div></section>'''


# ---------------------------------------------------------------- English home page (en.html)
# The content is Turkish; the English page is a showcase. Featured strategies and stories show these translations,
# and the links lead to Turkish pages (hreflang="tr"). A strategy or story without a translation is skipped
# on the English page (with a warning). Quotes are translated from Turkish; the section intro says so.
CATEGORY_EN = {'odaklanma': 'Focus', 'karar-verme': 'Decision-making', 'ogrenme': 'Learning',
               'zaman-yonetimi': 'Time management', 'disiplin': 'Discipline', 'yaraticilik': 'Creativity'}
EN_STRATEGIES = {
    'once-malzemeyi-topla-sonra-yola-cik': {
        'title': 'Gather Your Material First, Then Set Off (The Archive Rule)',
        'summary': 'Instead of getting lost between tabs looking things up mid-task, gather all your sources and notes in one place beforehand.',
        'steps': ["Why does your focus break within seconds? The moment you start producing and reach for the browser to ‘just check something’, your brain switches into shallow search mode.",
                  "Separate gathering from producing: Jules Verne collected newspaper clippings and scientific notes in boxes of more than 20,000 index cards in advance.",
                  "Set up a materials desk before you work: prepare every document, link and note you need side by side in a single folder.",
                  "Before you start a session, ask yourself the questions below."],
    },
    'surekli-yari-dikkat-tuzagi': {
        'title': 'Win Your Attention Back',
        'summary': 'Notice when following on-screen notifications keeps you from focusing on the task in front of you, and bring your mind back to a single centre.',
    },
    'odagini-tek-bir-mekana-muhurle-baglama-bagli-bellek': {
        'title': 'Seal Your Focus to a Single Place',
        'summary': 'Working in bed or at the dinner table mixes up your brain’s rest and focus signals; give it one dedicated work corner and sitting there will trigger focus automatically.',
    },
}
EN_ARTICLES = {
    'derek-sivers-gunde-23-saat-cevrimdisi-odak': {
        'role': 'Author, Musician & Entrepreneur',
        'quote': 'Media silence creates a vacuum, and your own thoughts expand to fill it.',
        'summary': 'An approach to beating distraction: cut the stream of messages and information from the outside world, create a vacuum in your mind, and focus only on the few things you’d answer with a “Hell yeah!”',
    },
    'bager-akbay-rituelsiz-derin-odak': {
        'role': 'Designer, Artist & Educator',
        'quote': 'When I dive into a problem, someone needs to ask, ‘we’re not going to die, are we?’ Because I dive so deep that I can forget everything.',
        'summary': 'Instead of strict rules and mechanical rituals: deep dives (hyperfocus) that start on their own, out of genuine curiosity or the wish to make at least one person happy.',
    },
    'murat-gulsoy-defter-tutmak': {
        'role': 'Writer & Academic',
        'quote': 'Keeping a notebook.',
        'summary': 'He keeps a notebook regularly to clear his mind of clutter and protect his discipline as a writer.',
    },
    'ebru-ataca-istikrar-tekrar-ve-hayal-gucu': {
        'role': 'Founder of Okul Destek Derneği & Educator',
        'quote': '…constantly imagining, researching and asking ‘what more could this be?’',
        'summary': 'She relies on consistency and repetition to go deeper in her work, and on constant imagining and research to become more productive.',
    },
    'cok-yogunum-dusuncesi-zihnin-bir-uretimi': {
        'role': 'Radio Host & Storyteller',
        'quote': 'The thought ‘I’m too busy’ is also a product of the mind, I think.',
        'summary': 'The story of a storyteller who, instead of rushing to keep up, lets go of what he cannot change and calmly focuses on what he can do, building his own quiet harbour.',
    },
    '10-ay-tukenmeden-uretmenin-sirri-2-aylik-kapanis': {
        'role': 'Technology & Sustainability Communicator',
        'quote': 'I get motivated when I’m passing on what I know to people and being useful to them.',
        'summary': 'A way of producing that isn’t about forcing himself at the desk: ten months a year fed by people and travel, then July and August with all the digital noise switched off.',
    },
    'turker-kilic-zorluk-denizlerinden-inci': {
        'role': 'Professor of Neurosurgery & Medical School Dean',
        'quote': 'When I produce, I see myself as close to Beethoven’s style; among those who, through effort, bring up pearls from the depths, from ‘seas of difficulty’…',
        'summary': 'A work ritual that starts with a cup of frothy Turkish coffee and music, and a way of producing that chooses to dive into difficulty and bring up the “pearl” rather than take the easy path.',
    },
    'prof-dr-sultan-tarlaci-tik-tak-capasi-isitsel-taktil-odak': {
        'role': 'Neurology & Neuroscience, Üsküdar University Faculty of Medicine',
        'quote': 'I suggest they use this rhythm as an anchor for attention and return to the sound when they notice the mind has drifted to other thoughts.',
        'summary': 'Using a mechanical “tick-tock” as an anchor for attention and tapping along as the rhythm shifts from regular to random.',
    },
    'ahmet-serif-izgoren-telefonu-kapat-ozel-kosene-gec': {
        'role': 'Author, Educator & Entrepreneur',
        'quote': '…I write there without hearing my surroundings at all.',
        'summary': 'Shutting off the phone completely and retreating to a few favorite spots—a café, library, or garden—to tune out the surrounding world while writing.',
    },
    'peter-salovey-sessiz-bir-yer-tek-is': {
        'role': 'President Emeritus of Yale University, Psychology Professor',
        'quote': 'Maybe the most important thing I do to focus deeply is put my cell phone in a different room.',
        'summary': 'Three simple conditions for deep focus: a quiet place, one task at a time and a phone left in another room.',
    },
}
EN_STEP_NAMES = ['Discover', 'Understand', 'Adapt', 'Try']

def en_card(strategy):
    tr = en_text('strategies', strategy['id'])
    href = f'stratejiler/{strategy["slug"]}.html'
    title = e(tr['title'])
    credit = f'<p class="credit">{e(strategy["person"])}</p>' if strategy.get('person') else ''
    return (f'<article class="card" data-category="{strategy["category"]}"><div class="generated-card-cover">{card_art(strategy)}</div>'
            f'<div class="card-body"><p class="label">{CATEGORY_EN[strategy["category"]]} · {strategy["minutes"]} min</p>'
            f'<h3><a href="{href}" hreflang="tr">{title}</a></h3><p>{e(tr["summary"])}</p>{credit}'
            f'<a class="action" href="{href}" hreflang="tr" aria-label="Explore {title} (in Turkish)">Explore the strategy<span aria-hidden="true">↗</span></a></div></article>')

def en_home(strategies, articles):
    featured = [x for x in strategies if x['slug'] in EN_STRATEGIES][:3]
    stories = [a for a in articles if a['slug'] in EN_ARTICLES]
    for missing in [a['title'] for a in articles if a['slug'] not in EN_ARTICLES]:
        print(f'WARNING · story without a translation skipped on the English page: {missing}')
    first = featured[0]
    first_en = {**EN_STRATEGIES[first['slug']], **{k: v for k, v in en_text('strategies', first['id']).items() if k in ('title', 'summary')}}
    hero = (f'<a class="hero-figure strategy-preview" href="stratejiler/{first["slug"]}.html" hreflang="tr"><div class="strategy-sheet">'
            f'<p class="eyebrow">{CATEGORY_EN[first["category"]]} · {first["minutes"]} min</p><h2>{e(first_en["title"])}</h2>'
            f'<p>{e(first_en["summary"])}</p><span class="action">Explore the strategy <span aria-hidden="true">↗</span></span></div></a>')
    # Only topics that have strategies (an empty one would lead nowhere).
    present = {s['category'] for s in strategies}
    topics = ''.join(f'<a href="stratejiler.html?kategori={key}" hreflang="tr">{label}</a>' for key, label in CATEGORY_EN.items() if key in present)
    steps = ''.join(
        f'<li class="step"><details name="how"{" open" if n == 0 else ""}><summary><span class="num" aria-hidden="true">{n + 1:02}</span>{EN_STEP_NAMES[n]}</summary>'
        f'<div class="step-copy"><p>{e(text)}</p><a href="stratejiler/{first["slug"]}.html" hreflang="tr">Open the strategy →</a></div></details></li>'
        for n, text in enumerate(first_en.get('steps', [])))
    link = app_link()
    store = app_config()[0]
    promo = app_promo().replace('<div class="app-store-soon">', f'<a class="app-store-soon" href="{e(link["href"])}"{link_attrs(link)}>', 1)
    promo = promo.replace('<span class="soon-dot" aria-hidden="true"></span></div>', '<span class="soon-dot" aria-hidden="true"></span></a>', 1)
    for a, b in [('Moda Gir · iOS', 'Moda Gir · iOS'),
                 ('Biraz daha az gürültü.<br><em>Biraz daha sen.</em>', 'A little less noise.<br><em>A little more you.</em>'),
                 ('Sevdiğin stratejiler ve kendi odak alanın artık cebinde. Moda Gir uygulamasını iPhone’una indir.',
                  'Your favorite strategies and your own focus space, now in your pocket. Get the Taped In app on your iPhone.'),
                 ('<small>Şimdi indir</small>', '<small>Download now</small>'),
                 ('<strong>App Store’da</strong>', '<strong>on the App Store</strong>'),
                 ('alt="Moda Gir uygulama logosu"', 'alt="Moda Gir app icon"'),
                 ('Kendi moduna geç.', 'Switch into your mode.'),
                 ('id="uygulama"', 'id="app"')]:
        assert a in promo, a
        promo = promo.replace(a, b, 1)
    cards = ''.join(quote_card(a, n, 'en') for n, a in enumerate(stories, 1))
    body = f"""<section class="hero-stage" aria-labelledby="hero-title"><div class="wrap hero-grid">
<div class="hero-copy"><p class="eyebrow issue">Moda Gir · the science of focus</p>
<h1 id="hero-title">Small ideas. <em>Real experiments.</em></h1>
<p>Explore peer-reviewed research on focus in short reads. Pick one method, adapt it to your life and try it today with one small step.</p>
<div class="hero-actions"><a class="action button" href="stratejiler.html" hreflang="tr">Explore strategies<span aria-hidden="true">→</span></a><a class="action under" href="#how-it-works">How it works</a></div>
</div>
{hero}
<div data-tape-home hidden></div>
</div></section>
<div class="topic-band"><div class="wrap"><strong>Explore by topic</strong>
<div class="topic-links">{topics}</div></div></div>
<section class="section dark featured"><div class="wrap"><p class="eyebrow">Editor’s picks</p><div class="section-head"><h2>Featured strategies</h2><a class="action under" href="stratejiler.html" hreflang="tr">See all strategies<span aria-hidden="true">→</span></a></div><div class="cards">{''.join(en_card(x) for x in featured)}</div><p class="en-note">The full strategy library and the stories are in Turkish.</p></div></section>
<section class="section paper" id="ozgun-icerikler"><div class="wrap"><div class="page-intro"><p class="eyebrow" id="stories">From the founder’s selection · Original stories</p><h2>Real names,<br>real stories.</h2><p>Real focus stories and everyday strategies that our founder gathered directly from accomplished people by email. Quotes are translated from Turkish.</p></div><div class="quote-list">{cards}</div></div></section>
<section class="section paper how" id="how-it-works"><div class="wrap how-layout">
<div class="how-intro"><p class="eyebrow">How it works</p><h2>Put an idea <em>into action.</em></h2><p>See the four steps through {e(first_en["title"])}.</p>{web.how_compare("en")}</div><ol class="steps">{steps}</ol>
</div></section>
<section class="manifesto" id="manifesto" aria-label="Manifesto"><div class="wrap manifesto-inner"><p class="eyebrow">Manifesto</p><blockquote>“There’s plenty of advice about focus. We tell you what the research shows, <em>and what it doesn’t</em>.”</blockquote>
</div></section>
<section class="newsletter" id="newsletter" aria-labelledby="newsletter-title">
  <div class="wrap newsletter-grid">
    <div>
      <p class="eyebrow">Moda Gir newsletter</p>
      <h2 id="newsletter-title">One person,<br> <span>one method, every week.</span></h2>
      <p>We’ll email you one person’s approach, a small step you can try and a link to read more.</p>
      <form class="newsletter-form" method="post" data-newsletter-form novalidate
        data-msg-invalid="Please enter a valid email address." data-msg-consent="Please tick the consent box to subscribe." data-msg-ok="Subscribed, thank you!"
        data-msg-mail="Your email app has opened with your request ready. Tap Send and your subscription request will reach us."
        data-msg-error="We couldn’t complete your subscription right now. Please try again in a moment."
        data-mail-subject="[Moda Gir] Newsletter subscription" data-mail-body="I’d like to subscribe to the Moda Gir newsletter:">
        <label for="newsletter-email">Your email address</label>
        <div><input id="newsletter-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required><button class="action button" type="submit">Subscribe <span aria-hidden="true">→</span></button></div>
        <input type="hidden" name="embed" value="1">
        <label class="newsletter-consent"><input type="checkbox" name="consent" value="1"><span>I consent to my email address being processed to receive the Moda Gir newsletter and stored in Google Sheets (Google LLC, USA), and therefore transferred abroad, as described in the <a href="en/privacy.html#international-transfers">Privacy Policy</a>.</span></label>
        <small>The newsletter sends content only. You can unsubscribe at any time.</small>
      </form>
      <p class="newsletter-status" data-newsletter-status role="status" aria-live="polite" tabindex="-1" hidden></p>
    </div>
  </div>
</section>
{promo}"""
    body = add_hero_badge(body, 'en')
    return web.page('en', 'Moda Gir · The Science of Focus', 'Learn what peer-reviewed research says about focus, in short reads with their sources; adapt one method to your life and try it today.',
                    body, current='en.html', alternate='index.html')

# ---------------------------------------------------------------- contact pages (iletisim.html, en/contact.html)
CONTACT = {
    'tr': {
        'title': 'İletişim ve Destek · Moda Gir', 'eyebrow': 'Moda Gir · İletişim', 'h1': 'İletişim',
        'intro': 'Moda Gir hakkında soruların, iş birliği önerilerin veya kendi odaklanma hikâyeni paylaşmak için bize ulaşabilirsin.',
        'card_label': 'Destek & röportaj', 'card_title': 'Doğrudan yaz',
        'card_text': 'Soruların, iş birliği önerilerin ve röportaj talepleri için:', 'copy': 'Kopyala', 'copied': 'Kopyalandı ✓',
        'copy_label': 'E-posta adresini kopyala', 'follow': 'Bizi takip et',
        'form_title': 'Hızlı iletişim formu', 'name': 'Adın', 'email': 'E-posta adresin', 'topic': 'Konu', 'topic_pick': 'Bir konu seç',
        'topics': ['Genel soru', 'İş birliği önerisi', 'Odaklanma hikâyem / röportaj', 'Destek / hata bildirimi'],
        'message': 'Mesajın', 'message_ph': 'Bize ne anlatmak istersin?', 'send': 'Gönder',
        'privacy': 'Gönderdiğin bilgileri yalnızca sana yanıt vermek için kullanırız.',
        'err_name': 'Lütfen adını yaz.', 'err_email': 'Lütfen geçerli bir e-posta adresi yaz.',
        'err_topic': 'Lütfen bir konu seç.', 'err_message': 'Lütfen en az 10 karakterlik bir mesaj yaz.',
        'msg_sent': 'Mesajın bize ulaştı. Yanıtımız yazdığın e-posta adresine gelecek.',
        'msg_mail': 'E-posta uygulaman mesajın hazır şekilde açıldı. Orada Gönder’e dokunduğunda mesajın bize ulaşır.',
        'msg_error': 'Mesajın şu an gönderilemedi. Lütfen yeniden dene ya da doğrudan e-posta ile yaz.',
        'thanks': 'Teşekkürler!', 'again': 'Yeni mesaj yaz', 'path': 'iletisim.html', 'other': 'en/contact.html',
        'description': 'Moda Gir ile iletişime geç: sorular, iş birliği önerileri ve odaklanma hikâyeleri için.',
    },
    'en': {
        'title': 'Contact and Support · Moda Gir', 'eyebrow': 'Moda Gir · Contact', 'h1': 'Contact',
        'intro': 'Have a question about Moda Gir, an idea for working together, or a focus story of your own to share? Get in touch.',
        'card_label': 'Support & interviews', 'card_title': 'Write to us directly',
        'card_text': 'For questions, collaboration ideas and interview requests:', 'copy': 'Copy', 'copied': 'Copied ✓',
        'copy_label': 'Copy the email address', 'follow': 'Follow us',
        'form_title': 'Quick contact form', 'name': 'Your name', 'email': 'Your email address', 'topic': 'Topic', 'topic_pick': 'Choose a topic',
        'topics': ['General question', 'Collaboration idea', 'My focus story / interview', 'Support / bug report'],
        'message': 'Your message', 'message_ph': 'What would you like to tell us?', 'send': 'Send',
        'privacy': 'We only use what you send us to reply to you.',
        'err_name': 'Please enter your name.', 'err_email': 'Please enter a valid email address.',
        'err_topic': 'Please choose a topic.', 'err_message': 'Please write a message of at least 10 characters.',
        'msg_sent': 'Your message has reached us. Our reply will come to the email address you entered.',
        'msg_mail': 'Your email app has opened with your message ready. Tap Send there and it will reach us.',
        'msg_error': 'Your message couldn’t be sent right now. Please try again or write to us by email.',
        'thanks': 'Thank you!', 'again': 'Write another message', 'path': 'en/contact.html', 'other': 'iletisim.html',
        'description': 'Get in touch with Moda Gir: questions, collaboration ideas and focus stories.',
    },
}
SOCIAL_ICONS = {
    'instagram': '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none"/></svg>',
    'youtube': '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4" fill="currentColor"/><path d="M10 9v6l5-3z" style="fill:var(--yt-play,#fff)"/></svg>',
    'tiktok': '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M14.5 3h3c.3 2 1.6 3.4 3.5 3.6v3c-1.3 0-2.5-.4-3.5-1v6.2A5.7 5.7 0 1 1 11.8 9.1v3.1a2.7 2.7 0 1 0 2.7 2.7z"/></svg>',
}

def contact_page(lang):
    t = CONTACT[lang]
    email = app_config()[2]
    prefix = '../' if '/' in t['path'] else ''
    options = ''.join(f'<option>{e(x)}</option>' for x in t['topics'])
    social = ''.join(f'<a class="social-link" data-social="{key}" href="#" target="_blank" rel="noopener" hidden>{SOCIAL_ICONS[key]}<span>{label}</span></a>'
                     for key, label in (('instagram', 'Instagram'), ('youtube', 'YouTube'), ('tiktok', 'TikTok')))
    field_error = lambda name: f'<small class="field-error" data-error-for="{name}" id="{name}-hata" aria-live="polite"></small>'
    body = f"""<section class="about-hero contact-hero" aria-labelledby="contact-title"><div class="wrap page-read">
<p class="eyebrow">{t["eyebrow"]}</p><h1 id="contact-title">{t["h1"]}</h1><p>{e(t["intro"])}</p></div></section>
<section class="section paper contact-section"><div class="wrap page-read contact-grid">
<div class="contact-info">
<div class="contact-card"><p class="label">{t["card_label"]}</p><h2>{t["card_title"]}</h2><p>{t["card_text"]}</p>
<div class="contact-email"><a href="mailto:{email}">{email}</a><button type="button" class="copy-button" data-copy="{email}" data-copied="{t["copied"]}" aria-label="{t["copy_label"]}">{t["copy"]}</button></div></div>
<div class="contact-card" data-social-list hidden><p class="label">{t["follow"]}</p><div class="social-links">{social}</div></div>
</div>
<div class="contact-main">
<form class="contact-form" data-contact-form novalidate
 data-err-name="{e(t["err_name"])}" data-err-email="{e(t["err_email"])}" data-err-topic="{e(t["err_topic"])}" data-err-message="{e(t["err_message"])}"
 data-msg-sent="{e(t["msg_sent"])}" data-msg-mail="{e(t["msg_mail"])}" data-msg-error="{e(t["msg_error"])}">
<h2>{t["form_title"]}</h2>
<div class="field"><label for="contact-name">{t["name"]}</label><input id="contact-name" name="name" type="text" autocomplete="name" required aria-describedby="name-hata">{field_error('name')}</div>
<div class="field"><label for="contact-email">{t["email"]}</label><input id="contact-email" name="email" type="email" autocomplete="email" required aria-describedby="email-hata">{field_error('email')}</div>
<div class="field"><label for="contact-topic">{t["topic"]}</label><select id="contact-topic" name="topic" required aria-describedby="topic-hata"><option value="">{t["topic_pick"]}</option>{options}</select>{field_error('topic')}</div>
<div class="field"><label for="contact-message">{t["message"]}</label><textarea id="contact-message" name="message" rows="6" required placeholder="{e(t["message_ph"])}" aria-describedby="message-hata"></textarea>{field_error('message')}</div>
<button class="action button contact-submit" type="submit">{t["send"]} <span aria-hidden="true">→</span></button>
<p class="form-status" data-form-status role="alert"></p>
<small class="form-privacy">{t["privacy"]}</small>
</form>
<div class="contact-success" data-contact-success tabindex="-1" hidden><span class="success-mark" aria-hidden="true">✓</span>
<h2>{t["thanks"]}</h2><p data-success-text></p><button type="button" class="action under" data-contact-again>{t["again"]}</button></div>
</div>
</div></section>"""
    return web.page(lang, t['title'], t['description'], body, prefix=prefix, current=t['path'], alternate=t['other'])


# ---------------------------------------------------------------- web focus timer (odak.html, en/focus.html)
# The browser version of the app's "Emergency" button: assets/js/focus/timer.js + assets/css/focus.css. The digits and
# the share card are drawn by the same code as the app; both files are copied from app/src on every build.
SHARED_JS = ('segments.js', 'card-art.js', 'deck-controls.js', 'tape-music.js')

def sync_timer_js():
    dst = ROOT/'assets/js/focus'
    dst.mkdir(parents=True, exist_ok=True)
    for name in SHARED_JS:
        text = (ROOT/'app/src'/name).read_text(encoding='utf-8')
        (dst/name).write_text(f'// Copy of app/src/{name} (written by build-web-pages.py, do not edit).\n' + text, encoding='utf-8')
    for n in (1, 2, 3):  # the cassette's music: tape-music.js
        shutil.copyfile(ROOT/f'app/public/audio/tape-{n}.bin', ROOT/f'assets/audio/tape-{n}.mp3')
    css = (ROOT/'app/src/styles/deck-controls.css').read_text(encoding='utf-8')
    (ROOT/'assets/css/deck-controls.css').write_text('/* Copy of app/src/styles/deck-controls.css (written by build-web-pages.py, do not edit). */\n' + css, encoding='utf-8')

SIREN = ('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8v2.4M4.3 4.6 6 6.3M19.7 4.6 18 6.3M1.8 11.6h2.4M19.8 11.6h2.4"/>'
         '<path class="is-solid" d="M6.6 17v-4.6a5.4 5.4 0 0 1 10.8 0V17z"/><path d="M4.6 20.4h14.8"/></svg>')

TIMER_FOOTER = ('index.html', 'stratejiler.html', 'kategoriler.html', 'odak.html', 'en.html', 'en/strategies.html', 'en/focus.html')
TIMER_COPY = {
    'tr': {
        'path': 'odak.html', 'other': 'en/focus.html', 'title': 'Odak Sayacı: süre seçmeden hemen başla · Moda Gir',
        'description': 'Süre seçmeden tek dokunuşla başlayan, ileri sayan tam ekran dijital odak sayacı. Ücretsiz, üyeliksiz, tarayıcında çalışır.',
        'h1': 'Süre seçme. Hemen başla.', 'key': 'Acil Durum', 'key_small': 'Hemen odaklan', 'start': 'Başla', 'elapsed': 'Geçen süre',
        'hint': 'Telefonu uzağa bırak, önündeki işe geç.', 'finish': 'Bitir', 'full': 'Tam ekran',
        'ask': 'Bitiriyor musun?', 'ask_text': 'İşin bittiyse harika. Bitmediyse bu yalnızca erteleme refleksi olabilir.',
        'stay': 'Odakta Kal', 'leave': 'Evet, bitir',
        'done_text': 'Beklemeden başladın. En zor kısmı buydu.', 'save': 'Görseli indir', 'share': 'Paylaş', 'again': 'Yeniden başlat',
        'more': 'Sıradaki oturum için bir strateji seç', 'more_href': 'stratejiler.html',
        'noscript': 'Sayaç için tarayıcında JavaScript açık olmalı.', 'footer': 'Odak Sayacı', 'how': 'Sayaç nasıl çalışır?',
        'rows': [
            ('İleri sayar', 'Kaç dakika çalışacağına karar vermen gerekmez. Başlarsın, bitirdiğinde ne kadar sürdüğünü görürsün.'),
            ('Ekranda yalnızca süre kalır', 'Tam ekran yaptığında sekmeler gözünün önünden kalkar. Klavyede F tam ekranı açar, Esc bitirmeyi sorar.'),
            ('Sekmeyi kapatsan da sürer', 'Başlangıç saati yalnızca bu tarayıcıda saklanır. Sayfayı yeniden açtığında sayaç kaldığı yerden devam eder, en çok 8 saat sayar.'),
            ('Bitince kartın hazır', 'Süreni ve günün hangi saatlerinde odaklandığını gösteren görseli indirip paylaşabilirsin. Görsel senin cihazında çizilir, bize gönderilmez.'),
        ]},
    'en': {
        'path': 'en/focus.html', 'other': 'odak.html', 'title': 'Focus Timer: start now, no minutes to pick · Moda Gir',
        'description': 'A full-screen digital focus timer that counts up and starts in one tap, with no length to choose. Free, no account, runs in your browser.',
        'h1': 'Don’t pick a time. Just start.', 'key': 'Emergency', 'key_small': 'Focus now', 'start': 'Start', 'elapsed': 'Time passed',
        'hint': 'Put your phone out of reach and start what’s in front of you.', 'finish': 'Finish', 'full': 'Full screen',
        'ask': 'Finishing up?', 'ask_text': 'If you’re done, great. If not, this may just be the urge to put it off.',
        'stay': 'Stay Focused', 'leave': 'Yes, finish',
        'done_text': 'You started without waiting. That was the hardest part.', 'save': 'Download image', 'share': 'Share', 'again': 'Start again',
        'more': 'Choose a strategy for your next session', 'more_href': 'en/strategies.html',
        'noscript': 'The timer needs JavaScript turned on in your browser.', 'footer': 'Focus Timer', 'how': 'How the timer works',
        'rows': [
            ('It counts up', 'You don’t have to decide how long to work. Start, then see how long it took when you finish.'),
            ('Only the time stays on screen', 'In full screen, your tabs are out of sight. On a keyboard, F turns on full screen and Esc asks whether you want to finish.'),
            ('It keeps going if you close the tab', 'The start time is stored only in this browser. Open the page again and the timer picks up where it was, for up to 8 hours.'),
            ('Your card is ready at the end', 'Download and share a picture of your time and the hours of the day you focused. It is drawn on your device and never sent to us.'),
        ]},
}

def timer_key(c, tag, attrs, css):
    return f'<{tag} {attrs} class="{css}">{SIREN}<span><strong>{c["key"]}</strong><small>{c["key_small"]}</small></span></{tag}>'

def timer_page(lang):
    c = TIMER_COPY[lang]
    prefix = '../' * c['path'].count('/')
    rows = ''.join(f'<div><dt>{e(name)}</dt><dd>{e(text)}</dd></div>' for name, text in c['rows'])
    body = f'''
<section class="focus" data-focus aria-label="{c["footer"]}">
<h1 data-only="ready">{c["h1"]}</h1>
<div class="focus-face" data-digits></div><p class="focus-sr-only" role="timer" aria-label="{c["elapsed"]}" data-elapsed>00:00:00</p>
<div data-only="ready"><button type="button" class="focus-start" data-start disabled>{c["start"]}</button><noscript><p class="focus-hint">{c["noscript"]}</p></noscript></div>
<p class="focus-hint" data-only="running">{c["hint"]}</p>
<div class="focus-controls" data-only="running"><button type="button" data-finish>{c["finish"]}</button><button type="button" data-full>{c["full"]}</button></div>
<div class="focus-confirm" data-confirm role="alertdialog" aria-modal="true" aria-labelledby="focus-confirm-title" aria-describedby="focus-confirm-text" hidden>
<h2 id="focus-confirm-title">{c["ask"]}</h2><p id="focus-confirm-text">{c["ask_text"]}</p>
<button type="button" class="focus-primary" data-stay>{c["stay"]}</button><button type="button" class="focus-leave" data-leave>{c["leave"]}</button></div>
<div class="focus-result" data-only="done"><canvas width="1080" height="1920" data-card aria-hidden="true"></canvas>
<div><h2 tabindex="-1" data-result></h2><p>{c["done_text"]}</p>
<div class="focus-result-buttons"><button type="button" class="focus-primary" data-save>{c["save"]}</button><button type="button" class="focus-secondary" data-share hidden>{c["share"]}</button><button type="button" class="focus-secondary" data-again>{c["again"]}</button></div>
<a class="focus-result-link" href="{prefix}{c["more_href"]}">{c["more"]}</a></div></div>
</section>
<section class="section paper focus-how"><div class="wrap"><h2>{c["how"]}</h2><dl>{rows}</dl></div></section>'''
    html = web.page(lang, c['title'], c['description'], body, prefix=prefix, current=c['path'], alternate=c['other'],
                    body_class='focus-page')
    html = html.replace('<body class="focus-page">', '<body class="focus-page" data-focus-state="ready">', 1)
    return html.replace('</head>', f'<link rel="stylesheet" href="{prefix}assets/css/focus.css">'
                        f'<script type="module" src="{prefix}assets/js/focus/timer.js"></script></head>', 1)

def add_hero_timer(html, lang):
    '''The home page's first button on phones: the red "Acil Durum" (on computers it sits in the top menu; focus.css hides this one).'''
    c = TIMER_COPY[lang]
    html = re.sub(r'<a [^>]*class="hero-emergency"[\s\S]*?</a>', '', html)
    key = timer_key(c, 'a', f'href="{c["path"]}"', 'hero-emergency')
    html = html.replace('<div class="hero-actions">', '<div class="hero-actions">' + key, 1)
    if 'assets/css/focus.css' not in html:
        html = html.replace('</head>', '<link rel="stylesheet" href="assets/css/focus.css"></head>', 1)
    return html

# ---------------------------------------------------------------- privacy and cookie policy (gizlilik.html, en/privacy.html)
# The app section is read from the app's own policy (app/src/app-info.js PRIVACY_POLICY), so the
# two texts never drift apart. The "Web Sitesi ve Çerez Tercihleri" section applies only to modagir.app.
PRIVACY_UPDATED = {'tr': '12 Aralık 2026', 'en': '12 December 2026', 'es': '13 de diciembre de 2026'}
TERMS_UPDATED = {'tr': '21 Kasım 2026', 'en': '21 November 2026'}  # the terms of use are updated separately
CONTROLLER = {'place_tr': 'Adapazarı / Sakarya, Türkiye', 'place_en': 'Adapazarı, Sakarya, Türkiye', 'place_es': 'Adapazarı, Sakarya, Turquía'}

PRIVACY = {
    'tr': {
        'title': 'Gizlilik Politikası ve KVKK Aydınlatma Metni · Moda Gir', 'h1': 'Gizlilik Politikası ve KVKK Aydınlatma Metni',
        'eyebrow': 'Moda Gir · Gizlilik', 'updated': 'Son güncelleme',
        'intro': 'Moda Gir iOS uygulamasının ve modagir.app web sitesinin kişisel verilere nasıl yaklaştığı; 6698 sayılı Kişisel Verilerin Korunması Kanunu’nun (KVKK) 10. maddesi kapsamındaki aydınlatma metni.',
        'controller_title': 'Veri sorumlusu',
        'controller': 'KVKK kapsamında veri sorumlusu Moda Gir’dir. Adres: {place}. E-posta: {email}.',
        'summary_title': 'Kısaca',
        'summary': 'Moda Gir iOS uygulaması hesap istemez ve kimliğini içeren hiçbir veri toplamaz; yalnızca yeni strateji bildirimlerini açarsan rastgele bir bildirim anahtarı kullanılır. modagir.app web sitesinde yalnızca aşağıdaki tabloda yazan sınırlı veriler, yazan amaçlarla işlenir. Sitede çerez kullanılmaz; reklam gösterilmez ve veriler satılmaz.',
        'web_title': 'Web Sitesi ve Çerez Tercihleri', 'web_id': 'web-ve-cerezler',
        'web_items': [
            ('Umami Analytics (yalnızca onayla)', 'Yalnızca sayfanın altındaki çerez bildiriminde “Kabul Et”e basarsan, siteyi geliştirmek için Umami Analytics ile anonim ziyaret istatistiği tutulur. Umami çerez kullanmaz ve seni tanıyan bir profil oluşturmaz: ziyaret edilen sayfa, yönlendiren site, tarayıcı, işletim sistemi, cihaz türü, ekran boyutu, dil ve ülke gibi toplu bilgiler kaydedilir; IP adresin saklanmaz.'),
            ('Reddedersen', '“Reddet”e basarsan ya da hiçbir seçim yapmazsan Umami yüklenmez ve hiçbir ölçüm isteği gönderilmez. Siteyi kullanmak için onay vermen gerekmez.'),
            ('Tercihini değiştirmek', 'Seçimin yalnızca bu tarayıcıda saklanır. Dilediğin zaman sayfanın altındaki “Çerez Tercihleri” bağlantısıyla ya da aşağıdaki düğmeyle değiştirebilir, verdiğin onayı geri alabilirsin.'),
            ('Yazı tipleri ve bağlantılar', 'Yazı tipleri ve tüm site dosyaları modagir.app’ten sunulur; sayfaları açtığında üçüncü taraf bir sunucuya istek gönderilmez. Sosyal medya ikonları yalnızca bağlantıdır; tıklamadıkça Instagram, YouTube ya da TikTok’a veri gitmez.'),
        ],
        'button': 'Çerez tercihlerimi değiştir',
        'data_title': 'İşlenen kişisel veriler, amaç ve hukuki sebep', 'data_id': 'kvkk',
        'data_head': ('Süreç', 'Veri', 'Amaç', 'Hukuki sebep', 'Aktarılan taraf', 'Saklama süresi'),
        'data_rows': [
            ('Bülten aboneliği', 'E-posta adresi; aboneliğin geldiği sayfa ve dil', 'Moda Gir bültenini göndermek', 'Açık rıza (KVKK md. 5/1)', 'Google LLC (Google E-Tablolar, ABD)', 'Abonelikten çıkana ya da açık rızanı geri alana kadar'),
            ('Ziyaret istatistiği', 'Kişiyi tanımlamayan toplu kullanım bilgisi (sayfa, yönlendiren site, tarayıcı, cihaz türü, dil, ülke)', 'Siteyi geliştirmek', 'Açık rıza (KVKK md. 5/1)', 'Umami Software, Inc. (Umami Cloud, ABD)', 'Toplu ve anonim olarak tutulur'),
            ('İletişim', 'Ad, e-posta adresi, mesaj içeriği', 'Soru ve talepleri yanıtlamak', 'Bir hakkın tesisi ve meşru menfaat (KVKK md. 5/2-e, f)', 'Porkbun LLC (e-posta yönlendirme, ABD); Google LLC (Gmail, ABD)', 'Talebin sonuçlanmasından itibaren 1 yıl'),
            ('Yeni strateji bildirimleri (iOS uygulaması, açarsan)', 'Rastgele bildirim anahtarı, seçilen dil', 'Yeni strateji eklendiğinde bildirim göndermek', 'Açık rıza (KVKK md. 5/1)', 'Google LLC (Firebase Cloud Messaging, ABD); Apple Inc. (ABD)', 'Bildirimleri kapatana kadar'),
            ('Siteyi barındırma', 'IP adresi, tarayıcı bilgisi, istek zamanı (sunucu kayıtları)', 'Siteyi güvenli ve kesintisiz sunmak', 'Meşru menfaat (KVKK md. 5/2-f)', 'Google LLC (Firebase Hosting, ABD)', 'Barındırma sağlayıcısının kayıt süreleri boyunca'),
        ],
        'method': 'Veriler; bülten ve iletişim formlarına senin yazmanla ve siteyi ziyaret ettiğinde otomatik yollarla elektronik ortamda toplanır.',
        'transfer_title': 'Yurt dışına aktarım',
        'transfer': 'Moda Gir’in kullandığı aşağıdaki hizmet sağlayıcıların sunucuları Türkiye dışında bulunur. Bu nedenle kişisel verilerin, yalnızca tabloda yazan amaçlarla sınırlı olarak yurt dışına aktarılır. Bülten ve ziyaret istatistiği için aktarım, bülten kutusundaki onay kutusunda ve çerez bildiriminde verdiğin açık rızaya (KVKK md. 9) dayanır; rızanı istediğin an geri alabilirsin, geri aldığında ilgili aktarım durur. Siteyi barındırma ve iletişim e-postaları için aktarım, hizmetin sunulması ve talebinin yanıtlanması için gereklidir.',
        'transfer_head': ('Alıcı', 'Ülke', 'Hizmet', 'Aktarılan veri', 'Dayanak'),
        'transfer_rows': [
            ('Google LLC', 'ABD', 'Google E-Tablolar · bülten listesi', 'E-posta adresi; aboneliğin geldiği sayfa ve dil', 'Açık rıza (bülten onay kutusu)'),
            ('Umami Software, Inc.', 'ABD', 'Umami Cloud · ziyaret istatistiği', 'Kişiyi tanımlamayan kullanım bilgisi', 'Açık rıza (çerez bildiriminde “Kabul Et”)'),
            ('Google LLC; Apple Inc.', 'ABD', 'Firebase Cloud Messaging ve Apple bildirim hizmeti · yeni strateji bildirimleri', 'Rastgele bildirim anahtarı, seçilen dil', 'Açık rıza (uygulamada bildirimi açman)'),
            ('Google LLC', 'ABD', 'Firebase Hosting · sitenin barındırılması', 'IP adresi, tarayıcı bilgisi, istek zamanı', 'Hizmetin sunulması'),
            ('Porkbun LLC', 'ABD', 'Alan adı ve iletisim@modagir.app e-posta yönlendirmesi', 'Ad, e-posta adresi, mesaj içeriği', 'Talebin yanıtlanması'),
            ('Google LLC', 'ABD', 'Gmail · iletisim@modagir.app’e gelen e-postaların posta kutusu', 'Ad, e-posta adresi, mesaj içeriği', 'Talebin yanıtlanması'),
        ],
        'rights_title': 'KVKK md. 11 kapsamındaki hakların',
        'rights': ['Kişisel verilerinin işlenip işlenmediğini öğrenme', 'İşlenmişse buna ilişkin bilgi talep etme', 'İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme', 'Yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme', 'Eksik veya yanlış işlenmişse düzeltilmesini isteme', 'KVKK md. 7 şartları çerçevesinde silinmesini veya yok edilmesini isteme', 'Düzeltme ve silme işlemlerinin aktarıldığı üçüncü kişilere bildirilmesini isteme', 'Münhasıran otomatik sistemlerle analiz edilmesi sonucu aleyhine bir sonuç çıkmasına itiraz etme', 'Kanuna aykırı işleme sebebiyle zarara uğrarsan zararın giderilmesini talep etme'],
        'apply': 'Başvurularını {email} adresine yazabilirsin. Talebin en geç 30 gün içinde ücretsiz olarak sonuçlandırılır. Yanıttan memnun kalmazsan Kişisel Verileri Koruma Kurulu’na şikâyette bulunabilirsin.',
        'tech_title': 'Kullanılan teknolojiler (çerez politikası)', 'tech_id': 'cerezler',
        'tech_note': 'modagir.app tarayıcına çerez yazmaz. Aşağıdakiler, sitenin kullandığı yerel depolama kayıtları ve hizmetlerdir.',
        'tech_head': ('Ad', 'Tür', 'Amaç', 'Süre', 'Taraf'),
        'tech_rows': [
            ('modagir:cerez-izni', 'Yerel depolama · zorunlu', 'Çerez tercihini (kabul / ret) hatırlamak', 'Sen silene kadar', 'Moda Gir'),
            ('umami.disabled', 'Yerel depolama · zorunlu', 'Ret verildiğinde ölçümü kapalı tutmak', 'Sen silene kadar', 'Moda Gir'),
            ('modagir:odak', 'Yerel depolama · zorunlu', 'Odak sayacını sayfa yenilense de sürdürmek (yalnızca başlangıç saati)', 'Sayacı bitirene kadar', 'Moda Gir'),
            ('Umami Analytics', 'Analiz · yalnızca onayla', 'Anonim ziyaret istatistiği', 'Çerez kullanmaz', 'Umami Software'),
            ('Sunucu kayıtları', 'Barındırma · zorunlu', 'Siteyi güvenle sunmak', 'Sağlayıcı süreleri', 'Google (Firebase Hosting)'),
        ],
        'app_title': 'Mobil uygulama (iOS)', 'contact_title': 'İletişim', 'contact_text': 'Sorular, başvurular ve silme talepleri için:',
        'path': 'gizlilik.html', 'other': 'en/privacy.html',
        'description': 'Moda Gir gizlilik politikası ve KVKK aydınlatma metni: uygulamada veri toplanmaz; web sitesinde yalnızca onayla anonim istatistik ve bülten e-postası.',
    },
    'en': {
        'title': 'Privacy Policy · Moda Gir', 'h1': 'Privacy Policy',
        'eyebrow': 'Moda Gir · Privacy', 'updated': 'Last updated',
        'intro': 'How the Moda Gir iOS app and the modagir.app website handle personal data, including the information required by the Turkish Personal Data Protection Law (KVKK) and the GDPR.',
        'controller_title': 'Data controller',
        'controller': 'The data controller is Taped In ({tr_name}). Address: {place}. Email: {email}.',
        'summary_title': 'In short',
        'summary': 'The Moda Gir iOS app needs no account and collects nothing that identifies you; only if you turn on new strategy notifications is a random notification token used. On the modagir.app website only the limited data in the table below is processed, for the purposes stated. The site sets no cookies, shows no ads and sells no data.',
        'web_title': 'Website and Cookie Preferences', 'web_id': 'website-and-cookies',
        'web_items': [
            ('Umami Analytics (only with your consent)', 'Only if you choose “Accept” in the cookie notice at the bottom of the page do we use Umami Analytics to keep anonymous visit statistics and improve the site. Umami uses no cookies and builds no profile of you: it records aggregate information such as the page visited, referring site, browser, operating system, device type, screen size, language and country; your IP address is not stored.'),
            ('If you decline', 'If you choose “Decline”, or make no choice at all, Umami is not loaded and no measurement request is sent. You do not need to consent to use the site.'),
            ('Changing your choice', 'Your choice is stored only in this browser. You can change it or withdraw your consent at any time with the “Cookie preferences” link at the bottom of the page or the button below.'),
            ('Fonts and links', 'Fonts and all site files are served from modagir.app; opening a page sends no request to a third-party server. The social media icons are plain links; no data goes to Instagram, YouTube or TikTok unless you click them.'),
        ],
        'button': 'Change my cookie preferences',
        'data_title': 'Personal data we process, purposes and legal bases', 'data_id': 'personal-data',
        'data_head': ('Activity', 'Data', 'Purpose', 'Legal basis', 'Recipient', 'Retention'),
        'data_rows': [
            ('Newsletter', 'Email address; page and language of the sign-up', 'Sending the Moda Gir newsletter', 'Consent (GDPR Art. 6(1)(a); KVKK Art. 5/1)', 'Google LLC (Google Sheets, USA)', 'Until you unsubscribe or withdraw consent'),
            ('Visit statistics', 'Aggregate usage data that does not identify you (page, referrer, browser, device type, language, country)', 'Improving the site', 'Consent (GDPR Art. 6(1)(a); KVKK Art. 5/1)', 'Umami Software, Inc. (Umami Cloud, USA)', 'Kept in aggregate, anonymous form'),
            ('Contact', 'Name, email address, message', 'Answering your questions and requests', 'Legitimate interest (GDPR Art. 6(1)(f); KVKK Art. 5/2-e, f)', 'Porkbun LLC (email forwarding, USA); Google LLC (Gmail, USA)', '1 year after your request is resolved'),
            ('New strategy notifications (iOS app, if turned on)', 'Random notification token, chosen language', 'Notifying you when a strategy is added', 'Consent (GDPR Art. 6(1)(a); KVKK Art. 5/1)', 'Google LLC (Firebase Cloud Messaging, USA); Apple Inc. (USA)', 'Until you turn the notifications off'),
            ('Hosting', 'IP address, browser information, request time (server logs)', 'Serving the site securely and reliably', 'Legitimate interest (GDPR Art. 6(1)(f); KVKK Art. 5/2-f)', 'Google LLC (Firebase Hosting, USA)', 'For the hosting provider’s log retention period'),
        ],
        'method': 'Data is collected electronically when you fill in the newsletter or contact forms, and automatically when you visit the site.',
        'transfer_title': 'International transfers',
        'transfer': 'The servers of the service providers below are located outside Türkiye, so your personal data is transferred abroad, limited to the purposes in the table. For the newsletter and visit statistics the transfer is based on the consent you give in the newsletter consent box and the cookie notice (KVKK Art. 9; GDPR Art. 49(1)(a) where applicable); you can withdraw it at any time and the transfer then stops. Transfers for hosting the site and for contact emails are necessary to provide the service and answer your request.',
        'transfer_head': ('Recipient', 'Country', 'Service', 'Data transferred', 'Basis'),
        'transfer_rows': [
            ('Google LLC', 'USA', 'Google Sheets · newsletter list', 'Email address; page and language of the sign-up', 'Consent (newsletter consent box)'),
            ('Umami Software, Inc.', 'USA', 'Umami Cloud · visit statistics', 'Usage data that does not identify you', 'Consent (“Accept” in the cookie notice)'),
            ('Google LLC; Apple Inc.', 'USA', 'Firebase Cloud Messaging and Apple push service · new strategy notifications', 'Random notification token, chosen language', 'Consent (turning notifications on in the app)'),
            ('Google LLC', 'USA', 'Firebase Hosting · hosting the site', 'IP address, browser information, request time', 'Providing the service'),
            ('Porkbun LLC', 'USA', 'Domain and iletisim@modagir.app email forwarding', 'Name, email address, message', 'Answering your request'),
            ('Google LLC', 'USA', 'Gmail · mailbox receiving iletisim@modagir.app emails', 'Name, email address, message', 'Answering your request'),
        ],
        'rights_title': 'Your rights',
        'rights': ['Access the personal data we hold about you', 'Have inaccurate or incomplete data corrected', 'Have your data erased', 'Restrict or object to processing', 'Withdraw your consent at any time, without affecting earlier processing', 'Receive your data in a portable format', 'Learn who your data has been transferred to', 'Lodge a complaint with a supervisory authority (in Türkiye: the Personal Data Protection Board; in the EU: your local data protection authority)'],
        'apply': 'Send requests to {email}. We respond free of charge within 30 days at the latest.',
        'tech_title': 'Technologies we use (cookie policy)', 'tech_id': 'cookies',
        'tech_note': 'modagir.app sets no cookies. These are the local storage entries and services the site uses.',
        'tech_head': ('Name', 'Type', 'Purpose', 'Duration', 'Provider'),
        'tech_rows': [
            ('modagir:cerez-izni', 'Local storage · necessary', 'Remembering your cookie choice (accept / decline)', 'Until you clear it', 'Moda Gir'),
            ('umami.disabled', 'Local storage · necessary', 'Keeping measurement off after you decline', 'Until you clear it', 'Moda Gir'),
            ('modagir:odak', 'Local storage · necessary', 'Keeping the focus timer running after a reload (start time only)', 'Until you finish the timer', 'Moda Gir'),
            ('Umami Analytics', 'Analytics · consent only', 'Anonymous visit statistics', 'Uses no cookies', 'Umami Software'),
            ('Server logs', 'Hosting · necessary', 'Serving the site securely', 'Provider retention', 'Google (Firebase Hosting)'),
        ],
        'app_title': 'Mobile app (iOS)', 'contact_title': 'Contact', 'contact_text': 'For questions, requests and deletion:',
        'path': 'en/privacy.html', 'other': 'gizlilik.html',
        'description': 'Moda Gir privacy policy: no data collection in the app; on the website, anonymous statistics only with consent and newsletter emails.',
    },
}

PRIVACY_EN_APP = [
    ('Summary', 'The Moda Gir iOS app does not ask for an account, login or sign-up. It shows no ads and uses no analytics or tracking tools. The only information that leaves your device is the notification token used if you turn on new strategy notifications; it does not identify you.'),
    ('What stays on your device', 'Your worksheet notes, focus session history and preferences (e.g. sound, Do Not Disturb setting) are stored only on your device. They are never sent to a server or shared with third parties. Deleting the app removes them permanently.'),
    ('Permissions', 'The notification permission is used only to tell you when a focus session ends and, if you turn them on, to show your daily reminder or new strategy notifications. “Add to calendar” opens your device’s own calendar screen or a calendar file; Moda Gir does not read your calendar.'),
    ('New strategy notifications', 'These notifications are off by default. If you turn them on, a random notification token created for your device and your chosen language are shared with Google Firebase Cloud Messaging and Apple so the notification can be delivered. Your name, email, notes and focus history are never sent, and the token is not used for ads or tracking. Turning them off deletes the token.'),
    ('Content updates', "To get new strategies and stories without waiting for an App Store update, the app occasionally downloads content files from modagir.app. These requests carry no account, identity or notes from your device; as with any web request, the site's hosting provider (Google Firebase Hosting) keeps the IP address and request time in short-lived server logs."),
    ('Feedback', 'When you send feedback, your message opens ready in your email app; it reaches us only if you tap Send. We use these emails only to reply and to improve the app.'),
    ('Children', 'Moda Gir is not directed at children and does not knowingly collect personal data from anyone.'),
]

def app_privacy_keys():
    """The app's privacy policy as English text keys (app/src/app-info.js PRIVACY_POLICY), minus the website part."""
    text = (ROOT/'app/src/app-info.js').read_text(encoding='utf-8')
    block = text[text.index('export const PRIVACY_POLICY'):]
    block = block[:block.index('];')]
    # Each entry is [t("Title"), t("Text")]; the contact entry with {email} is written by the page itself.
    pairs = re.findall(r'\[t\("((?:[^"\\]|\\.)+)"\), t\("((?:[^"\\]|\\.)+)"\)\]', block)
    if len(pairs) < 4:
        raise SystemExit('could not read PRIVACY_POLICY in app/src/app-info.js')
    return [(t, b) for t, b in pairs if not t.startswith('Website')]

def locale_texts(lang):
    """English key → text map of app/src/locales/<lang>.js (one entry per line)."""
    path = ROOT/f'app/src/locales/{lang}.js'
    return dict(re.findall(r'^  "((?:[^"\\]|\\.)+)": "((?:[^"\\]|\\.)*)",?$', path.read_text(encoding='utf-8'), re.M))

def translated_privacy_items(lang):
    """The app's privacy text in Turkish or Spanish, from the app's own locale file: one source."""
    words = locale_texts(lang)
    items = app_privacy_keys()
    missing = [x[:40] for pair in items for x in pair if x not in words]
    if missing:
        raise SystemExit(f'app/src/locales/{lang}.js: privacy text not translated: {missing}')
    return [(words[a], words[b]) for a, b in items]

def app_privacy_items():
    return translated_privacy_items('tr')

# ---------------------------------------------------------------- Spanish (es/privacidad.html, es/contacto.html)
# For the privacy / support links on the Spanish App Store page and in the app; the site itself is not in Spanish,
# so there is no menu. site.js is not loaded: the cookie notice and visit statistics never run on these pages.
PRIVACY['es'] = {
    'title': 'Política de privacidad · Taped In', 'h1': 'Política de privacidad',
    'eyebrow': 'Taped In · Privacidad', 'updated': 'Última actualización',
    'intro': 'Cómo tratan los datos personales la app Taped In para iOS y el sitio modagir.app, incluida la información que exigen la ley turca de protección de datos personales (KVKK) y el RGPD.',
    'controller_title': 'Responsable de los datos',
    'controller': 'El responsable de los datos es Taped In ({tr_name}). Dirección: {place}. Correo: {email}.',
    'summary_title': 'En resumen',
    'summary': 'La app Taped In no necesita cuenta y no recopila nada que te identifique; solo si activas los avisos de nuevas estrategias se usa una clave de notificaciones aleatoria. En el sitio modagir.app solo se tratan los datos limitados de la tabla de abajo, con los fines indicados. El sitio no usa cookies, no muestra anuncios y no vende datos.',
    'web_title': 'Sitio web y preferencias de cookies', 'web_id': 'sitio-web-y-cookies',
    'web_items': [
        ('Umami Analytics (solo con tu consentimiento)', 'Solo si eliges “Accept” (Aceptar) en el aviso de cookies de las páginas en inglés o “Kabul Et” en las páginas en turco usamos Umami Analytics para tener estadísticas de visitas anónimas y mejorar el sitio. Umami no usa cookies ni crea un perfil tuyo: registra información agregada, como la página visitada, el sitio de procedencia, el navegador, el sistema operativo, el tipo de dispositivo, el tamaño de pantalla, el idioma y el país; tu dirección IP no se guarda. En las páginas en español no se carga.'),
        ('Si lo rechazas', 'Si rechazas o no eliges nada, Umami no se carga y no se envía ninguna solicitud de medición. No necesitas dar tu consentimiento para usar el sitio.'),
        ('Cambiar tu elección', 'Tu elección se guarda solo en este navegador. Puedes cambiarla o retirar tu consentimiento en cualquier momento con el enlace “Cookie preferences” al pie de las páginas en inglés.'),
        ('Fuentes y enlaces', 'Las fuentes y todos los archivos del sitio se sirven desde modagir.app; abrir una página no envía solicitudes a servidores de terceros. Los iconos de redes sociales son enlaces simples: no se envían datos a Instagram, YouTube ni TikTok si no los tocas.'),
    ],
    'data_title': 'Datos personales que tratamos, fines y bases legales', 'data_id': 'datos-personales',
    'data_head': ('Actividad', 'Datos', 'Fin', 'Base legal', 'Destinatario', 'Conservación'),
    'data_rows': [
        ('Boletín', 'Correo electrónico; página e idioma del registro', 'Enviar el boletín de Moda Gir', 'Consentimiento (RGPD art. 6.1.a; KVKK art. 5/1)', 'Google LLC (Google Sheets, EE. UU.)', 'Hasta que te des de baja o retires el consentimiento'),
        ('Estadísticas de visitas', 'Datos de uso agregados que no te identifican (página, procedencia, navegador, tipo de dispositivo, idioma, país)', 'Mejorar el sitio', 'Consentimiento (RGPD art. 6.1.a; KVKK art. 5/1)', 'Umami Software, Inc. (Umami Cloud, EE. UU.)', 'Se conservan de forma agregada y anónima'),
        ('Contacto', 'Nombre, correo electrónico, mensaje', 'Responder a tus preguntas y solicitudes', 'Interés legítimo (RGPD art. 6.1.f; KVKK art. 5/2-e, f)', 'Porkbun LLC (reenvío de correo, EE. UU.); Google LLC (Gmail, EE. UU.)', '1 año después de resolver tu solicitud'),
        ('Avisos de nuevas estrategias (app para iOS, si los activas)', 'Clave de notificaciones aleatoria, idioma elegido', 'Avisarte cuando se añade una estrategia', 'Consentimiento (RGPD art. 6.1.a; KVKK art. 5/1)', 'Google LLC (Firebase Cloud Messaging, EE. UU.); Apple Inc. (EE. UU.)', 'Hasta que desactives los avisos'),
        ('Alojamiento', 'Dirección IP, información del navegador, hora de la solicitud (registros del servidor)', 'Servir el sitio de forma segura y fiable', 'Interés legítimo (RGPD art. 6.1.f; KVKK art. 5/2-f)', 'Google LLC (Firebase Hosting, EE. UU.)', 'Durante el plazo de conservación de registros del proveedor'),
    ],
    'method': 'Los datos se recogen por medios electrónicos cuando rellenas los formularios del boletín o de contacto, y de forma automática cuando visitas el sitio.',
    'transfer_title': 'Transferencias internacionales', 'transfer_id': 'transferencias-internacionales',
    'transfer': 'Los servidores de los proveedores de abajo están fuera de Turquía, así que tus datos personales se transfieren al extranjero, limitados a los fines de la tabla. Para el boletín y las estadísticas de visitas, la transferencia se basa en el consentimiento que das en la casilla del boletín y en el aviso de cookies (KVKK art. 9; RGPD art. 49.1.a cuando corresponda); puedes retirarlo en cualquier momento y la transferencia se detiene. Las transferencias para alojar el sitio y para los correos de contacto son necesarias para prestar el servicio y responder a tu solicitud.',
    'transfer_head': ('Destinatario', 'País', 'Servicio', 'Datos transferidos', 'Base'),
    'transfer_rows': [
        ('Google LLC', 'EE. UU.', 'Google Sheets · lista del boletín', 'Correo electrónico; página e idioma del registro', 'Consentimiento (casilla del boletín)'),
        ('Umami Software, Inc.', 'EE. UU.', 'Umami Cloud · estadísticas de visitas', 'Datos de uso que no te identifican', 'Consentimiento (aceptar el aviso de cookies)'),
        ('Google LLC; Apple Inc.', 'EE. UU.', 'Firebase Cloud Messaging y servicio de notificaciones de Apple · avisos de nuevas estrategias', 'Clave de notificaciones aleatoria, idioma elegido', 'Consentimiento (activar los avisos en la app)'),
        ('Google LLC', 'EE. UU.', 'Firebase Hosting · alojamiento del sitio', 'Dirección IP, información del navegador, hora de la solicitud', 'Prestación del servicio'),
        ('Porkbun LLC', 'EE. UU.', 'Dominio y reenvío de correo de iletisim@modagir.app', 'Nombre, correo electrónico, mensaje', 'Responder a tu solicitud'),
        ('Google LLC', 'EE. UU.', 'Gmail · buzón que recibe los correos de iletisim@modagir.app', 'Nombre, correo electrónico, mensaje', 'Responder a tu solicitud'),
    ],
    'rights_title': 'Tus derechos',
    'rights': ['Acceder a los datos personales que tenemos sobre ti', 'Pedir que se corrijan los datos inexactos o incompletos', 'Pedir que se eliminen tus datos', 'Limitar el tratamiento u oponerte a él', 'Retirar tu consentimiento en cualquier momento, sin que afecte al tratamiento anterior', 'Recibir tus datos en un formato portátil', 'Saber a quién se han transferido tus datos', 'Presentar una reclamación ante una autoridad de control (en Turquía, la Junta de Protección de Datos Personales; en la UE, la autoridad de protección de datos de tu país)'],
    'apply': 'Envía tus solicitudes a {email}. Respondemos gratis y en un plazo máximo de 30 días.',
    'tech_title': 'Tecnologías que usamos (política de cookies)', 'tech_id': 'cookies',
    'tech_note': 'modagir.app no usa cookies. Estos son los datos de almacenamiento local y los servicios que usa el sitio.',
    'tech_head': ('Nombre', 'Tipo', 'Fin', 'Duración', 'Proveedor'),
    'tech_rows': [
        ('modagir:cerez-izni', 'Almacenamiento local · necesario', 'Recordar tu elección sobre cookies (aceptar / rechazar)', 'Hasta que lo borres', 'Moda Gir'),
        ('umami.disabled', 'Almacenamiento local · necesario', 'Mantener la medición apagada si la rechazas', 'Hasta que lo borres', 'Moda Gir'),
        ('modagir:odak', 'Almacenamiento local · necesario', 'Mantener el temporizador en marcha al recargar la página (solo la hora de inicio)', 'Hasta que termines el temporizador', 'Moda Gir'),
        ('Umami Analytics', 'Estadísticas · solo con consentimiento', 'Estadísticas de visitas anónimas', 'No usa cookies', 'Umami Software'),
        ('Registros del servidor', 'Alojamiento · necesario', 'Servir el sitio de forma segura', 'Plazo del proveedor', 'Google (Firebase Hosting)'),
    ],
    'app_title': 'App móvil (iOS)', 'contact_title': 'Contacto', 'contact_text': 'Para preguntas, solicitudes y eliminación de datos:',
    'path': 'es/privacidad.html', 'other': 'en/privacy.html',
    'description': 'Política de privacidad de Taped In: la app no pide cuenta ni usa herramientas de seguimiento; en el sitio web, estadísticas anónimas solo con consentimiento.',
}

def app_privacy_items_es():
    return translated_privacy_items('es')

def spanish_page(title, description, body, path, other):
    link = app_link()
    store = f'<a class="action header-cta" href="{e(link["href"])}" target="_blank" rel="noopener">App Store<span aria-hidden="true">↗</span></a>' if link['external'] else ''
    return f"""<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title><meta name="description" content="{e(description)}">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(description)}">
<meta property="og:type" content="website"><meta property="og:locale" content="es_LA"><meta property="og:site_name" content="Taped In">
<link rel="icon" href="../assets/images/moda-gir-icon.png" type="image/png">
<link rel="stylesheet" href="../assets/css/site.css"><link rel="stylesheet" href="../assets/css/visual.css"><link rel="stylesheet" href="../assets/css/web-content.css"></head>
<body class="hero page-es"><a class="skip" href="#icerik">Ir al contenido</a>
<header id="ust"><div class="wrap header-row"><a class="brand" href="../en.html" aria-label="Taped In, inicio (en inglés)"><span class="brand-mark mode-mark" aria-hidden="true"><span></span><span></span><span></span></span><span><strong>TAPED IN</strong></span></a>
{store}<div class="language-switch" role="group" aria-label="Idioma"><span aria-current="true" aria-label="Español">ES</span><a href="../{other}" lang="en" hreflang="en" aria-label="English">EN</a></div></div></header>
<main id="icerik">{body}</main>
<footer class="footer"><div class="wrap"><div class="footer-bottom"><span>© 2026 Taped In</span><a href="privacidad.html">Privacidad</a><a href="contacto.html">Contacto</a><a href="../en/terms.html" hreflang="en">Términos de uso (en inglés)</a></div></div></footer></body></html>"""

def contact_page_es():
    email = app_config()[2]
    item = lambda title, text: f'<div class="policy-block"><h3>{title}</h3><p>{text}</p></div>'
    body = f"""<section class="about-hero contact-hero" aria-labelledby="contact-title"><div class="wrap page-read">
<p class="eyebrow">Taped In · Ayuda</p><h1 id="contact-title">Contacto</h1><p>¿Tuviste un problema con la app, tienes una pregunta o quieres sugerir una estrategia? Escríbenos.</p></div></section>
<section class="section paper policy-section"><div class="wrap page-read">
<section class="policy-card"><h2>Escríbenos</h2><p>Puedes escribirnos en español, inglés o turco:</p><p><a class="action under" href="mailto:{email}?subject={quote('[Taped In] Ayuda')}">{email}</a></p></section>
<section class="policy-card"><h2>Para ayudarte mejor</h2>
{item('Si algo no funciona', 'Cuéntanos qué estabas haciendo, qué modelo de iPhone o iPad usas y la versión de la app (está al final de la pantalla Ayuda e info).')}
{item('Si quieres eliminar tus datos', 'Tus notas y tu historial están solo en tu dispositivo: al eliminar la app se borran. Para el boletín o los correos que nos enviaste, escríbenos.')}
</section></div></section>"""
    return spanish_page('Contacto y ayuda · Taped In', 'Ayuda y contacto de la app Taped In: problemas, preguntas y sugerencias.', body, 'es/contacto.html', 'en/contact.html')

def _table(head, rows, label):
    th = ''.join(f'<th scope="col">{e(h)}</th>' for h in head)
    trs = ''.join('<tr>' + ''.join((f'<th scope="row">{e(c)}</th>' if i == 0 else f'<td data-label="{e(head[i])}">{e(c)}</td>') for i, c in enumerate(r)) + '</tr>' for r in rows)
    return f'<div class="policy-table-wrap"><table class="policy-table" aria-label="{e(label)}"><thead><tr>{th}</tr></thead><tbody>{trs}</tbody></table></div>'

def privacy_page(lang):
    t = PRIVACY[lang]
    prefix = '../' if '/' in t['path'] else ''
    email = app_config()[2]
    place = CONTROLLER[f'place_{lang}']
    mail = f'<a href="mailto:{email}">{email}</a>'
    item = lambda title, body: f'<div class="policy-block"><h3>{e(title)}</h3><p>{e(body)}</p></div>'
    card = lambda title, inner, cid='': f'<section class="policy-card"{f" id=\"{cid}\"" if cid else ""}><h2>{title}</h2>{inner}</section>'
    app_items = {'tr': app_privacy_items, 'en': lambda: PRIVACY_EN_APP, 'es': app_privacy_items_es}[lang]()
    controller = e(t['controller']).replace('{place}', e(place)).replace('{tr_name}', '<span lang="tr">Moda Gir</span>').replace('{email}', mail)
    apply_text = e(t['apply']).replace('{email}', mail)
    body = f"""<section class="about-hero contact-hero" aria-labelledby="privacy-title"><div class="wrap page-read">
<p class="eyebrow">{t["eyebrow"]}</p><h1 id="privacy-title">{t["h1"]}</h1><p>{e(t["intro"])}</p></div></section>
<section class="section paper policy-section"><div class="wrap page-read">
<p class="policy-updated">{t["updated"]}: {PRIVACY_UPDATED[lang]}</p>
{card(t["controller_title"], f'<p>{controller}</p><div class="policy-block"><h3>{e(t["summary_title"])}</h3><p>{e(t["summary"])}</p></div>')}
{card(t["web_title"], ''.join(item(a, b) for a, b in t["web_items"]) + (f'<button type="button" class="action button policy-cookie-button" data-cookie-prefs>{t["button"]}</button>' if 'button' in t else ''), t["web_id"])}
{card(t["data_title"], _table(t["data_head"], t["data_rows"], t["data_title"]) + f'<p>{e(t["method"])}</p>', t["data_id"])}
{card(t["transfer_title"], f'<p>{e(t["transfer"])}</p>' + _table(t["transfer_head"], t["transfer_rows"], t["transfer_title"]), t.get('transfer_id') or ('yurt-disi-aktarim' if lang == 'tr' else 'international-transfers'))}
{card(t["rights_title"], '<ul class="policy-list">' + ''.join(f'<li>{e(r)}</li>' for r in t["rights"]) + f'</ul><p>{apply_text}</p>')}
{card(t["tech_title"], f'<p>{e(t["tech_note"])}</p>' + _table(t["tech_head"], t["tech_rows"], t["tech_title"]), t["tech_id"])}
{card(t["app_title"], ''.join(item(a, b) for a, b in app_items))}
{card(t["contact_title"], f'<p>{t["contact_text"]} {mail}</p>')}
</div></section>"""
    if lang == 'es':
        return spanish_page(t['title'], t['description'], body, t['path'], t['other'])
    return web.page(lang, t['title'], t['description'], body, prefix=prefix, current=t['path'], alternate=t['other'])

# ---------------------------------------------------------------- terms of use (kullanim-kosullari.html, en/terms.html)
TERMS = {
    'tr': {
        'title': 'Kullanım Koşulları · Moda Gir', 'h1': 'Kullanım Koşulları', 'eyebrow': 'Moda Gir · Koşullar', 'updated': 'Son güncelleme',
        'intro': 'modagir.app web sitesini ve Moda Gir içeriklerini kullanırken geçerli olan koşullar.',
        'items': [
            ('Kapsam', 'Bu koşullar modagir.app web sitesi için geçerlidir. Siteyi kullanarak bu koşulları kabul etmiş olursun. App Store’dan indirilen Moda Gir iOS uygulaması için ayrıca Apple’ın standart son kullanıcı lisans sözleşmesi (EULA) geçerlidir.'),
            ('Bilgilendirme amacı', 'Moda Gir’deki stratejiler, odaklanma ve başlama alışkanlıklarına yönelik genel bilgilendirme içerikleridir. Tıbbi, psikolojik ya da başka bir profesyonel tavsiye yerine geçmez. Bir sağlık sorunun varsa ya da bir yöntemi uygulamak konusunda tereddüt ediyorsan bir uzmana danış; yöntemleri kendi koşullarını göz önünde bulundurarak uygula.'),
            ('Kaynaklar ve kişiler', 'Stratejilerde yöntemin dayandığı kişi, eser ya da araştırma kaynak olarak belirtilir. Bu atıflar, adı geçen kişilerin Moda Gir’i onayladığı ya da Moda Gir ile bir bağlantısı olduğu anlamına gelmez.'),
            ('Fikrî mülkiyet', 'Sitedeki metinler, tasarım, kapak görselleri ve diğer içerikler Moda Gir’e aittir. Özgün röportajlar konukların izniyle yayımlanır; sözlerin hakları sahiplerine aittir. Kaynak gösterilerek ve bağlantı verilerek kısa alıntı yapılabilir; içeriklerin izinsiz çoğaltılması, yayımlanması ya da ticari amaçla kullanılması yasaktır.'),
            ('Bülten', 'Bülten ücretsizdir ve yalnızca içerik gönderir. Dilediğin zaman abonelikten çıkabilirsin; verilerinin nasıl işlendiği Gizlilik Politikası ve KVKK Aydınlatma Metni’nde anlatılır.'),
            ('Bağlantılar', 'Site, üçüncü taraf sitelere (ör. sosyal medya hesapları, kaynak bağlantıları) bağlantı verebilir. Bu sitelerin içeriğinden ve gizlilik uygulamalarından Moda Gir sorumlu değildir.'),
            ('Sorumluluğun sınırı', 'İçerikler özenle hazırlanır, ancak eksiksiz ya da her durumda uygun olduğu garanti edilmez. Sitenin kesintisiz çalışacağı taahhüt edilmez. Yürürlükteki mevzuatın izin verdiği ölçüde, içeriklerin kullanımından doğabilecek dolaylı zararlardan Moda Gir sorumlu tutulamaz.'),
            ('Değişiklikler ve uygulanacak hukuk', 'Bu koşullar gerektiğinde güncellenebilir; güncel metin her zaman bu sayfada yer alır. Bu koşullara Türkiye Cumhuriyeti hukuku uygulanır.'),
        ],
        'contact': 'İletişim', 'contact_text': 'Sorular için:', 'path': 'kullanim-kosullari.html', 'other': 'en/terms.html',
        'description': 'Moda Gir web sitesi kullanım koşulları: bilgilendirme amacı, fikrî mülkiyet, bülten ve bağlantılar.',
    },
    'en': {
        'title': 'Website Terms of Use · Moda Gir', 'h1': 'Terms of Use', 'eyebrow': 'Moda Gir · Terms', 'updated': 'Last updated',
        'intro': 'The terms that apply when you use the modagir.app website and Moda Gir content.',
        'items': [
            ('Scope', 'These terms apply to the modagir.app website. By using the site you accept them. For the Moda Gir iOS app downloaded from the App Store, Apple’s standard end user licence agreement (EULA) also applies.'),
            ('For information only', 'The strategies on Moda Gir are general information about focus and getting-started habits. They are not a substitute for medical, psychological or other professional advice. If you have a health concern or are unsure about applying a method, consult a professional, and apply the methods with your own circumstances in mind.'),
            ('Sources and people', 'Each strategy names the person, work or research it is based on. These references do not mean that the people named endorse or are affiliated with Moda Gir.'),
            ('Intellectual property', 'The texts, design, cover images and other content on the site belong to Moda Gir. Original interviews are published with the guests’ permission; the rights to their words remain theirs. Short quotes with credit and a link are welcome; copying, republishing or commercial use without permission is not allowed.'),
            ('Newsletter', 'The newsletter is free and sends content only. You can unsubscribe at any time; how your data is handled is explained in the Privacy Policy.'),
            ('Links', 'The site may link to third-party sites (e.g. social media accounts, source links). Moda Gir is not responsible for their content or privacy practices.'),
            ('Limitation of liability', 'Content is prepared with care but is not guaranteed to be complete or suitable for every situation, and uninterrupted availability is not promised. To the extent permitted by law, Moda Gir is not liable for indirect damages arising from the use of the content.'),
            ('Changes and governing law', 'These terms may be updated when needed; the current version is always on this page. These terms are governed by the laws of the Republic of Türkiye.'),
        ],
        'contact': 'Contact', 'contact_text': 'For questions:', 'path': 'en/terms.html', 'other': 'kullanim-kosullari.html',
        'description': 'Terms of use for the Moda Gir website: information purpose, intellectual property, newsletter and links.',
    },
}

def terms_page(lang):
    t = TERMS[lang]
    prefix = '../' if '/' in t['path'] else ''
    email = app_config()[2]
    items = ''.join(f'<section class="policy-card"><h2>{e(a)}</h2><p>{e(b)}</p></section>' for a, b in t['items'])
    body = f"""<section class="about-hero contact-hero" aria-labelledby="terms-title"><div class="wrap page-read">
<p class="eyebrow">{t["eyebrow"]}</p><h1 id="terms-title">{t["h1"]}</h1><p>{e(t["intro"])}</p></div></section>
<section class="section paper policy-section"><div class="wrap page-read">
<p class="policy-updated">{t["updated"]}: {TERMS_UPDATED[lang]}</p>{items}
<section class="policy-card"><h2>{t["contact"]}</h2><p>{t["contact_text"]} <a href="mailto:{email}">{email}</a></p></section>
</div></section>"""
    return web.page(lang, t['title'], t['description'], body, prefix=prefix, current=t['path'], alternate=t['other'])

# ---------------------------------------------------------------- English strategy and story pages
# /en/strategies/<slug>, /en/stories/<slug> and the list /en/strategies, from content/en/*.json laid
# over the Turkish files (same rule as the app: text from the English file, everything else Turkish).
def _overlay(base, over):
    if over is None:
        return base
    if isinstance(base, list) and isinstance(over, list):
        return [_overlay(b, over[i] if i < len(over) else None) for i, b in enumerate(base)] if all(isinstance(b, dict) for b in base) else over
    if isinstance(base, dict) and isinstance(over, dict):
        return {**base, **{k: _overlay(base.get(k), v) for k, v in over.items()}}
    return over

def load_en(strategies, articles):
    en_s = json.loads((ROOT/'content/en/strategies.json').read_text(encoding='utf-8'))['strategies']
    en_a = json.loads((ROOT/'content/en/articles.json').read_text(encoding='utf-8'))['articles']
    missing = [s['id'] for s in strategies if s['id'] not in en_s] + [a['id'] for a in articles if a['id'] not in en_a]
    if missing:
        raise SystemExit('English content missing: ' + ', '.join(missing))
    return [_overlay(s, en_s[s['id']]) for s in strategies], [_overlay(a, en_a[a['id']]) for a in articles]

EN_SOURCE = lambda url: 'View the research ↗' if web.RESEARCH_HOSTS.search(web.urlsplit(url).hostname or '') else 'View the source ↗'

def app_try_card_en(slug, field, prefix='../../'):
    store = app_config()[0]
    link = ({'href': store, 'label': 'Open in the App Store', 'meta': 'iPhone · free', 'external': True} if store
            else {**app_link(), 'label': 'Try it in the app', 'meta': 'iPhone app'})
    return app_card(link, 'Try it in the app', prefix, slug, field, 'en')

def en_strategy_page(s, related):
    p = '../../'
    steps = []
    for key in ('discover', 'understand', 'adapt', 'try'):
        step = s['steps'][key]
        extra = f'<p class="label">Featuring · {e(s["person"])}</p>' if key == 'discover' and s.get('person') else ''
        body = web.paragraphs(step['body'])
        if key == 'try':
            for action in step.get('actions', []):
                if action.get('type') == 'reflect':
                    body += '<p class="label">Ask yourself</p><ul>' + ''.join(f'<li>{e(q)}</li>' for q in action['prompts']) + '</ul>'
        steps.append(f'<section class="strategy-step"><h2>{e(step["title"])}</h2>{extra}{body}</section>')
    content = '<div class="strategy-flow" role="group" aria-label="Strategy steps">' + ''.join(steps) + '</div>' + guide_html(s['slug'], 'en')
    src = s.get('source') or {}
    if src.get('note') or src.get('url'):
        link = f'<p><a class="source-link" href="{e(src["url"])}" target="_blank" rel="noopener">{EN_SOURCE(src["url"])}</a></p>' if src.get('url') else ''
        content += f'<section><h2>Sources</h2>{web.paragraphs(src.get("note") or "")}{link}</section>'
    if related:
        items = ''.join(f'<li><a href="{x["slug"]}.html">{e(x["title"])}</a></li>' for x in related)
        content += f'<section class="related"><h2>Similar strategies</h2><ul>{items}</ul></section>'
    body = (f'<section class="section paper"><div class="wrap strategy-read"><a class="action back" data-tape-intro href="{p}en/strategies.html">← Back to the library</a>'
            f'<div class="article-lead article-lead--text"><div class="page-intro"><p class="eyebrow">{CATEGORY_EN[s["category"]]} · {s["minutes"]} min</p>'
            f'<h1>{e(s["title"])}</h1><p>{e(s["summary"])}</p></div></div>'
            f'<div class="article-content">{content}{app_try_card_en(s['slug'], s.get('photo'))}</div></div></section>')
    body = strategy_hero(body, s, p, 'Enter strategy mode')
    return web.page('en', f'{s["title"]} · Taped In', s['summary'], body, prefix=p,
                    current='en/strategies.html', alternate=f'stratejiler/{s["slug"]}.html', body_class='')

def beat_button(a, lang):
    """The button that opens the story's rhythm exercise (tactile-beat), if any: ritim-egzersizi.html (web-rhythm/README.md).
    Temporary: site.js shows it only until the data-until moment; pages built after that date leave it out."""
    action = next((x for x in a['try']['actions'] if x.get('type') == 'tactile-beat'), None)
    if not action or not web.rhythm_open():
        return ''
    query = '?lang=en' if lang == 'en' else ''
    return f'<a class="button" href="{"../" * (2 if lang == "en" else 1)}ritim-egzersizi.html{query}" data-until="{web.RHYTHM_END.isoformat()}" hidden>{e(action["label"])}</a>'

def en_story_page(a, strategies_en):
    p = '../../'
    sections = ''.join(f'<section class="strategy-step"><h2>{e(x["heading"])}</h2>{web.paragraphs(x["body"])}</section>' for x in a['sections'])
    if a.get('try'):
        sections += f'<section class="strategy-step"><h2>{e(a["try"]["title"])}</h2>{web.paragraphs(a["try"]["body"])}{beat_button(a, "en")}</section>'
    sections += app_try_card_en(a['slug'], a.get('cover'))
    related = next((x for x in strategies_en if x['slug'] == a.get('relatedStrategy')), None)
    cta = f'<a class="action" href="{p}en/strategies/{related["slug"]}.html">Related strategy: {e(related["title"])} →</a>' if related else ''
    src = a.get('source') or {}
    link = f'<p><a class="source-link" href="{e(src["url"])}" target="_blank" rel="noopener">View the source ↗</a></p>' if src.get('url') else ''
    person = f' · {e(a["person"])}' if a.get('person') else ''
    body = (f'<section class="section paper"><div class="wrap strategy-read story-read"><a href="{p}en.html#stories" class="action back">← Original stories</a>'
            f'<div class="page-intro"><p class="eyebrow">{a["minutes"]} min{person}</p><h1>{e(a["title"])}</h1><p>{e(a["summary"])}</p></div>'
            '<div class="story-tape" data-tape-story data-invitation="Enter strategy mode" hidden></div>'
            f'<div class="article-content"><div class="strategy-flow">{sections}</div><section><h2>Source</h2>{web.paragraphs(src.get("note") or "")}{link}</section>{cta}</div></div></section>')
    body = photo_hero(body, a.get('cover'), p)
    return web.page('en', f'{a["title"]} · Taped In', a['summary'], body, prefix=p,
                    current='en.html#stories', alternate=f'icerikler/{a["slug"]}.html', body_class='')

def en_list_page(strategies_en):
    p = '../'
    groups = []
    for key, label in CATEGORY_EN.items():
        items = [s for s in strategies_en if s['category'] == key]
        if not items:
            continue
        cards = ''.join(
            f'<article class="card" data-category="{s["category"]}"><div class="generated-card-cover">{card_art(s, p)}</div>'
            f'<div class="card-body"><p class="label">{label} · {s["minutes"]} min</p><h3><a href="strategies/{s["slug"]}.html">{e(s["title"])}</a></h3>'
            f'<p>{e(s["summary"])}</p>' + (f'<p class="credit">{e(s["person"])}</p>' if s.get('person') else '')
            + f'<a class="action" href="strategies/{s["slug"]}.html" aria-label="Explore {e(s["title"])}">Explore the strategy<span aria-hidden="true">↗</span></a></div></article>'
            for s in items)
        groups.append(f'<div class="section-head" id="{key}"><h2>{label}</h2></div><div class="cards">{cards}</div>')
    intro = f'{len(strategies_en)} research-based focus strategies, each with its source. Read one, adapt it to your life and try it today.'
    body = (f'<section class="section paper"><div class="wrap"><div class="page-intro"><p class="eyebrow">The science of focus</p>'
            f'<h1>Explore the strategies</h1><p>{intro}</p></div>{"".join(groups)}</div></section>')
    return web.page('en', 'Focus Strategies Library · Taped In', intro, body, prefix=p, current='en/strategies.html',
                    alternate='stratejiler.html', body_class='')

def en_links(html):
    """Links on the English home page that still pointed to Turkish pages."""
    html = re.sub(r'href="stratejiler/([a-z0-9-]+)\.html" hreflang="tr"', r'href="en/strategies/\1.html"', html)
    html = re.sub(r'href="stratejiler\.html\?kategori=([a-z-]+)" hreflang="tr"', r'href="en/strategies.html#\1"', html)
    html = html.replace('href="stratejiler.html" hreflang="tr"', 'href="en/strategies.html"')
    html = re.sub(r'href="icerikler/([a-z0-9-]+)\.html" hreflang="tr"', r'href="en/stories/\1.html"', html)
    return html.replace(' aria-label="Explore ', ' aria-label="Explore ').replace(' (in Turkish)"', '"')


def pages():
    strategies, articles = load()
    items = list(map(adapt,strategies))
    output = {}
    for path in web.PUBLIC_PAGES:
        output[path] = web.public_page(path,items)
    for s,item in zip(strategies,items):
        related = [x for x in items if x['id'] != item['id'] and x['category']==item['category']][:3]
        html = web.article(item,related,guide_html(s['slug'],'tr'))
        # One reading column: back link, title, summary and the four steps share the same width and axis.
        html = html.replace('<section class="section paper"><div class="wrap"><a class="action back" data-tape-intro',
                            '<section class="section paper"><div class="wrap strategy-read"><a class="action back" data-tape-intro', 1)
        marker = '</section></div>'
        html = html.replace(marker, app_try_card(s['slug'], s.get('photo'))+marker,1)
        html = strategy_hero(html, s, '../', 'Strateji moduna gir', (s.get('photo') or {}).get('alt') or '')
        output[f'stratejiler/{s["slug"]}.html'] = html
        if item['worksheet']:
            output[f'calisma-kartlari/{s["slug"]}.html'] = worksheet_page(s, item)
    cards=[]
    for a in articles:
        href=f'icerikler/{a["slug"]}.html'
        cards.append(quote_card(a, len(cards) + 1))
        sections=''.join(f'<section class="strategy-step"><h2>{e(s["heading"])}</h2>{web.paragraphs(s["body"])}</section>' for s in a['sections'])
        related=next((s for s in strategies if s['slug']==a.get('relatedStrategy')),None)
        cta=f'<a class="action" href="../stratejiler/{related["slug"]}.html">İlgili strateji: {e(related["title"])} →</a>' if related else ''
        if a.get('try'):  # an article's own "Dene" (e.g. Bager Akbay): the app card, as in the app
            tr=a['try']
            sections+=f'<section class="strategy-step"><h2>{e(tr["title"])}</h2>{web.paragraphs(tr["body"])}{beat_button(a, "tr")}</section>'
        sections+=app_try_card(a['slug'], a.get('cover'))
        body=f'<section class="section paper"><div class="wrap strategy-read story-read"><a href="../icerikler.html" class="action back">← Özgün içerikler</a><div class="page-intro"><p class="eyebrow">{a["minutes"]} dk · {e(a["person"])}</p><h1>{e(a["title"])}</h1><p>{e(a["summary"])}</p></div><div class="story-tape" data-tape-story data-invitation="Strateji moduna gir" hidden></div><div class="article-content"><div class="strategy-flow">{sections}</div><section><h2>Kaynak</h2>{web.paragraphs(a["source"]["note"])}</section>{cta}</div></div></section>'
        body=photo_hero(body, a.get('cover'), '../', (a.get('cover') or {}).get('alt') or '')
        output[href]=web.shell(a['title'],a['summary'],body)
    intro='Kurucunun bizzat iletişime geçerek başarılı isimlerden e-posta yoluyla aldığı gerçek odaklanma hikâyeleri ve günlük hayat stratejileri.'
    listing=f'<section class="section paper"><div class="wrap"><div class="page-intro"><p class="eyebrow">Kurucunun seçkisinden · Özgün içerikler</p><h1>Gerçek isimler,<br>gerçek hikâyeler.</h1><p>{intro}</p></div><div class="quote-list">{"".join(cards)}</div></div></section>'
    root_shell=web.shell('Özgün İçerikler',intro,listing)
    root_shell=re.sub(r'(href|src)="\.\./',r'\1="',root_shell)
    output['icerikler.html']=root_shell
    output['en/about.html']=about_page_en()
    output['iletisim.html']=contact_page('tr')
    output['en/contact.html']=contact_page('en')
    output['gizlilik.html']=privacy_page('tr')
    output['en/privacy.html']=privacy_page('en')
    output['es/privacidad.html']=privacy_page('es')
    output['es/contacto.html']=contact_page_es()
    output['kullanim-kosullari.html']=terms_page('tr')
    output['en/terms.html']=terms_page('en')
    # The list of originals on the home page; the id lets a rebuild find and refresh the section.
    home_listing = listing.replace('<h1>', '<h2>').replace('</h1>', '</h2>').replace('<section class="section paper">', '<section class="section paper" id="ozgun-icerikler">', 1)
    # The home "App Store'da" badge follows the same link as the app card.
    link=app_link(); store=app_config()[0]
    promo=app_promo().replace('<div class="app-store-soon">', f'<a class="app-store-soon" href="{e(link["href"])}"{link_attrs(link)}>',1)
    promo=promo.replace('<span class="soon-dot" aria-hidden="true"></span></div>', '<span class="soon-dot" aria-hidden="true"></span></a>',1)
    additions=promo
    home=output['index.html']
    home=re.sub(r'<section class="section app-launch"[\s\S]*?</section>', '', home)
    # Remove the home page additions left by the previous build: the old "Sana uyan ilk adımı bul" (up to </main>)
    # and the list of originals.
    home=re.sub(r'<section class="section paper" id="nereden-baslasam">[\s\S]*?(?=</main>)','',home,count=1)
    home=re.sub(r'<section class="section paper" id="ozgun-icerikler">[\s\S]*?</section>','',home,count=1)
    featured_end=re.search(r'<section class="section dark featured">[\s\S]*?</section>',home)
    if not featured_end:
        raise SystemExit('The "Öne çıkan stratejiler" section was not found on the home page.')
    home=home[:featured_end.end()]+home_listing+home[featured_end.end():]
    output['index.html']=add_hero_timer(add_hero_badge(home.replace('</main>',additions+'</main>'), 'tr'), 'tr')
    output['en.html']=add_hero_timer(en_links(en_home(strategies, articles)), 'en')
    output['odak.html']=timer_page('tr')
    output['en/focus.html']=timer_page('en')
    strategies_en, articles_en = load_en(strategies, articles)
    for s in strategies_en:
        related = [x for x in strategies_en if x['id'] != s['id'] and x['category'] == s['category']][:3]
        output[f'en/strategies/{s["slug"]}.html'] = en_strategy_page(s, related)
    for a in articles_en:
        output[f'en/stories/{a["slug"]}.html'] = en_story_page(a, strategies_en)
    output['en/strategies.html'] = en_list_page(strategies_en)
    for path in list(output):
        m = re.match(r'(stratejiler|icerikler)/([a-z0-9-]+)\.html$', path)
        if m:
            en_path = ('en/strategies/' if m[1] == 'stratejiler' else 'en/stories/') + m[2] + '.html'
            output[path] = re.sub(r'<a href="[^"]*" lang="en" hreflang="en" aria-label="English">EN</a>',
                                  f'<a href="../{en_path}" lang="en" hreflang="en" aria-label="English">EN</a>', output[path], count=1)
    output['stratejiler.html'] = re.sub(r'<a href="[^"]*" lang="en" hreflang="en" aria-label="English">EN</a>',
                                        '<a href="en/strategies.html" lang="en" hreflang="en" aria-label="English">EN</a>', output['stratejiler.html'], count=1)
    # Web presentation titles remain independent from protected mobile content.
    short_titles = {
        'surekli-yari-dikkat-tuzagi':'Dikkatini geri kazan',
        'iyi-giderken-durma-teknigi':'Yarına başlama isteği bırak',
        'en-kuvvetli-aninda-hamle-yap':'Hazırlan, sonra harekete geç',
    }
    for path, html in output.items():
        for number, strategy in enumerate(strategies,1):
            search = e(" ".join((strategy['title'],web.CATEGORIES[strategy['category']],strategy['summary'],strategy['person'])))
            pattern = r'(<article class="card"[^>]*data-search="' + re.escape(search) + r'"[^>]*><div class="generated-card-cover">)<span class="generated-cover" aria-hidden="true"></span>'
            html = re.sub(pattern, lambda match: match[1]+card_art(strategy, '../' if '/' in path else ''), html)
            if path=='index.html' and strategy['slug'] in short_titles:
                original=f'<h3><a href="stratejiler/{strategy["slug"]}.html">{e(strategy["title"])}</a></h3>'
                html=html.replace(original,f'<h3><a href="stratejiler/{strategy["slug"]}.html">{short_titles[strategy["slug"]]}</a></h3>')
        output[path] = html
    return {p:h if p.startswith('es/') else decorate(h,'/' in p,p) for p,h in output.items()}

if __name__=='__main__':
    write_covers(load()[0])
    sync_photos()
    sync_timer_js()
    result=pages()
    for path,html in result.items():
        target=ROOT/path
        target.parent.mkdir(exist_ok=True)
        target.write_text(html,encoding='utf-8')
    (ROOT/'web-content-manifest.json').write_text(json.dumps(list(result),ensure_ascii=False,indent=2),encoding='utf-8')
    print(f'{len(result)} web pages ready. Mobile sources were only read.')
