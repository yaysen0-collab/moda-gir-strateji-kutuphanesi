"""Read-only mobile content import. Writes only web HTML and web manifest."""
import json
from pathlib import Path
from html import escape as e
from urllib.parse import quote
import re
import yonetim as web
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

def app_try_card(title=APP_TRY_TITLE, text=APP_TRY_TEXT):
    link = app_link()
    return (f'<div class="app-try" data-app-try><div class="app-try-tape" aria-hidden="true"><span class="app-try-label">MODA GİR · iOS</span>'
            '<span class="app-try-reels"><i></i><span class="app-try-window"></span><i></i></span></div>'
            f'<h3>{e(title)}</h3><p>{e(text)}</p><ul class="app-try-list"><li>Tek dokunuşla Rahatsız Etme</li><li>Çalışma kartları &amp; notlar</li><li>Kasetli odak ritüeli</li></ul>'
            f'<a class="app-try-button" href="{e(link["href"])}"{link_attrs(link)}><span class="app-try-play" aria-hidden="true">▶</span>'
            f'<span><strong>{e(link["label"])}</strong><small>{e(link["meta"])}</small></span></a></div>')

def worksheet_page(s, item):
    """calisma-kartlari/<slug>.html: the questions as a read-only preview, then the app card."""
    questions = ''.join(f'<li><strong>{e(q)}</strong></li>' for q in item['worksheet'].splitlines() if q.strip())
    return web.shell(item['title'] + ' · Çalışma kartı', 'Bu stratejinin çalışma kartı soruları; kartları Moda Gir uygulamasında doldur.', f"""
<section class="section paper"><div class="wrap"><a class="action back" href="../stratejiler/{s["slug"]}.html">← Stratejiye dön</a>
<div class="page-intro"><p class="eyebrow">Moda Gir · Çalışma kartı</p><h1>{e(item["title"])}</h1>
<p>Bu kartlardaki sorulara Moda Gir uygulamasında yanıt verebilir, notlarını cihazında saklayabilirsin.</p></div>
<div class="article-content"><section class="strategy-step"><h2>Kartlardaki sorular</h2><ol class="worksheet-preview">{questions}</ol>{app_try_card()}</section></div></div></section>""", worksheet=True)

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


def card_art(strategy, number):
    theme = strategy.get('theme','')
    variant = 'begin' if theme=='baslama' else 'prepare' if theme=='hazirlik' else 'focus'
    labels = {'begin':('İlk adımı at.','BAŞLANGIÇ'), 'prepare':('Doğru anı yakala.','HAZIRLIK'), 'focus':('Dikkatine yer aç.','ODAK')}
    caption, tag = labels[variant]
    drawings = {
        'focus':'<circle cx="120" cy="88" r="63"/><circle cx="120" cy="88" r="40"/><circle cx="120" cy="88" r="15" fill="currentColor"/><path d="M120 10v24m0 108v24M42 88h24m108 0h24"/>',
        'begin':'<path d="M37 143V99h51V70h51V40h51"/><path d="M151 40h39v39M108 119l82-79"/><circle cx="37" cy="143" r="9" fill="currentColor"/>',
        'prepare':'<circle cx="120" cy="88" r="62"/><path d="M120 26v15m62 47h-15m-47 62v-15M58 88h15m47 0 28-30m-28 30v-37"/><circle cx="120" cy="88" r="6" fill="currentColor"/><path d="m190 18 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill="currentColor"/>'
    }
    return f'<span class="strategy-art strategy-art--{variant}" aria-hidden="true"><span class="art-meta"><span>{number:02}</span><span>{tag}</span></span><svg viewBox="0 0 240 176" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">{drawings[variant]}</svg><span class="art-caption">{caption}</span><span class="art-orbit"></span></span>'


