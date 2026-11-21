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
    return json.loads((ROOT/'content/strategies.json').read_text(encoding='utf-8'))['strategies'], json.loads((ROOT/'content/articles.json').read_text(encoding='utf-8'))['articles']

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

def decorate(html, nested=False, current=""):
    prefix = '../' if nested else ''
    # The browser tools script is gone (see app_try_card); drop it from pages written earlier.
    html = re.sub(r'<script defer src="(?:\.\./)?assets/js/web-content\.js"></script>', '', html)
    if 'assets/css/web-content.css' not in html:
        html = html.replace('</head>', f'<link rel="stylesheet" href="{prefix}assets/css/web-content.css"></head>')
    links = [('index.html','Ana Sayfa'),('stratejiler.html','Stratejileri Keşfet'),('icerikler.html','Özgün İçerikler'),('kategoriler.html','Kategoriler'),('hakkimizda.html','Hakkımızda'),('index.html#bulten','Bülten')]
    nav = ''.join(f'<a href="{prefix}{href}"'+(' aria-current="page"' if current==href else '')+f'>{label}</a>' for href,label in links)
    html = re.sub(r'<nav aria-label="Ana menü">[\s\S]*?</nav>',lambda _: '<nav aria-label="Ana menü">'+nav+'</nav>',html,count=1)
    return html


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

def quote_card(article, number):
    c = palette(article.get('accentColor') or '#4936B9')
    href = f'icerikler/{article["slug"]}.html'
    ink = '#1A1230' if c['light'] else '#FFFFFF'
    on_ink = '#FFFFFF' if c['light'] else c['deep']  # "Hikâyeyi Oku" düğmesindeki yazı
    quote = story_quote(article)
    size = 'is-short' if len(quote) < 40 else 'is-long' if len(quote) > 110 else ''
    role = f'<small>{e(article["role"])}</small>' if article.get('role') else ''
    return (f'<article class="quote-card {size}" style="--q-deep:{c["deep"]};--q:{c["mid"]};--q-bright:{c["bright"]};--q-ink:{ink};--q-on-ink:{on_ink}">'
            f'<div class="quote-head"><p class="quote-person"><strong>{e(article["person"])}</strong>{role}</p>'
            f'<span class="quote-tape">{CASSETTE_ICON}Arşiv Nº {number:02}</span></div>'
            f'<blockquote class="quote-text"><p>“{e(quote)}”</p></blockquote>'
            f'<div class="quote-foot"><p>{e(article["summary"])}</p>'
            f'<a class="quote-link" href="{href}">Hikâyeyi Oku <span aria-hidden="true">→</span></a></div></article>')

def app_promo():
    return '''<section class="section app-launch" id="uygulama" aria-labelledby="app-launch-title"><div class="wrap"><div class="app-launch-panel"><div class="app-launch-copy"><p class="eyebrow">Moda Gir · Çok yakında</p><h2 id="app-launch-title">Biraz daha az gürültü.<br><em>Biraz daha sen.</em></h2><p>Sevdiğin stratejiler ve kendi odak alanın, yakında cebinde. Moda Gir uygulaması için hazırlanıyoruz.</p><div class="app-store-soon"><svg aria-hidden="true" viewBox="0 0 24 28" fill="currentColor"><path d="M17 6c1-1 2-3 2-5-2 0-4 1-5 2-1 1-2 3-2 5 2 0 4-1 5-2ZM21 16c0-3 2-5 3-5-1-2-3-3-5-3-2 0-3 1-5 1s-3-1-5-1c-3 0-6 3-6 7 0 3 1 7 3 10 1 2 2 3 4 3s3-1 5-1 3 1 5 1c2 0 3-2 4-4 1-2 2-4 2-4-3-1-5-2-5-4Z"/></svg><span><small>Uygulamamız yakında</small><strong>App Store’da</strong></span><span class="soon-dot" aria-hidden="true"></span></div></div><div class="app-launch-visual"><span class="app-orbit app-orbit--one" aria-hidden="true"></span><span class="app-orbit app-orbit--two" aria-hidden="true"></span><span class="app-spark" aria-hidden="true">✦</span><img src="assets/images/moda-gir-app-icon-512.png" srcset="assets/images/moda-gir-app-icon-512.png 512w, assets/images/moda-gir-app-icon-1024.png 1024w" sizes="(max-width:700px) 138px, 158px" width="512" height="512" alt="Moda Gir uygulama logosu" loading="lazy" decoding="async"><span class="app-icon-caption">Kendi moduna geç.</span></div></div></div></section>'''


