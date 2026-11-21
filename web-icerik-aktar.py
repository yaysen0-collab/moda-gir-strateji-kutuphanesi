"""Read-only mobile content import. Writes only web HTML and web manifest."""
import colorsys
import json
import math
from pathlib import Path
from html import escape as e
from urllib.parse import quote
import re
import web_sablon as web
ROOT = Path(__file__).resolve().parent

def load():
    # "hidden": true olan özgün içerik geçici olarak yayında değildir (sayfası, kartı ve listelerdeki yeri üretilmez).
    articles = [a for a in json.loads((ROOT/'content/articles.json').read_text(encoding='utf-8'))['articles'] if not a.get('hidden')]
    return json.loads((ROOT/'content/strategies.json').read_text(encoding='utf-8'))['strategies'], articles

def adapt(s):
    item = {**s, 'image':'', 'source':s['source']['note'], 'source_url':s['source'].get('url') or '', 'intents':', '.join(s['intents']), 'worksheet':'', 'ready':True}
    for key, step in s['steps'].items():
        item[key] = step['body']
        item[key+'_title'] = step['title']
    prompts = [p for a in s['steps']['try'].get('actions',[]) for p in a.get('prompts',[])]
    item['worksheet'] = '\n'.join(prompts)
    return item

# ---------------------------------------------------------------- uygulama kartı (web vitrini)
# The interactive "04 Dene" tools (timer, notes, calendar file) are not offered on the web.
# Their place is taken by the same card the app's browser build shows (app/src/web-funnel.js);
# the link settings are read from app/src/app-info.js so both stay in step.
APP_TRY_TITLE = 'Bu Stratejiyi Moda Gir Uygulamasında Dene'
APP_TRY_TEXT = 'Tek dokunuşla Rahatsız Etme moduna geçmek, çalışma kartlarını kullanmak ve odak ritüelini başlatmak için iOS uygulamasını indir.'

app_config, app_link, link_attrs = web.app_config, web.app_link, web.link_attrs

# Küçük, sabit (dönmeyen) kaset ikonu: "Uygulamada Dene" rozeti ve hikâye kartlarının etiketi.
CASSETTE_ICON = ('<svg class="cassette-icon" viewBox="0 0 24 16" aria-hidden="true" focusable="false" fill="none" '
                 'stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
                 '<rect x="1" y="1" width="22" height="14" rx="2.5"/><path d="M4.5 1.5v3.5h15V1.5" opacity=".55"/>'
                 '<circle cx="8" cy="9" r="2.2"/><circle cx="16" cy="9" r="2.2"/><path d="M10.2 9h3.6M6 15l1.3-2.6h9.4L18 15"/></svg>')

def app_try_card(title=APP_TRY_TITLE, text=APP_TRY_TEXT):
    link = app_link()
    return (f'<div class="app-try" data-app-try><div class="app-try-tag" aria-hidden="true">{CASSETTE_ICON}'
            '<span class="app-try-tag-text">Kaseti Tak</span><span class="app-try-tag-dot">•</span>'
            '<span class="app-try-tag-text">Moda Gir</span><span class="app-try-tag-side">A</span></div>'
            f'<h3>{e(title)}</h3><p>{e(text)}</p><ul class="app-try-list"><li>Tek dokunuşla Rahatsız Etme</li><li>Çalışma kartları &amp; notlar</li><li>Kasetli odak ritüeli</li></ul>'
            f'<a class="app-try-button" href="{e(link["href"])}"{link_attrs(link)}><span class="app-try-play" aria-hidden="true">▶</span>'
            f'<span><strong>{e(link["label"])}</strong><small>{e(link["meta"])}</small></span></a></div>')

def worksheet_page(s, item):
    """calisma-kartlari/<slug>.html: sorular editoryal bir kartta (salt okunur), ardından uygulama kartı.
    Strateji sayfalarıyla aynı okuma sütunu (strategy-read): geri linki, başlık ve kart aynı hizada."""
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
<span class="ws-progress" aria-hidden="true">{steps}</span></div><ol class="ws-questions">{rows}</ol></section>{app_try_card()}</div></div></section>""", worksheet=True)

def about_redirect():
    """hakkinda.html → hakkimizda.html (Hakkında & Destek), for links that use the app's spelling."""
    return ('<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Hakkında &amp; Destek · Moda Gir</title>'
            '<meta name="robots" content="noindex"><link rel="canonical" href="hakkimizda.html">'
            '<meta http-equiv="refresh" content="0; url=hakkimizda.html"></head>'
            '<body><p><a href="hakkimizda.html">Hakkında &amp; Destek sayfasına git</a></p></body></html>')

LANG_PAIRS = {'index.html': 'en.html', 'iletisim.html': 'en/contact.html', 'gizlilik.html': 'en/privacy.html',
              'kullanim-kosullari.html': 'en/terms.html'}
LANG_PAIRS.update({v: k for k, v in list(LANG_PAIRS.items())})