def app_promo():
    return '''<section class="section app-launch" id="uygulama" aria-labelledby="app-launch-title"><div class="wrap"><div class="app-launch-panel"><div class="app-launch-copy"><p class="eyebrow">Moda Gir · Çok yakında</p><h2 id="app-launch-title">Biraz daha az gürültü.<br><em>Biraz daha sen.</em></h2><p>Sevdiğin stratejiler ve kendi odak alanın, yakında cebinde. Moda Gir uygulaması için hazırlanıyoruz.</p><div class="app-store-soon"><svg aria-hidden="true" viewBox="0 0 24 28" fill="currentColor"><path d="M17 6c1-1 2-3 2-5-2 0-4 1-5 2-1 1-2 3-2 5 2 0 4-1 5-2ZM21 16c0-3 2-5 3-5-1-2-3-3-5-3-2 0-3 1-5 1s-3-1-5-1c-3 0-6 3-6 7 0 3 1 7 3 10 1 2 2 3 4 3s3-1 5-1 3 1 5 1c2 0 3-2 4-4 1-2 2-4 2-4-3-1-5-2-5-4Z"/></svg><span><small>Uygulamamız yakında</small><strong>App Store’da</strong></span><span class="soon-dot" aria-hidden="true"></span></div></div><div class="app-launch-visual"><span class="app-orbit app-orbit--one" aria-hidden="true"></span><span class="app-orbit app-orbit--two" aria-hidden="true"></span><span class="app-spark" aria-hidden="true">✦</span><img src="assets/images/moda-gir-app-icon.png" width="512" height="512" alt="Moda Gir uygulama logosu" loading="lazy"><span class="app-icon-caption">Kendi moduna geç.</span></div></div></div></section>'''