def pages():
    strategies, articles = load()
    items = list(map(adapt,strategies))
    output = {}
    for path in web.PUBLIC_PAGES:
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
            sections+=f'<section class="strategy-step"><h2>{e(tr["title"])}</h2>{web.paragraphs(tr["body"])}{app_try_card("Bu Ritüeli Moda Gir Uygulamasında Dene")}</section>'
        body=f'<section class="section paper"><div class="wrap"><a href="../icerikler.html" class="action back">← Özgün içerikler</a><div class="page-intro"><p class="eyebrow">Hikâye · {a["minutes"]} dk · {e(a["person"])}</p><h1>{e(a["title"])}</h1><p>{e(a["summary"])}</p></div><div class="article-content"><div class="strategy-flow">{sections}</div><section><h2>Kaynak</h2>{web.paragraphs(a["source"]["note"])}</section>{cta}</div></div></section>'
        output[href]=web.shell(a['title'],a['summary'],body)
    intro='Kurucunun bizzat iletişime geçerek başarılı isimlerden e-posta yoluyla aldığı gerçek odaklanma hikâyeleri ve günlük hayat stratejileri.'
    listing=f'<section class="section paper"><div class="wrap"><div class="page-intro"><p class="eyebrow">Kurucunun seçkisinden · Özgün içerikler</p><h1>Gerçek isimler,<br>gerçek hikâyeler.</h1><p>{intro}</p></div><div class="quote-list">{"".join(cards)}</div></div></section>'
    root_shell=web.shell('Özgün İçerikler',intro,listing)
    root_shell=re.sub(r'(href|src)="\.\./',r'\1="',root_shell)
    output['icerikler.html']=root_shell
    output['hakkinda.html']=about_redirect()
    # Ana sayfadaki özgün içerik listesi; id, yeniden üretimde bölümü bulup yenilemek için.
    home_listing = listing.replace('<h1>', '<h2>').replace('</h1>', '</h2>').replace('<section class="section paper">', '<section class="section paper" id="ozgun-icerikler">', 1)
    # The home "App Store'da" badge follows the same link as the app card.
    link=app_link(); store=app_config()[0]
    promo=app_promo().replace('<div class="app-store-soon">', f'<a class="app-store-soon" href="{e(link["href"])}"{link_attrs(link)}>',1)
    promo=promo.replace('<span class="soon-dot" aria-hidden="true"></span></div>', '<span class="soon-dot" aria-hidden="true"></span></a>',1)
    if store: promo=promo.replace('<small>Uygulamamız yakında</small>','<small>Şimdi indir</small>',1).replace('Moda Gir · Çok yakında','Moda Gir · iOS',1)
    additions=promo
    home=output['index.html']
    home=re.sub(r'<section class="section app-launch"[\s\S]*?</section>', '', home)
    # Önceki üretimden kalan ana sayfa eklerini (eski "Sana uyan ilk adımı bul" dahil) </main>'e kadar sil.
    # Önceki üretimin ana sayfa eklerini sil: eski "Sana uyan ilk adımı bul" (</main>'e kadar) ve içerik listesi.
    home=re.sub(r'<section class="section paper" id="nereden-baslasam">[\s\S]*?(?=</main>)','',home,count=1)
    home=re.sub(r'<section class="section paper" id="ozgun-icerikler">[\s\S]*?</section>','',home,count=1)
    featured_end=re.search(r'<section class="section dark featured">[\s\S]*?</section>',home)
    if not featured_end:
        raise SystemExit('Ana sayfada "Öne çıkan stratejiler" bölümü bulunamadı.')
    home=home[:featured_end.end()]+home_listing+home[featured_end.end():]
    output['index.html']=home.replace('</main>',additions+'</main>')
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