def decorate(html, nested=False, current=""):
    prefix = '../' if nested else ''
    # The browser tools script is gone (see app_try_card); drop it from pages written earlier.
    html = re.sub(r'<script defer src="(?:\.\./)?assets/js/web-content\.js"></script>', '', html)
    if 'assets/css/web-content.css' not in html:
        html = html.replace('</head>', f'<link rel="stylesheet" href="{prefix}assets/css/web-content.css"></head>')
    if 'assets/css/dingin.css' not in html:  # sade, dingin görünüm: en son yüklenir
        html = html.replace('</head>', f'<link rel="stylesheet" href="{prefix}assets/css/dingin.css"></head>', 1)
    english = '<html lang="en"' in html
    lang = 'en' if english else 'tr'
    # Ortak üst menü ve alt bilgi (web_sablon.py) her sayfada baştan yazılır; dil eşi korunur.
    alternate = LANG_PAIRS.get(current, '')
    html = re.sub(r'<header id="ust">[\s\S]*?</header>', lambda _: web.header_html(lang, prefix, current, alternate), html, count=1)
    html = re.sub(r'<footer class="footer">[\s\S]*?</footer>', lambda _: web.footer_html(lang, prefix), html, count=1)
    html = html.replace('<body class="hero">', '<body>', 1)
    # Site ayarları (form adresleri, sosyal hesaplar, Umami) her sayfada site.js'ten önce yüklenir.
    if 'assets/js/ayarlar.js' not in html:
        html = re.sub(r'(<script defer src="((?:\.\./)*)assets/js/site\.js"></script>)',
                      lambda m: f'<script defer src="{m.group(2)}assets/js/ayarlar.js"></script>' + m.group(1), html, count=1)
    # Alt bilgi: çerez tercihlerini sonradan değiştirme bağlantısı (çerez bildirimini yeniden açar).
    html = re.sub(r'<button type="button" class="cookie-prefs"[^>]*>[^<]*</button>', '', html)
    html = re.sub(r'<a class="footer-(?:privacy|terms)"[^>]*>[^<]*</a>', '', html)
    label = 'Cookie preferences' if english else 'Çerez Tercihleri'
    policy = (f'<a class="footer-privacy" href="{prefix}en/privacy.html">Privacy &amp; cookies</a><a class="footer-terms" href="{prefix}en/terms.html">Terms of use</a>' if english
              else f'<a class="footer-privacy" href="{prefix}gizlilik.html">Gizlilik ve KVKK</a><a class="footer-terms" href="{prefix}kullanim-kosullari.html">Kullanım Koşulları</a>')
    html = re.sub(r'(<div class="footer-bottom"><span>[^<]*</span>)',
                  lambda m: m.group(1) + policy + f'<button type="button" class="cookie-prefs" data-cookie-prefs>{label}</button>', html, count=1)
    # Alt bilgide sosyal medya ikonları (her sayfa, iki dil): önce eskisini sil, sonra marka sütununa ekle.
    html = re.sub(r'<div class="footer-social"[^>]*>[\s\S]*?</div>', '', html)
    icons = footer_social('en' if '<html lang="en"' in html else 'tr')
    if icons:
        html = re.sub(r'(<div class="footer-brand">[\s\S]*?</p>)', lambda m: m.group(1) + icons, html, count=1)
    return html

# Resmî hesaplar assets/js/ayarlar.js'ten okunur (iletişim sayfasıyla aynı kaynak); boş adres gösterilmez.
SOCIAL_ACCOUNTS = (('instagram', 'INSTAGRAM_URL', 'Instagram'), ('youtube', 'YOUTUBE_URL', 'YouTube'), ('tiktok', 'TIKTOK_URL', 'TikTok'))

def social_urls():
    text = (ROOT/'assets/js/ayarlar.js').read_text(encoding='utf-8')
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


# ---------------------------------------------------------------- strateji kapakları (SVG)
# Her stratejinin imza renginden (accentColor) canlı bir gradyan ve keskin bir analog kaset.
# Kapakta yazı yok; etiketteki küçük motif stratejinin temasını gösterir. Dosyalar her
# üretimde assets/images/kapaklar/<slug>.svg olarak yeniden yazılır (vektör: her boyutta net).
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
    """İmza rengini canlı aralığa çeker: gri ya da çok koyu tonlar da doygun ve parlak olur."""
    h, l, sat = colorsys.rgb_to_hls(*_rgb(accent))
    sat = max(sat, 0.82)
    l = min(max(l, 0.44), 0.56)
    mid = _hls(h, l, sat)
    return {
        'deep': _hls(h - 0.03, l * 0.52, min(1, sat + 0.08)),
        'mid': mid,
        'bright': _hls(h + 0.075, min(l + 0.16, 0.72), sat),
        'label_ink': _hls(h, 0.2, sat),
        'light': _luminance(mid) > 0.24,  # açık zeminde (kehribar, sarı, yeşil) koyu yazı ve çizgi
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
        raise SystemExit(f'Kapak yok: {path}')
    return prefix + path

def card_art(strategy, prefix=''):
    """Kart kapağı: stratejinin imza rengiyle kaset kapağı (yazısız)."""
    return (f'<img class="strategy-cover" src="{cover_path(strategy["slug"], prefix)}" width="720" height="360" '
            'alt="" loading="lazy" decoding="async">')

# ---------------------------------------------------------------- "Gerçek isimler, gerçek hikâyeler"
# Her konuğun en çarpıcı sözü: hikâyedeki "Alıntı" metninden BİREBİR kesit (… kesilen yeri gösterir).
# Üretim, kesitin o metinde gerçekten geçtiğini denetler; uydurma söz giremez.
QUOTES = {
    'bager-akbay-rituelsiz-derin-odak': 'Ben bir probleme dalarsam ‘ölmeyiz değil mi?’ diye düşünmek gerekiyor. Çünkü o kadar derin dalıyorum ki her şeyi unutabiliyorum.',
    'murat-gulsoy-defter-tutmak': 'Defter tutmak.',
    'ebru-ataca-istikrar-tekrar-ve-hayal-gucu': '…sürekli hayal etmek, araştırmak ve ‘bundan daha fazlası ne olabilir?’i düşünmek.',
    'cok-yogunum-dusuncesi-zihnin-bir-uretimi': '‘Çok yoğunum’ düşüncesi de zihnin bir üretimi bence.',
    '10-ay-tukenmeden-uretmenin-sirri-2-aylik-kapanis': 'Ben bildiklerimi insanlara aktarırken ve onlara faydalı olurken motive oluyorum.',
    'turker-kilic-zorluk-denizlerinden-inci': 'Ben kendimi üretirken Beethoven’ın stiline yakın görüyorum; uğraşarak derinlerden ‘zorluk denizlerinden’ inci çıkaranlara...',
}

def story_quote(article):
    quote_section = next((s for s in article['sections'] if s['heading'].strip().lower() == 'alıntı'), None)
    source = quote_section['body'] if quote_section else ''
    picked = QUOTES.get(article['slug'])
    if not picked:  # yeni içerik: Alıntı metninin ilk cümlesi
        text = source.split('—')[0].strip().strip('“”"')
        picked = re.split(r'(?<=[.!?])\s', text)[0]
    excerpt = picked.strip('…').strip()
    if excerpt.lower() not in source.lower():
        raise SystemExit(f'Alıntı kesiti hikâyede yok: {article["slug"]}')
    return picked

def quote_card(article, number, lang='tr'):
    """Editoryal alıntı kartı. lang='en': EN_ARTICLES çevirisi (Türkçe hikâyeye bağlanır)."""
    c = palette(article.get('accentColor') or '#4936B9')
    href = f'icerikler/{article["slug"]}.html'
    ink = '#1A1230' if c['light'] else '#FFFFFF'
    on_ink = '#FFFFFF' if c['light'] else c['deep']  # "Hikâyeyi Oku" düğmesindeki yazı
    if lang == 'en':
        tr = EN_ARTICLES[article['slug']]
        quote, role_text, summary = tr['quote'], tr['role'], tr['summary']
        archive, read, extra = 'Archive Nº', 'Read the story', ' hreflang="tr"'
    else:
        quote, role_text, summary = story_quote(article), article.get('role'), article['summary']
        archive, read, extra = 'Arşiv Nº', 'Hikâyeyi Oku', ''
    size = 'is-short' if len(quote) < 40 else 'is-long' if len(quote) > 110 else ''
    role = f'<small>{e(role_text)}</small>' if role_text else ''
    return (f'<article class="quote-card {size}" style="--q-deep:{c["deep"]};--q:{c["mid"]};--q-bright:{c["bright"]};--q-ink:{ink};--q-on-ink:{on_ink}">'
            f'<div class="quote-head"><p class="quote-person"><strong>{e(article["person"])}</strong>{role}</p>'
            f'<span class="quote-tape">{CASSETTE_ICON}{archive} {number:02}</span></div>'
            f'<blockquote class="quote-text"><p>“{e(quote)}”</p></blockquote>'
            f'<div class="quote-foot"><p>{e(summary)}</p>'
            f'<a class="quote-link" href="{href}"{extra}>{read} <span aria-hidden="true">→</span></a></div></article>')

APPLE_LOGO = ('<svg aria-hidden="true" viewBox="0 0 24 28" fill="currentColor"><path d="M17 6c1-1 2-3 2-5-2 0-4 1-5 2-1 1-2 3-2 5 2 0 4-1 5-2ZM21 16c0-3 2-5 3-5-1-2-3-3-5-3-2 0-3 1-5 1s-3-1-5-1c-3 0-6 3-6 7 0 3 1 7 3 10 1 2 2 3 4 3s3-1 5-1 3 1 5 1c2 0 3-2 4-4 1-2 2-4 2-4-3-1-5-2-5-4Z"/></svg>')

# ---------------------------------------------------------------- İngilizce ana sayfa (en.html)
# İçerik Türkçe; İngilizce sayfa vitrinidir. Öne çıkan stratejiler ve hikâyeler bu çevirilerle gösterilir,
# bağlantılar Türkçe sayfalara gider (hreflang="tr"). Çevirisi olmayan strateji/hikâye İngilizce
# sayfada atlanır (uyarı yazılır). Alıntılar Türkçeden çevrilmiştir; bölüm girişinde belirtilir.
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
}
# ---------------------------------------------------------------- ana sayfalar (index.html, en.html)
# Sade, beş bölümlü vitrin: menü · hero · 4 adımlı akış · kütüphane & özgün içerik önizlemesi · SSS + bülten.
# Açıklama metinleri en fazla ~18 kelime; ayrıntılar alt sayfalarda.
SHORT_TITLES = {
    'surekli-yari-dikkat-tuzagi': 'Dikkatini geri kazan',
    'iyi-giderken-durma-teknigi': 'Yarına başlama isteği bırak',
    'en-kuvvetli-aninda-hamle-yap': 'Hazırlan, sonra harekete geç',
}

