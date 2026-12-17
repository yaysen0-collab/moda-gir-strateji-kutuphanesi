"""Prepares the Firebase Hosting folder (hosting/).

    python -B prepare-hosting.py

firebase.json runs this before every `firebase deploy`. Only the site's files are copied
(an allowlist): the pages in web-content-manifest.json, robots.txt, sitemap.xml and assets/.
The app's remote content files are published under content/ (publish_app_content). App source,
scripts and docs are never published.
If the content changed, regenerate the pages first with `python -B build-web-pages.py`.
"""
import hashlib
import json
from pathlib import Path
import posixpath
import re
import shutil

import web_templates as web

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "hosting"
# The old /hakkinda address moves to /hakkimizda through the 301 in firebase.json (no page file).
SKIP = set()
EXTRA = ("robots.txt", "sitemap.xml", "rss.xml", "llms.txt", "llms-full.txt", "BingSiteAuth.xml")  # Bing Webmaster verification


def main():
    pages = json.loads((ROOT / "web-content-manifest.json").read_text(encoding="utf-8"))
    files = [p for p in pages if p not in SKIP] + list(EXTRA)
    if web.rhythm_open():  # temporary exercise page (web-rhythm/README.md)
        files.append("ritim-egzersizi.html")
    missing = [p for p in files if not (ROOT / p).is_file()]
    if missing or not (ROOT / "assets").is_dir():
        raise SystemExit("Eksik dosya: " + ", ".join(missing or ["assets/"]))

    if OUT.exists():
        shutil.rmtree(OUT)  # only the generated hosting/ folder
    for path in files:
        target = OUT / path
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / path, target)
    shutil.copytree(ROOT / "assets", OUT / "assets", ignore=None if web.rhythm_open() else shutil.ignore_patterns("ritim"))
    published = publish_app_content()
    html_pages = [p for p in files if p.endswith(".html")]
    stamp_assets([OUT / p for p in html_pages])
    changed = clean_links(html_pages)
    left = leftover_html_links(html_pages)
    if left:
        raise SystemExit(".html links left uncleaned: " + ", ".join(sorted(left)[:10]))
    print(f"hosting/ ready: {len(files)} files + assets/ + {published} content JSON ({changed} internal links turned into clean URLs).")


# Content the app fetches without an App Store update (app/src/remote-content.js):
#   https://modagir.app/content/tr/strategies.json   content/strategies.json
#   https://modagir.app/content/tr/articles.json     content/articles.json
#   https://modagir.app/content/en/strategies.json   content/en/strategies.json
#   https://modagir.app/content/en/articles.json     content/en/articles.json
#   https://modagir.app/content/es/…                 content/es/… (app only; the site has no Spanish)
# Same schema as in the app (schemaVersion 1). Content with "hidden": true and its translations
# are not published. CORS and cache headers are in firebase.json (/content/**).
APP_CONTENT = {
    "tr/strategies.json": ("content/strategies.json", "strategies"),
    "tr/articles.json": ("content/articles.json", "articles"),
    "en/strategies.json": ("content/en/strategies.json", "strategies"),
    "en/articles.json": ("content/en/articles.json", "articles"),
    "es/strategies.json": ("content/es/strategies.json", "strategies"),
    "es/articles.json": ("content/es/articles.json", "articles"),
}


def check_translation(lang, name):
    """Release gate: every published strategy and original needs complete English and Spanish, or the app shows another language."""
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
                problems.append(f"strategy {s['id']}: action {i + 1} is missing its questions")
            if a.get("type") == "calendar" and not str(b.get("title", "")).strip():
                problems.append(f"strategy {s['id']}: calendar title missing")
    for a in load("content/articles.json")["articles"]:
        if a.get("hidden"):
            continue
        o = texts_a.get(a["id"])
        if not o:
            problems.append(f"original {a['id']}: no {name} version"); continue
        if not str(o.get("title", "")).strip() or not str(o.get("summary", "")).strip():
            problems.append(f"original {a['id']}: title/summary missing")
        if len(o.get("sections", [])) != len(a["sections"]):
            problems.append(f"original {a['id']}: different number of sections")
    if problems:
        raise SystemExit(f"{name} content incomplete, publishing stopped:\n  " + "\n  ".join(problems))


def publish_app_content():
    check_translation("en", "English")
    check_translation("es", "Spanish")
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


# Firebase has cleanUrls on and trailingSlash off: /stratejiler/x.html and /stratejiler/x/
# redirect with a 301 to /stratejiler/x. The source pages use .html links for local preview
# (file://); in the published copy every internal link becomes the clean URL that matches
# sitemap.xml and the canonical exactly and answers 200 directly. So Google never meets a
# redirect ("Page with redirect") on an internal link.
REDIRECTED = {"hakkinda": "hakkimizda"}  # the 301 redirects in firebase.json
LINK_ATTR = re.compile(r'(\b(?:href|action)=")([^"]*?\.html)([?#][^"]*)?"')
SITE = "https://modagir.app/"


def clean_path(page, target):
    """Turns a page's .html link into a clean root-relative URL; None for an external link."""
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
    # Two fixed links inside JS (the newsletter card and the privacy link in the cookie notice).
    for js, fix in (
        ("assets/js/newsletter.js", lambda s: re.sub(r'(link:\s*")([\w/-]+)\.html"', r'\1/\2"', s)),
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
    for js in ("assets/js/newsletter.js", "assets/js/site.js"):
        path = OUT / js
        if path.is_file() and re.search(r'(?:link|page):\s*"[\w/-]+\.html', path.read_text(encoding="utf-8")):
            left.add(js)
    return left


def stamp_assets(pages):
    """Adds ?v= from a content hash to CSS/JS links: an old stylesheet in the browser cache
    never meets new HTML (CSS/JS are cached for an hour)."""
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
