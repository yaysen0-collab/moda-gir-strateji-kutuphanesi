"""Firebase Hosting için yayın klasörünü (hosting/) hazırlar.

    python -B web-hazirla.py

firebase.json bunu her `firebase deploy` öncesinde kendiliğinden çalıştırır. Yalnızca sitenin
dosyaları kopyalanır (izin listesi): web-content-manifest.json içindeki sayfalar, robots.txt,
sitemap.xml ve assets/. Uygulamanın uzaktan içerik dosyaları content/ altında yayınlanır
(publish_app_content). Uygulama kaynağı, betikler ve belgeler yayına girmez.
İçerik değiştiyse önce `python -B web-icerik-aktar.py` ile sayfaları yeniden üret.
"""
import hashlib
import json
from pathlib import Path
import posixpath
import re
import shutil

import web_sablon as web

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "hosting"
# Eski /hakkinda adresini firebase.json'daki 301 yönlendirmesi /hakkimizda'ya taşır (sayfa dosyası yok).
SKIP = set()
EXTRA = ("robots.txt", "sitemap.xml", "rss.xml", "llms.txt", "llms-full.txt", "BingSiteAuth.xml")  # Bing Webmaster doğrulaması


def main():
    pages = json.loads((ROOT / "web-content-manifest.json").read_text(encoding="utf-8"))
    files = [p for p in pages if p not in SKIP] + list(EXTRA)
    if web.ritim_acik():  # geçici egzersiz sayfası (web-ritim/README.md)
        files.append("ritim-egzersizi.html")
    missing = [p for p in files if not (ROOT / p).is_file()]
    if missing or not (ROOT / "assets").is_dir():
        raise SystemExit("Eksik dosya: " + ", ".join(missing or ["assets/"]))

    if OUT.exists():
        shutil.rmtree(OUT)  # yalnızca üretilen hosting/ klasörü
    for path in files:
        target = OUT / path
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / path, target)
    shutil.copytree(ROOT / "assets", OUT / "assets", ignore=None if web.ritim_acik() else shutil.ignore_patterns("ritim"))
    published = publish_app_content()
    html_pages = [p for p in files if p.endswith(".html")]
    stamp_assets([OUT / p for p in html_pages])
    changed = clean_links(html_pages)
    left = leftover_html_links(html_pages)
    if left:
        raise SystemExit("Temizlenmemiş .html bağlantısı kaldı: " + ", ".join(sorted(left)[:10]))
    print(f"hosting/ hazır: {len(files)} dosya + assets/ + {published} içerik JSON ({changed} iç bağlantı temiz URL'ye çevrildi).")


# Uygulamanın App Store güncellemesi olmadan çektiği içerik (app/src/remote-content.js):
#   https://modagir.app/content/tr/strategies.json   content/strategies.json
#   https://modagir.app/content/tr/articles.json     content/articles.json
#   https://modagir.app/content/en/strategies.json   content/en/strategies.json
#   https://modagir.app/content/en/articles.json     content/en/articles.json
#   https://modagir.app/content/es/…                 content/es/… (yalnızca uygulama; sitenin İspanyolcası yok)
# Şema uygulamadakiyle aynı (schemaVersion 1). "hidden": true olan içerik ve çevirileri
# yayına girmez. CORS ve önbellek başlıkları firebase.json'da (/content/**).
APP_CONTENT = {
    "tr/strategies.json": ("content/strategies.json", "strategies"),
    "tr/articles.json": ("content/articles.json", "articles"),
    "en/strategies.json": ("content/en/strategies.json", "strategies"),
    "en/articles.json": ("content/en/articles.json", "articles"),
    "es/strategies.json": ("content/es/strategies.json", "strategies"),
    "es/articles.json": ("content/es/articles.json", "articles"),
}


def check_translation(lang, name):
    """Yayın kapısı: yayındaki her strateji ve içeriğin İngilizcesi ve İspanyolcası tam olmalı, yoksa uygulamada başka dil görünür."""
    load = lambda p: json.loads((ROOT / p).read_text(encoding="utf-8"))
    problems = []
    texts_s, texts_a = load(f"content/{lang}/strategies.json")["strategies"], load(f"content/{lang}/articles.json")["articles"]
    for s in load("content/strategies.json")["strategies"]:
        o = texts_s.get(s["id"])
        if not o:
            problems.append(f"strateji {s['id']}: {name}si yok"); continue
        need = ["title", "summary"] + [f"steps.{k}.{f}" for k in ("discover", "understand", "adapt", "try") for f in ("title", "body")]
        for path in need:
            v = o
            for part in path.split("."):
                v = v.get(part) if isinstance(v, dict) else None
            if not (isinstance(v, str) and v.strip()):
                problems.append(f"strateji {s['id']}: {path} eksik")
        actions = (o.get("steps", {}).get("try", {}) or {}).get("actions", [])
        for i, a in enumerate(s["steps"]["try"]["actions"]):
            b = actions[i] if i < len(actions) else {}
            if not str(b.get("label", "")).strip():
                problems.append(f"strateji {s['id']}: aksiyon {i + 1} etiketi eksik")
            if a.get("type") == "reflect" and len(b.get("prompts", [])) != len(a.get("prompts", [])):
                problems.append(f"strateji {s['id']}: aksiyon {i + 1} soruları eksik")
            if a.get("type") == "calendar" and not str(b.get("title", "")).strip():
                problems.append(f"strateji {s['id']}: takvim başlığı eksik")
    for a in load("content/articles.json")["articles"]:
        if a.get("hidden"):
            continue
        o = texts_a.get(a["id"])
        if not o:
            problems.append(f"içerik {a['id']}: {name}si yok"); continue
        if not str(o.get("title", "")).strip() or not str(o.get("summary", "")).strip():
            problems.append(f"içerik {a['id']}: başlık/özet eksik")
        if len(o.get("sections", [])) != len(a["sections"]):
            problems.append(f"içerik {a['id']}: bölüm sayısı farklı")
    if problems:
        raise SystemExit(f"{name} içerik eksik, yayın durdu:\n  " + "\n  ".join(problems))