def one_line(text, limit=18):
    """İlk cümle, en fazla `limit` kelime."""
    first = re.split(r'(?<=[.!?])\s', text.strip())[0].strip()
    words = first.split()
    if len(words) > limit:
        return ' '.join(words[:limit]).rstrip('.,;:—–-') + '…'
    return first if first[-1] in '.!?…' else first.rstrip(',;:') + '.'

HOME = {
    'tr': {
        'title': 'Moda Gir · Strateji Kütüphanesi',
        'description': 'Başarılı insanların kullandığı somut yöntemleri keşfet, kendine uyarla ve kendi hayatında dene.',
        'h1': ('Bildirim Gürültüsünü Kapat.', 'Kendi Moduna Gir.'),
        'sub': 'Başarılı insanların odak yöntemlerini keşfet, kendine uyarla ve bugün dene.',
        'try': 'Uygulamayı Dene', 'join': 'Bültene Katıl', 'newsletter_id': 'bulten',
        'scene_alt': 'Sabah ışığında sisli yeşil tepeler',
        'preview_label': 'Moda Gir uygulama önizlemesi: odak modu açık, bildirimler sessizde',
        'preview': ('Kaset A', 'Odak modu', 'Derin Odak', 'Bildirimler sessizde', 'Arşiv Kuralı'),
        'how_id': 'nasil-calisir', 'how_h2': ('Dört adım.', 'Tek bir yöntem.'),
        'steps': [('Keşfet', 'Başarılı insanların gerçekten kullandığı yöntemleri bul.'),
                  ('Anla', 'Yöntemin neden işe yaradığını sade bir dille gör.'),
                  ('Kendine Uyarla', 'Yöntemi kendi gününe ve ritmine göre ayarla.'),
                  ('Dene', 'Bilimsel Strateji')],
        'tags': ['Sabah', '15 dk', 'Sessiz köşe', 'Telefon uzakta'],
        'anla_alt': 'Sise gömülü yumuşak tepeler', 'dene_alt': 'Alacakaranlıkta koyu tepeler ve ay',
        'dene_link': 'Kütüphaneyi aç',
        'lib_id': 'strateji-kutuphanesi', 'lib_h2': ('Strateji Kütüphanesi.', 'Kısa, net, denenebilir.'),
        'stories_id': 'ozgun-icerikler', 'stories_h2': ('Özgün İçerikler.', 'Gerçek isimler, gerçek hikâyeler.'),
        'all': 'Tümünü gör', 'minutes': 'dk', 'note': '',
        'faq_id': 'sss', 'faq_h2': ('Sıkça Sorulanlar.', 'Kısa cevaplar.'),
        'news_h2': ('Her hafta bir kişi.', 'Bir yöntem.'),
        'news_p': 'Bir yaklaşım ve deneyebileceğin küçük bir adım, haftada bir e-postanda.',
        'soon': ('Moda Gir iOS', 'Yakında App Store’da'), 'now': ('Şimdi indir', 'App Store’da'),
    },
    'en': {
        'title': 'Moda Gir · Strategy Library',
        'description': 'Discover the concrete methods successful people use, adapt them to yourself and try them in your own life.',
        'h1': ('Silence the Notification Noise.', 'Get Into Your Mode.'),
        'sub': 'Discover how accomplished people focus, adapt a method to you and try it today.',
        'try': 'Try the App', 'join': 'Join the Newsletter', 'newsletter_id': 'newsletter',
        'scene_alt': 'Misty green hills in morning light',
        'preview_label': 'Moda Gir app preview: focus mode on, notifications silenced',
        'preview': ('Tape A', 'Focus mode', 'Deep Focus', 'Notifications silenced', 'The Archive Rule'),
        'how_id': 'how-it-works', 'how_h2': ('Four steps.', 'One method.'),
        'steps': [('Discover', 'Find the methods accomplished people actually use.'),
                  ('Understand', 'See, in plain words, why the method works.'),
                  ('Adapt It', 'Tune the method to your own day and rhythm.'),
                  ('Try', 'Science-based strategies')],
        'tags': ['Morning', '15 min', 'Quiet corner', 'Phone away'],
        'anla_alt': 'Soft hills fading into mist', 'dene_alt': 'Dark hills and the moon at dusk',
        'dene_link': 'Open the library',
        'lib_id': 'library', 'lib_h2': ('Strategy Library.', 'Short, clear, ready to try.'),
        'stories_id': 'stories', 'stories_h2': ('Original Stories.', 'Real names, real stories.'),
        'all': 'See all', 'minutes': 'min', 'note': 'The full library and the stories are in Turkish.',
        'faq_id': 'faq', 'faq_h2': ('Questions.', 'Short answers.'),
        'news_h2': ('One person a week.', 'One method.'),
        'news_p': 'One approach and one small step to try, in your inbox once a week.',
        'soon': ('Moda Gir for iOS', 'Coming soon to the App Store'), 'now': ('Download now', 'on the App Store'),
    },
}