def pages():
    strategies, articles = load()
    items = list(map(adapt,strategies))
    output = {}
    for path in web.PUBLIC_PAGES:
        output[path] = web.public_page(path,items)
    for s,item in zip(strategies,items):
        related = [x for x in items if x['id'] != item['id'] and x['category']==item['category']][:3]
        html = web.article(item,related)
        marker = '</section></div>'
        html = html.replace(marker, app_try_card()+marker,1)
        html = html.replace('>Yazdırılabilir çalışma kartı <', '>Çalışma kartı sorularına göz at <')
        output[f'stratejiler/{s["slug"]}.html'] = html
        if item['worksheet']:
            output[f'calisma-kartlari/{s["slug"]}.html'] = worksheet_page(s, item)
    cards=[]
    for a in articles:
        href=f'icerikler/{a["slug"]}.html'
        cards.append(f'<article class="card"><div class="card-body"><p class="label">Hikâye · {a["minutes"]} dk</p><h3><a href="{href}">{e(a["title"])}</a></h3><p>{e(a["summary"])}</p><p class="credit">{e(a["person"])}</p><a class="action" href="{href}">Hikâyeyi oku →</a></div></article>')
        sections=''.join(f'<section class="strategy-step"><h2>{e(s["heading"])}</h2>{web.paragraphs(s["body"])}</section>' for s in a['sections'])
        related=next((s for s in strategies if s['slug']==a.get('relatedStrategy')),None)
        cta=f'<a class="action" href="../stratejiler/{related["slug"]}.html">İlgili strateji: {e(related["title"])} →</a>' if related else ''
        if a.get('try'):  # an article's own "Dene" (e.g. Bager Akbay): the app card, as in the app
            tr=a['try']
            sections+=f'<section class="strategy-step"><h2>{e(tr["title"])}</h2>{web.paragraphs(tr["body"])}{app_try_card("Bu Ritüeli Moda Gir Uygulamasında Dene")}</section>'
        body=f'<section class="section paper"><div class="wrap"><a href="../icerikler.html" class="action back">← Özgün içerikler</a><div class="page-intro"><p class="eyebrow">Hikâye · {a["minutes"]} dk · {e(a["person"])}</p><h1>{e(a["title"])}</h1><p>{e(a["summary"])}</p></div><div class="article-content"><div class="strategy-flow">{sections}</div><section><h2>Kaynak</h2>{web.paragraphs(a["source"]["note"])}</section>{cta}</div></div></section>'
        output[href]=web.shell(a['title'],a['summary'],body)
    intro='Kurucunun bizzat iletişime geçerek başarılı isimlerden e-posta yoluyla aldığı gerçek odaklanma hikâyeleri ve günlük hayat stratejileri.'
    listing=f'<section class="section paper"><div class="wrap"><div class="page-intro"><p class="eyebrow">Kurucunun seçkisinden · Özgün içerikler</p><h1>Gerçek isimler,<br>gerçek hikâyeler.</h1><p>{intro}</p></div><div class="cards">{"".join(cards)}</div></div></section>'
    root_shell=web.shell('Özgün İçerikler',intro,listing)
    root_shell=re.sub(r'(href|src)="\.\./',r'\1="',root_shell)
    output['icerikler.html']=root_shell
    output['hakkinda.html']=about_redirect()
    gates=[('iyi-giderken-durma-teknigi','Başlayamıyorum, gözümde büyüyor','5 dakikalık ilk adım'),('surekli-yari-dikkat-tuzagi','Telefon elimden düşmüyor','Bildirimlerini kapat ve moda gir'),('acik-donguleri-kapat-zeigarnik-etkisi','Kafam çok dolu, nereden başlasam?','Zihin boşaltma kartı')]
    gate_html=''.join(f'<a class="web-gate" href="stratejiler/{slug}.html"><strong>{label}</strong><span>{hint} →</span></a>' for slug,label,hint in gates)
    home_listing = listing.replace('<h1>', '<h2>').replace('</h1>', '</h2>')
    # The home "App Store'da" badge follows the same link as the app card.
    link=app_link(); store=app_config()[0]
    promo=app_promo().replace('<div class="app-store-soon">', f'<a class="app-store-soon" href="{e(link["href"])}"{link_attrs(link)}>',1)
    promo=promo.replace('<span class="soon-dot" aria-hidden="true"></span></div>', '<span class="soon-dot" aria-hidden="true"></span></a>',1)
    if store: promo=promo.replace('<small>Uygulamamız yakında</small>','<small>Şimdi indir</small>',1).replace('Moda Gir · Çok yakında','Moda Gir · iOS',1)
    additions=promo+f'<section class="section paper" id="nereden-baslasam"><div class="wrap"><p class="eyebrow">Bugün nereden başlayalım?</p><h2>Sana uyan ilk adımı bul.</h2><div class="web-gates">{gate_html}</div></div></section>{home_listing}'
    home=output['index.html']
    home=re.sub(r'<section class="section app-launch"[\s\S]*?</section>', '', home)
    if 'id="nereden-baslasam"' in home:
        home=re.sub(r'<section class="section paper" id="nereden-baslasam">[\s\S]*?(?=</main>)','',home,count=1)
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
            html = re.sub(pattern, lambda match: match[1]+card_art(strategy,number), html)
            if path=='index.html' and strategy['slug'] in short_titles:
                original=f'<h3><a href="stratejiler/{strategy["slug"]}.html">{e(strategy["title"])}</a></h3>'
                html=html.replace(original,f'<h3><a href="stratejiler/{strategy["slug"]}.html">{short_titles[strategy["slug"]]}</a></h3>')
        output[path] = html
    return {p:decorate(h,'/' in p,p) for p,h in output.items()}

if __name__=='__main__':
    result=pages()
    for path,html in result.items():
        target=ROOT/path
        target.parent.mkdir(exist_ok=True)
        target.write_text(html,encoding='utf-8')
    (ROOT/'web-content-manifest.json').write_text(json.dumps(list(result),ensure_ascii=False,indent=2),encoding='utf-8')
    print(f'{len(result)} web sayfası hazır. Mobil kaynaklar yalnızca okundu.')