def publish_app_content():
    check_translation("en", "İngilizce")
    check_translation("es", "İspanyolca")
    hidden = {a["id"] for a in json.loads((ROOT / "content/articles.json").read_text(encoding="utf-8"))["articles"] if a.get("hidden")}
    for target, (source, key) in APP_CONTENT.items():
        doc = json.loads((ROOT / source).read_text(encoding="utf-8"))
        if doc.get("schemaVersion") != 1:
            raise SystemExit(f"{source}: schemaVersion 1 bekleniyor")
        items = doc[key]
        if isinstance(items, list):
            doc[key] = [x for x in items if x.get("id") not in hidden]
        else:
            doc[key] = {k: v for k, v in items.items() if k not in hidden}
        doc.pop("note", None)
        path = OUT / "content" / target
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(doc, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return len(APP_CONTENT)


# Firebase'de cleanUrls açık ve trailingSlash kapalı: /stratejiler/x.html ve /stratejiler/x/
# adresleri 301 ile /stratejiler/x'e yönlenir. Kaynak sayfalar yerel önizleme (file://) için
# .html bağlantıları kullanır; yayına giden kopyada her iç bağlantı, sitemap.xml ve canonical ile
# birebir aynı olan ve doğrudan 200 dönen temiz URL'ye çevrilir. Böylece Google hiçbir iç
# bağlantıda yönlendirmeye ("Yönlendirme sayfası") düşmez.
REDIRECTED = {"hakkinda": "hakkimizda"}  # firebase.json'daki 301 yönlendirmeleri
LINK_ATTR = re.compile(r'(\b(?:href|action)=")([^"]*?\.html)([?#][^"]*)?"')
SITE = "https://modagir.app/"


def clean_path(page, target):
    """Bir sayfadaki .html bağlantısını kökten başlayan temiz URL'ye çevirir; dış bağlantıda None."""
    if target.startswith(SITE):
        rel = target[len(SITE):]
    elif re.match(r"^[a-z][a-z\d+.-]*:|^//", target, re.I):
        return None
    elif target.startswith("/"):
        rel = target.lstrip("/")
    else:
        rel = posixpath.normpath(posixpath.join(posixpath.dirname(page), target))
    if rel.startswith(".."):
        return None
    rel = rel[: -len(".html")]
    if rel == "index" or rel.endswith("/index"):
        rel = rel[: -len("index")]
    rel = REDIRECTED.get(rel, rel)
    return "/" + rel


def clean_links(pages):
    count = 0
    for page in pages:
        path = OUT / page
        html = path.read_text(encoding="utf-8")

        def repl(m):
            nonlocal count
            clean = clean_path(page, m.group(2))
            if clean is None:
                return m.group(0)
            count += 1
            return f'{m.group(1)}{clean}{m.group(3) or ""}"'

        new = LINK_ATTR.sub(repl, html)
        if new != html:
            path.write_text(new, encoding="utf-8")
    # JS içindeki iki sabit bağlantı (bülten kartı ve çerez bildirimindeki gizlilik bağlantısı).
    for js, fix in (
        ("assets/js/bulten.js", lambda s: re.sub(r'(link:\s*")([\w/-]+)\.html"', r'\1/\2"', s)),
        ("assets/js/site.js", lambda s: re.sub(r'(page:\s*")([\w/-]+)\.html(#[\w-]*)?"', r'\1\2\3"', s)),
    ):
        path = OUT / js
        if path.is_file():
            text = path.read_text(encoding="utf-8")
            new = fix(text)
            if new != text:
                count += 1
                path.write_text(new, encoding="utf-8")
    return count


def leftover_html_links(pages):
    left = set()
    for page in pages:
        for m in LINK_ATTR.finditer((OUT / page).read_text(encoding="utf-8")):
            if clean_path(page, m.group(2)) is not None:
                left.add(f"{page} → {m.group(2)}")
    for js in ("assets/js/bulten.js", "assets/js/site.js"):
        path = OUT / js
        if path.is_file() and re.search(r'(?:link|page):\s*"[\w/-]+\.html', path.read_text(encoding="utf-8")):
            left.add(js)
    return left


def stamp_assets(pages):
    """CSS/JS bağlantılarına içerik özetinden ?v= ekler: tarayıcı önbelleğindeki eski bir stil
    dosyası yeni HTML ile hiçbir zaman eşleşmez (CSS/JS bir saat önbellekte tutulur)."""
    versions = {}
    def version(path):
        if path not in versions:
            versions[path] = hashlib.sha256((ROOT / path).read_bytes()).hexdigest()[:10]
        return versions[path]
    pattern = re.compile(r'((?:href|src)="((?:\.\./)*)(assets/(?:css|js)/[\w.-]+\.(?:css|js)))(?:\?v=[0-9a-f]+)?"')
    for page in pages:
        html = page.read_text(encoding="utf-8")
        stamped = pattern.sub(lambda m: f'{m.group(1)}?v={version(m.group(3))}"', html)
        if stamped != html:
            page.write_text(stamped, encoding="utf-8")


if __name__ == "__main__":
    main()