def faq_items(lang, store):
    if lang == 'tr':
        return [
            ('Moda Gir nedir?', 'Başarılı insanların odak yöntemlerini kısa, denenebilir stratejilere dönüştüren bir kütüphane ve iOS uygulaması.'),
            ('Stratejiler nereden geliyor?', 'Her strateji bir kişiye ya da araştırmaya dayanır; kaynağı strateji sayfasının sonunda yazar.'),
            ('Ücretli mi?', 'Hayır. Web sitesindeki tüm stratejiler ve özgün içerikler ücretsiz.'),
            ('Uygulama ne zaman çıkacak?', 'iOS uygulaması App Store’da; menüdeki Erken Erişim bağlantısından indirebilirsin.' if store
             else 'iOS uygulaması yakında App Store’da. Bültene katıl, çıktığında ilk sen duy.'),
            ('Verilerim güvende mi?', 'Bülten için yalnızca e-postanı alırız; ölçüm ancak çerez onayı verirsen başlar. Ayrıntılar <a href="gizlilik.html">Gizlilik</a> sayfasında.'),
        ]
    return [
        ('What is Moda Gir?', 'A library and iOS app that turns how accomplished people focus into short strategies you can try.'),
        ('Where do the strategies come from?', 'Each one is based on a person or on research; the source is listed at the end of every strategy.'),
        ('Is it free?', 'Yes. Every strategy and story on the website is free.'),
        ('When is the app coming?', 'The iOS app is on the App Store; use the Early Access link in the menu.' if store
         else 'The iOS app is coming soon to the App Store. Join the newsletter to hear first.'),
        ('Is my data safe?', 'For the newsletter we only take your email; analytics start only if you accept cookies. See our <a href="en/privacy.html">Privacy</a> page.'),
    ]

def two_tone(pair, tag='h2', attrs=''):
    return f'<{tag}{attrs} class="two-tone"><span>{e(pair[0])}</span> <span class="soft">{e(pair[1])}</span></{tag}>'

def scene(src, alt, cls):
    return f'<img class="{cls}" src="{src}" width="1600" height="720" alt="{e(alt)}" loading="lazy" decoding="async">'

DISCOVER_ART = ('<svg class="bento-art" viewBox="0 0 160 120" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.4">'
                '<circle cx="80" cy="60" r="48" opacity=".18"/><circle cx="80" cy="60" r="32" opacity=".32"/><circle cx="80" cy="60" r="16" opacity=".55"/>'
                '<path d="M80 12v12M80 96v12M32 60h12M116 60h12" opacity=".4"/><circle cx="98" cy="44" r="6" fill="#C8F135" stroke="#141615"/></svg>')

def mini_strategy(strategy, lang):
    href = f'stratejiler/{strategy["slug"]}.html'
    if lang == 'en':
        tr = EN_STRATEGIES[strategy['slug']]
        title, summary, label, extra = tr['title'], tr['summary'], CATEGORY_EN[strategy['category']], ' hreflang="tr"'
    else:
        title = SHORT_TITLES.get(strategy['slug'], strategy['title'])
        summary, label, extra = strategy['summary'], web.CATEGORIES[strategy['category']], ''
    person = f'<p class="mini-person">{e(strategy["person"])}</p>' if strategy.get('person') else ''
    return (f'<a class="mini-card glass" href="{href}"{extra}><p class="mini-label">{label} · {strategy["minutes"]} {HOME[lang]["minutes"]}</p>'
            f'<h3>{e(title)}</h3>{person}<p class="mini-text">{e(one_line(summary))}</p><span class="mini-arrow" aria-hidden="true">↗</span></a>')

def mini_story(article, lang):
    href = f'icerikler/{article["slug"]}.html'
    if lang == 'en':
        tr = EN_ARTICLES[article['slug']]
        role, summary, title, extra = tr['role'], tr['summary'], '“' + one_line(tr['quote'].strip('…'), 14).rstrip('.') + '”', ' hreflang="tr"'
    else:
        role, summary, title, extra = article.get('role') or '', article['summary'], article['title'], ''
    c = palette(article.get('accentColor') or '#4936B9')
    return (f'<a class="mini-card glass mini-story" href="{href}"{extra} style="--dot:{c["mid"]}"><p class="mini-label"><i aria-hidden="true"></i>{e(role)}</p>'
            f'<h3>{e(title)}</h3><p class="mini-person">{e(article["person"])}</p><p class="mini-text">{e(one_line(summary))}</p>'
            '<span class="mini-arrow" aria-hidden="true">↗</span></a>')

NEWSLETTER_FORM = {
    'tr': '''<form class="newsletter-form" method="post" data-newsletter-form novalidate
        data-msg-invalid="Lütfen geçerli bir e-posta adresi yaz." data-msg-consent="Abone olmak için açık rıza kutusunu işaretle." data-msg-ok="Kaydınız alındı, teşekkürler!"
        data-msg-mail="E-posta uygulaman isteğin hazır şekilde açıldı. Gönder’e dokunduğunda abonelik isteğin bize ulaşır."
        data-msg-error="Abonelik şu an tamamlanamadı. Lütfen biraz sonra yeniden dene."
        data-mail-subject="[Moda Gir] Bülten aboneliği" data-mail-body="Moda Gir bültenine abone olmak istiyorum:">
        <label for="bulten-eposta">E-posta adresin</label>
        <div><input id="bulten-eposta" name="email" type="email" autocomplete="email" placeholder="sen@ornek.com" required><button class="action button" type="submit">Abone ol <span aria-hidden="true">→</span></button></div>
        <input type="hidden" name="embed" value="1">
        <label class="newsletter-consent"><input type="checkbox" name="consent" value="1"><span>Moda Gir bülteninin gönderilmesi için e-posta adresimin işlenmesine, Google E-Tablolar’da (Google LLC, ABD) saklanmasına ve bu amaçla yurt dışına aktarılmasına <a href="gizlilik.html#yurt-disi-aktarim">Aydınlatma Metni</a> kapsamında açık rıza veriyorum.</span></label>
        <small>Bülten yalnızca içerik gönderir. Dilediğin zaman abonelikten çıkabilirsin.</small>
      </form>''',
    'en': '''<form class="newsletter-form" method="post" data-newsletter-form novalidate
        data-msg-invalid="Please enter a valid email address." data-msg-consent="Please tick the consent box to subscribe." data-msg-ok="Subscribed, thank you!"
        data-msg-mail="Your email app has opened with your request ready. Tap Send and your subscription request will reach us."
        data-msg-error="We couldn’t complete your subscription right now. Please try again in a moment."
        data-mail-subject="[Moda Gir] Newsletter subscription" data-mail-body="I’d like to subscribe to the Moda Gir newsletter:">
        <label for="newsletter-email">Your email address</label>
        <div><input id="newsletter-email" name="email" type="email" autocomplete="email" placeholder="you@example.com" required><button class="action button" type="submit">Subscribe <span aria-hidden="true">→</span></button></div>
        <input type="hidden" name="embed" value="1">
        <label class="newsletter-consent"><input type="checkbox" name="consent" value="1"><span>I consent to my email address being processed to receive the Moda Gir newsletter and stored in Google Sheets (Google LLC, USA), and therefore transferred abroad, as described in the <a href="en/privacy.html#international-transfers">Privacy Policy</a>.</span></label>
        <small>The newsletter sends content only. You can unsubscribe at any time.</small>
      </form>''',
}

def home_page(lang, strategies, articles):
    t = HOME[lang]
    store = web.app_config()[0]
    link = app_link()
    en = lang == 'en'
    trl = ' hreflang="tr"' if en else ''
    if en:
        featured = [x for x in strategies if x['slug'] in EN_STRATEGIES][:3]
        stories = [a for a in articles if a['slug'] in EN_ARTICLES][:3]
        for missing in [a['title'] for a in articles if a['slug'] not in EN_ARTICLES]:
            print(f'UYARI · İngilizce sayfada çevirisi olmayan hikâye atlandı: {missing}')
    else:
        featured, stories = strategies[:3], articles[:3]
    small, strong = t['now'] if store else t['soon']
    badge_href = e(store) if store else f'#{t["newsletter_id"]}'
    badge_attrs = ' target="_blank" rel="noopener"' if store else ''
    pv = t['preview']
    count = len(strategies)
    s1, s2, s3, s4 = t['steps']
    tags = ''.join(f'<li>{e(x)}</li>' for x in t['tags'])
    faq = ''.join(f'<details class="faq-item" name="sss"{" open" if n == 0 else ""}><summary>{e(q)}</summary><div class="faq-a"><p>{a}</p></div></details>'
                  for n, (q, a) in enumerate(faq_items(lang, store)))
    note = f'<p class="home-note">{e(t["note"])}</p>' if t['note'] else ''
    body = f"""<section class="home-hero" aria-labelledby="hero-title"><div class="wrap home-hero-copy">
<a class="hero-pill" href="{badge_href}"{badge_attrs}>{APPLE_LOGO}<span>{e(small)} · <strong>{e(strong)}</strong></span><i class="soon-dot" aria-hidden="true"></i></a>
<h1 id="hero-title" class="two-tone"><span>{e(t["h1"][0])}</span> <span class="soft">{e(t["h1"][1])}</span></h1>
<p class="home-sub">{e(t["sub"])}</p>
<div class="home-actions"><a class="pill pill-lime" href="{e(link["href"])}"{link_attrs(link)}>{e(t["try"])}</a><a class="pill pill-dark" href="#{t["newsletter_id"]}">{e(t["join"])}</a></div>
</div>
<div class="wrap home-stage">{scene('assets/images/doga/tepeler.svg', t['scene_alt'], 'home-scene')}
<div class="focus-card glass" role="img" aria-label="{e(t["preview_label"])}"><div aria-hidden="true">
<div class="focus-top">{CASSETTE_ICON}<span>Moda Gir · {e(pv[0])}</span><span class="focus-live"><i></i>{e(pv[1])}</span></div>
<p class="focus-title">{e(pv[2])}</p><p class="focus-time">25:00</p><div class="focus-bar"><i></i></div>
<div class="focus-chips"><span class="chip-on">{e(pv[3])}</span><span>{e(pv[4])}</span></div>
</div></div></div></section>
<section class="home-section" id="{t["how_id"]}" aria-labelledby="how-title"><div class="wrap">
{two_tone(t["how_h2"], attrs=' id="how-title"')}
<ol class="bento">
<li class="bento-card glass"><span class="bento-no">01</span><h3>{e(s1[0])}</h3><p>{e(s1[1])}</p>{DISCOVER_ART}</li>
<li class="bento-card bento-photo">{scene('assets/images/doga/sis.svg', t['anla_alt'], 'bento-img')}<div class="bento-veil"><span class="bento-no">02</span><h3>{e(s2[0])}</h3><p>{e(s2[1])}</p></div></li>
<li class="bento-card glass"><span class="bento-no">03</span><h3>{e(s3[0])}</h3><p>{e(s3[1])}</p><ul class="bento-tags">{tags}</ul></li>
<li class="bento-card bento-dark">{scene('assets/images/doga/gece.svg', t['dene_alt'], 'bento-img')}<div class="bento-veil"><span class="bento-no">04</span><h3>{e(s4[0])}</h3>
<p class="bento-big"><strong>{count}+</strong><span>{e(s4[1])}</span></p><a href="stratejiler.html"{trl}>{e(t["dene_link"])} <span aria-hidden="true">→</span></a></div></li>
</ol></div></section>
<section class="home-section home-preview" aria-label="{e(t["lib_h2"][0])} · {e(t["stories_h2"][0])}"><div class="wrap">
<div class="preview-block" id="{t["lib_id"]}"><div class="preview-head">{two_tone(t["lib_h2"])}<a class="pill pill-ghost" href="stratejiler.html"{trl}>{e(t["all"])} <span aria-hidden="true">→</span></a></div>
<div class="mini-grid">{''.join(mini_strategy(x, lang) for x in featured)}</div></div>
<div class="preview-block" id="{t["stories_id"]}"><div class="preview-head">{two_tone(t["stories_h2"])}<a class="pill pill-ghost" href="icerikler.html"{trl}>{e(t["all"])} <span aria-hidden="true">→</span></a></div>
<div class="mini-grid">{''.join(mini_story(a, lang) for a in stories)}</div>{note}</div>
</div></section>
<section class="home-section home-faq" id="{t["faq_id"]}" aria-labelledby="faq-title"><div class="wrap faq-layout">
{two_tone(t["faq_h2"], attrs=' id="faq-title"')}<div class="faq-list">{faq}</div></div></section>
<section class="home-section newsletter" id="{t["newsletter_id"]}" aria-labelledby="newsletter-title"><div class="wrap">
<div class="news-box glass">{two_tone(t["news_h2"], attrs=' id="newsletter-title"')}<p>{e(t["news_p"])}</p>
      {NEWSLETTER_FORM[lang]}
      <p class="newsletter-status" data-newsletter-status role="status" aria-live="polite" tabindex="-1" hidden></p>
</div></div></section>"""
    if en:
        return web.page('en', t['title'], t['description'], body, current='en.html', alternate='index.html', body_class='home')
    return web.page('tr', t['title'], t['description'], body, current='index.html', alternate='en.html', body_class='home')

# ---------------------------------------------------------------- iletişim sayfaları (iletisim.html, en/contact.html)
CONTACT = {
    'tr': {
        'title': 'İletişim · Moda Gir', 'eyebrow': 'Moda Gir · İletişim', 'h1': 'İletişim',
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
        'title': 'Contact · Moda Gir', 'eyebrow': 'Moda Gir · Contact', 'h1': 'Contact',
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


# ---------------------------------------------------------------- gizlilik ve çerez politikası (gizlilik.html, en/privacy.html)
# Uygulama bölümü uygulamanın kendi politikasından (app/src/app-info.js PRIVACY_POLICY) okunur, böylece
# iki metin ayrışmaz. "Web Sitesi ve Çerez Tercihleri" bölümü yalnızca modagir.app için geçerlidir.
PRIVACY_UPDATED = {'tr': '21 Kasım 2026', 'en': '21 November 2026'}
CONTROLLER = {'name': 'Ayşen Yeşil', 'place_tr': 'Adapazarı / Sakarya, Türkiye', 'place_en': 'Adapazarı, Sakarya, Türkiye'}

PRIVACY = {
    'tr': {
        'title': 'Gizlilik Politikası ve KVKK Aydınlatma Metni · Moda Gir', 'h1': 'Gizlilik Politikası ve KVKK Aydınlatma Metni',
        'eyebrow': 'Moda Gir · Gizlilik', 'updated': 'Son güncelleme',
        'intro': 'Moda Gir iOS uygulamasının ve modagir.app web sitesinin kişisel verilere nasıl yaklaştığı; 6698 sayılı Kişisel Verilerin Korunması Kanunu’nun (KVKK) 10. maddesi kapsamındaki aydınlatma metni.',
        'controller_title': 'Veri sorumlusu',
        'controller': 'KVKK kapsamında veri sorumlusu {name}’dir (Moda Gir). Adres: {place}. E-posta: {email}.',
        'summary_title': 'Kısaca',
        'summary': 'Moda Gir iOS uygulaması hiçbir kişisel veri toplamaz. modagir.app web sitesinde yalnızca aşağıdaki tabloda yazan sınırlı veriler, yazan amaçlarla işlenir. Sitede çerez kullanılmaz; reklam gösterilmez ve veriler satılmaz.',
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
            ('Siteyi barındırma', 'IP adresi, tarayıcı bilgisi, istek zamanı (sunucu kayıtları)', 'Siteyi güvenli ve kesintisiz sunmak', 'Meşru menfaat (KVKK md. 5/2-f)', 'Google LLC (Firebase Hosting, ABD)', 'Barındırma sağlayıcısının kayıt süreleri boyunca'),
        ],
        'method': 'Veriler; bülten ve iletişim formlarına senin yazmanla ve siteyi ziyaret ettiğinde otomatik yollarla elektronik ortamda toplanır.',
        'transfer_title': 'Yurt dışına aktarım',
        'transfer': 'Moda Gir’in kullandığı aşağıdaki hizmet sağlayıcıların sunucuları Türkiye dışında bulunur. Bu nedenle kişisel verilerin, yalnızca tabloda yazan amaçlarla sınırlı olarak yurt dışına aktarılır. Bülten ve ziyaret istatistiği için aktarım, bülten kutusundaki onay kutusunda ve çerez bildiriminde verdiğin açık rızaya (KVKK md. 9) dayanır; rızanı istediğin an geri alabilirsin, geri aldığında ilgili aktarım durur. Siteyi barındırma ve iletişim e-postaları için aktarım, hizmetin sunulması ve talebinin yanıtlanması için gereklidir.',
        'transfer_head': ('Alıcı', 'Ülke', 'Hizmet', 'Aktarılan veri', 'Dayanak'),
        'transfer_rows': [
            ('Google LLC', 'ABD', 'Google E-Tablolar · bülten listesi', 'E-posta adresi; aboneliğin geldiği sayfa ve dil', 'Açık rıza (bülten onay kutusu)'),
            ('Umami Software, Inc.', 'ABD', 'Umami Cloud · ziyaret istatistiği', 'Kişiyi tanımlamayan kullanım bilgisi', 'Açık rıza (çerez bildiriminde “Kabul Et”)'),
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
        'controller': 'The data controller is {name} (Moda Gir). Address: {place}. Email: {email}.',
        'summary_title': 'In short',
        'summary': 'The Moda Gir iOS app collects no personal data. On the modagir.app website only the limited data in the table below is processed, for the purposes stated. The site sets no cookies, shows no ads and sells no data.',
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
            ('Hosting', 'IP address, browser information, request time (server logs)', 'Serving the site securely and reliably', 'Legitimate interest (GDPR Art. 6(1)(f); KVKK Art. 5/2-f)', 'Google LLC (Firebase Hosting, USA)', 'For the hosting provider’s log retention period'),
        ],
        'method': 'Data is collected electronically when you fill in the newsletter or contact forms, and automatically when you visit the site.',
        'transfer_title': 'International transfers',
        'transfer': 'The servers of the service providers below are located outside Türkiye, so your personal data is transferred abroad, limited to the purposes in the table. For the newsletter and visit statistics the transfer is based on the consent you give in the newsletter consent box and the cookie notice (KVKK Art. 9; GDPR Art. 49(1)(a) where applicable); you can withdraw it at any time and the transfer then stops. Transfers for hosting the site and for contact emails are necessary to provide the service and answer your request.',
        'transfer_head': ('Recipient', 'Country', 'Service', 'Data transferred', 'Basis'),
        'transfer_rows': [
            ('Google LLC', 'USA', 'Google Sheets · newsletter list', 'Email address; page and language of the sign-up', 'Consent (newsletter consent box)'),
            ('Umami Software, Inc.', 'USA', 'Umami Cloud · visit statistics', 'Usage data that does not identify you', 'Consent (“Accept” in the cookie notice)'),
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
            ('Umami Analytics', 'Analytics · consent only', 'Anonymous visit statistics', 'Uses no cookies', 'Umami Software'),
            ('Server logs', 'Hosting · necessary', 'Serving the site securely', 'Provider retention', 'Google (Firebase Hosting)'),
        ],
        'app_title': 'Mobile app (iOS)', 'contact_title': 'Contact', 'contact_text': 'For questions, requests and deletion:',
        'path': 'en/privacy.html', 'other': 'gizlilik.html',
        'description': 'Moda Gir privacy policy: no data collection in the app; on the website, anonymous statistics only with consent and newsletter emails.',
    },
}

PRIVACY_EN_APP = [
    ('Summary', 'The Moda Gir iOS app does not ask for an account, login or sign-up. It collects no personal data, shows no ads and uses no analytics or tracking tools.'),
    ('What stays on your device', 'Your worksheet notes, focus session history and preferences (e.g. sound, Do Not Disturb setting) are stored only on your device. They are never sent to a server or shared with third parties. Deleting the app removes them permanently.'),
    ('Permissions', 'The notification permission is used only to tell you when a focus session ends. “Add to calendar” opens your device’s own calendar screen or a calendar file; Moda Gir does not read your calendar.'),
    ('Feedback', 'When you send feedback, your message opens ready in your email app; it reaches us only if you tap Send. We use these emails only to reply and to improve the app.'),
    ('Children', 'Moda Gir is not directed at children and does not knowingly collect personal data from anyone.'),
]

def app_privacy_items():
    text = (ROOT/'app/src/app-info.js').read_text(encoding='utf-8')
    block = text[text.index('export const PRIVACY_POLICY'):]
    block = block[:block.index('];')]
    return [(t, b) for t, b in re.findall(r'\["([^"]+)", "([^"]+)"\]', block) if not t.startswith('Web sitesi')]

def _table(head, rows, label):
    th = ''.join(f'<th scope="col">{e(h)}</th>' for h in head)
    trs = ''.join('<tr>' + ''.join((f'<th scope="row">{e(c)}</th>' if i == 0 else f'<td data-label="{e(head[i])}">{e(c)}</td>') for i, c in enumerate(r)) + '</tr>' for r in rows)
    return f'<div class="policy-table-wrap"><table class="policy-table" aria-label="{e(label)}"><thead><tr>{th}</tr></thead><tbody>{trs}</tbody></table></div>'

def privacy_page(lang):
    t = PRIVACY[lang]
    prefix = '../' if '/' in t['path'] else ''
    email = app_config()[2]
    place = CONTROLLER['place_tr' if lang == 'tr' else 'place_en']
    mail = f'<a href="mailto:{email}">{email}</a>'
    item = lambda title, body: f'<div class="policy-block"><h3>{e(title)}</h3><p>{e(body)}</p></div>'
    card = lambda title, inner, cid='': f'<section class="policy-card"{f" id=\"{cid}\"" if cid else ""}><h2>{title}</h2>{inner}</section>'
    app_items = app_privacy_items() if lang == 'tr' else PRIVACY_EN_APP
    controller = e(t['controller']).replace('{name}', e(CONTROLLER['name'])).replace('{place}', e(place)).replace('{email}', mail)
    apply_text = e(t['apply']).replace('{email}', mail)
    body = f"""<section class="about-hero contact-hero" aria-labelledby="privacy-title"><div class="wrap page-read">
<p class="eyebrow">{t["eyebrow"]}</p><h1 id="privacy-title">{t["h1"]}</h1><p>{e(t["intro"])}</p></div></section>
<section class="section paper policy-section"><div class="wrap page-read">
<p class="policy-updated">{t["updated"]}: {PRIVACY_UPDATED[lang]}</p>
{card(t["controller_title"], f'<p>{controller}</p><div class="policy-block"><h3>{e(t["summary_title"])}</h3><p>{e(t["summary"])}</p></div>')}
{card(t["web_title"], ''.join(item(a, b) for a, b in t["web_items"]) + f'<button type="button" class="action button policy-cookie-button" data-cookie-prefs>{t["button"]}</button>', t["web_id"])}
{card(t["data_title"], _table(t["data_head"], t["data_rows"], t["data_title"]) + f'<p>{e(t["method"])}</p>', t["data_id"])}
{card(t["transfer_title"], f'<p>{e(t["transfer"])}</p>' + _table(t["transfer_head"], t["transfer_rows"], t["transfer_title"]), 'yurt-disi-aktarim' if lang == 'tr' else 'international-transfers')}
{card(t["rights_title"], '<ul class="policy-list">' + ''.join(f'<li>{e(r)}</li>' for r in t["rights"]) + f'</ul><p>{apply_text}</p>')}
{card(t["tech_title"], f'<p>{e(t["tech_note"])}</p>' + _table(t["tech_head"], t["tech_rows"], t["tech_title"]), t["tech_id"])}
{card(t["app_title"], ''.join(item(a, b) for a, b in app_items))}
{card(t["contact_title"], f'<p>{t["contact_text"]} {mail}</p>')}
</div></section>"""
    return web.page(lang, t['title'], t['description'], body, prefix=prefix, current=t['path'], alternate=t['other'])

# ---------------------------------------------------------------- kullanım koşulları (kullanim-kosullari.html, en/terms.html)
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
        'title': 'Terms of Use · Moda Gir', 'h1': 'Terms of Use', 'eyebrow': 'Moda Gir · Terms', 'updated': 'Last updated',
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
<p class="policy-updated">{t["updated"]}: {PRIVACY_UPDATED[lang]}</p>{items}
<section class="policy-card"><h2>{t["contact"]}</h2><p>{t["contact_text"]} <a href="mailto:{email}">{email}</a></p></section>
</div></section>"""
    return web.page(lang, t['title'], t['description'], body, prefix=prefix, current=t['path'], alternate=t['other'])

def pages():
    strategies, articles = load()
    items = list(map(adapt,strategies))
    output = {}
    for path in web.PUBLIC_PAGES:
        if path not in ('index.html', 'en.html'):  # ana sayfalar home_page() ile baştan üretilir
            output[path] = web.public_page(path,items)
    for s,item in zip(strategies,items):
        related = [x for x in items if x['id'] != item['id'] and x['category']==item['category']][:3]
        html = web.article(item,related)
        # Tek okuma sütunu: geri bağlantısı, başlık, özet ve dört adım aynı genişlik ve eksende.
        html = html.replace('<section class="section paper"><div class="wrap"><a class="action back" data-tape-intro',
                            '<section class="section paper"><div class="wrap strategy-read"><a class="action back" data-tape-intro', 1)
        marker = '</section></div>'
        html = html.replace(marker, app_try_card()+marker,1)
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
            sections+=f'<section class="strategy-step"><h2>{e(tr["title"])}</h2>{web.paragraphs(tr["body"])}</section>'
        body=f'<section class="section paper"><div class="wrap strategy-read story-read"><a href="../icerikler.html" class="action back">← Özgün içerikler</a><div class="page-intro"><p class="eyebrow">Hikâye · {a["minutes"]} dk · {e(a["person"])}</p><h1>{e(a["title"])}</h1><p>{e(a["summary"])}</p></div><div class="story-tape" data-tape-story data-invitation="Hikâye moduna gir" hidden></div><div class="article-content"><div class="strategy-flow">{sections}</div><section><h2>Kaynak</h2>{web.paragraphs(a["source"]["note"])}</section>{cta}</div></div></section>'
        output[href]=web.shell(a['title'],a['summary'],body)
    intro='Kurucunun bizzat iletişime geçerek başarılı isimlerden e-posta yoluyla aldığı gerçek odaklanma hikâyeleri ve günlük hayat stratejileri.'
    listing=f'<section class="section paper"><div class="wrap"><div class="page-intro"><p class="eyebrow">Kurucunun seçkisinden · Özgün içerikler</p><h1>Gerçek isimler,<br>gerçek hikâyeler.</h1><p>{intro}</p></div><div class="quote-list">{"".join(cards)}</div></div></section>'
    root_shell=web.shell('Özgün İçerikler',intro,listing)
    root_shell=re.sub(r'(href|src)="\.\./',r'\1="',root_shell)
    output['icerikler.html']=root_shell
    output['hakkinda.html']=about_redirect()
    output['iletisim.html']=contact_page('tr')
    output['en/contact.html']=contact_page('en')
    output['gizlilik.html']=privacy_page('tr')
    output['en/privacy.html']=privacy_page('en')
    output['kullanim-kosullari.html']=terms_page('tr')
    output['en/terms.html']=terms_page('en')
    output['index.html'] = home_page('tr', strategies, articles)
    output['en.html'] = home_page('en', strategies, articles)
    for path, html in output.items():
        for number, strategy in enumerate(strategies,1):
            search = e(" ".join((strategy['title'],web.CATEGORIES[strategy['category']],strategy['summary'],strategy['person'])))
            pattern = r'(<article class="card"[^>]*data-search="' + re.escape(search) + r'"[^>]*><div class="generated-card-cover">)<span class="generated-cover" aria-hidden="true"></span>'
            html = re.sub(pattern, lambda match: match[1]+card_art(strategy, '../' if '/' in path else ''), html)
        output[path] = html
    return {p:decorate(h,'/' in p,p) for p,h in output.items()}

if __name__=='__main__':
    write_covers(load()[0])
    result=pages()
    for path,html in result.items():
        target=ROOT/path
        target.parent.mkdir(exist_ok=True)
        target.write_text(html,encoding='utf-8')
    (ROOT/'web-content-manifest.json').write_text(json.dumps(list(result),ensure_ascii=False,indent=2),encoding='utf-8')
    print(f'{len(result)} web sayfası hazır. Mobil kaynaklar yalnızca okundu.')
