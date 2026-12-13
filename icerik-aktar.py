"""Moda Gir içeriğini doğrular. İçerik doğrudan kodda düzenlenir:
content/strategies.json (stratejiler) ve content/articles.json (özgün içerikler).

    python icerik-aktar.py --kontrol  # strategies.json + articles.json doğrular (npm run icerik)

Şema açıklaması için content/README.md dosyasına bak.
"""
import argparse
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
CATEGORIES = {
    "odaklanma": "Odaklanma", "karar-verme": "Karar Verme", "ogrenme": "Öğrenme",
    "zaman-yonetimi": "Zaman Yönetimi", "disiplin": "Disiplin", "yaraticilik": "Yaratıcılık",
}
CONTENT = ROOT / "content"
ARTICLE_COVERS = ROOT / "app" / "assets" / "kapaklar"  # özgün içerik kapak fotoğrafları
STRATEGY_PHOTOS = ROOT / "app" / "assets" / "stratejiler"  # strateji kapak fotoğrafları (uygulama)
OUTPUT = CONTENT / "strategies.json"
ARTICLES = CONTENT / "articles.json"
ARTICLE_KINDS = {"hikaye", "makale"}
THEMES = ("dikkat", "baslama", "hazirlik", "zihin", "planlama")  # Uygulamadaki kapak stili (isteğe bağlı)
SCHEMA_VERSION = 1

STEP_KEYS = ("discover", "understand", "adapt", "try")
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
ARTICLE_COVER = re.compile(r"[a-z0-9-]+\.(?:jpg|png|webp)")
COVER_NAME = re.compile(r"kapak-[a-z0-9-]+-[a-f0-9]{12}\.(?:jpg|png|webp)")
TIME = re.compile(r"(?:[01]\d|2[0-3]):[0-5]\d")
HEX_COLOR = re.compile(r"#[0-9A-Fa-f]{6}")

AMBIENT_SOUNDS = {"rain", "fire"}  # gerçek kayıtlar: app/public/audio/yagmur.wav, ates.wav
MOVE_EXERCISES = {"squat"}


# ---------------------------------------------------------------- doğrulama

class Invalid(ValueError):
    pass


def https_url(value):
    if not isinstance(value, str) or re.search(r"[\\\s\x00-\x1f\x7f]", value):
        return False
    try:
        url = urlsplit(value)
        return (url.scheme == "https" and bool(url.hostname) and url.username is None
                and url.password is None and url.port != 0)
    except ValueError:
        return False


def check(condition, where, message):
    if not condition:
        raise Invalid(f"{where}: {message}")


def keys(value, where, required, optional=()):
    check(isinstance(value, dict), where, "nesne olmalı.")
    missing = set(required) - value.keys()
    extra = value.keys() - set(required) - set(optional)
    check(not missing, where, f"eksik alan: {', '.join(sorted(missing))}.")
    check(not extra, where, f"tanınmayan alan: {', '.join(sorted(extra))}.")


def text(value, where, limit, required=True):
    check(isinstance(value, str), where, "metin olmalı.")
    check(len(value) <= limit, where, f"en fazla {limit} karakter olabilir.")
    if required:
        check(value.strip(), where, "boş olamaz.")


def integer(value, where, low, high):
    check(isinstance(value, int) and not isinstance(value, bool) and low <= value <= high,
          where, f"{low}–{high} arasında bir tam sayı olmalı.")


def validate_action(action, where):
    check(isinstance(action, dict), where, "nesne olmalı.")
    kind = action.get("type")
    if kind == "focus":
        keys(action, where, ("type", "label", "minutes", "silence", "keepAwake"))
        integer(action["minutes"], f"{where}.minutes", 1, 180)
        check(isinstance(action["silence"], bool), f"{where}.silence", "true veya false olmalı.")
        check(isinstance(action["keepAwake"], bool), f"{where}.keepAwake", "true veya false olmalı.")
    elif kind == "calendar":
        keys(action, where, ("type", "label", "title", "minutes", "dayOffset", "time"))
        text(action["title"], f"{where}.title", 120)
        integer(action["minutes"], f"{where}.minutes", 5, 240)
        integer(action["dayOffset"], f"{where}.dayOffset", 0, 30)
        check(isinstance(action["time"], str) and TIME.fullmatch(action["time"]),
              f"{where}.time", "SS:DD biçiminde olmalı (ör. 18:00).")
    elif kind == "reflect":
        keys(action, where, ("type", "label", "prompts"))
        prompts = action["prompts"]
        check(isinstance(prompts, list) and 1 <= len(prompts) <= 5, f"{where}.prompts", "1–5 soru içermeli.")
        for index, prompt in enumerate(prompts):
            text(prompt, f"{where}.prompts[{index}]", 200)
    elif kind == "silence":
        # Sayaçsız: yalnızca Rahatsız Etme'yi açar, telefonu bırakma ritüeli.
        keys(action, where, ("type", "label"))
    elif kind == "gaze":
        # Tam ekran odak noktası: yazısız, sayaçsız görsel sabitleme.
        keys(action, where, ("type", "label"))
    elif kind == "ambient":
        # Süresiz, çevrimdışı sentezlenen arka plan sesi.
        keys(action, where, ("type", "label", "sound"))
        check(action["sound"] in AMBIENT_SOUNDS, f"{where}.sound", f"{', '.join(sorted(AMBIENT_SOUNDS))} olmalı.")
    elif kind == "move":
        # Satır içi SVG hareket animasyonu + süre sayacı (dosya indirmez, yalnızca CSS transform).
        keys(action, where, ("type", "label", "exercise", "seconds"))
        check(action["exercise"] in MOVE_EXERCISES, f"{where}.exercise", f"{', '.join(sorted(MOVE_EXERCISES))} olmalı.")
        integer(action["seconds"], f"{where}.seconds", 30, 600)
    elif kind == "tactile-beat":
        # Tam ekran ritim egzersizi: 45 sn "tik tak", sesi duyunca dokunma, sonunda eşleşme oranı.
        keys(action, where, ("type", "label"))
    else:
        raise Invalid(f"{where}.type: focus, calendar, reflect, silence, gaze, ambient veya move olmalı.")
    text(action["label"], f"{where}.label", 60)


def validate_strategy(item, where, content_dir):
    keys(item, where, ("id", "slug", "title", "category", "summary", "minutes", "person",
                       "source", "intents", "cover", "sample", "steps"), optional=("theme", "accentColor", "photo"))
    text(item["id"], f"{where}.id", 64)
    check(isinstance(item["slug"], str) and SLUG.fullmatch(item["slug"]), f"{where}.slug",
          "küçük harf, rakam ve tire içermeli.")
    text(item["title"], f"{where}.title", 180)
    check(item["category"] in CATEGORIES, f"{where}.category", f"şunlardan biri olmalı: {', '.join(CATEGORIES)}.")
    if "theme" in item:
        check(item["theme"] in THEMES, f"{where}.theme", f"şunlardan biri olmalı: {', '.join(THEMES)}.")
    if "accentColor" in item:
        check(isinstance(item["accentColor"], str) and HEX_COLOR.fullmatch(item["accentColor"]),
              f"{where}.accentColor", "#RRGGBB biçiminde bir renk olmalı (ör. #2563EB).")
    text(item["summary"], f"{where}.summary", 600)
    integer(item["minutes"], f"{where}.minutes", 1, 120)
    text(item["person"], f"{where}.person", 120, required=False)
    check(isinstance(item["sample"], bool), f"{where}.sample", "true veya false olmalı.")

    source = item["source"]
    if source is not None:
        keys(source, f"{where}.source", ("note", "url"))
        text(source["note"], f"{where}.source.note", 600, required=False)
        check(source["url"] is None or https_url(source["url"]), f"{where}.source.url",
              "null veya https:// ile başlayan bir adres olmalı.")
        check(source["note"].strip() or source["url"], f"{where}.source", "boşsa null kullan.")

    intents = item["intents"]
    check(isinstance(intents, list), f"{where}.intents", "liste olmalı.")
    for index, intent in enumerate(intents):
        text(intent, f"{where}.intents[{index}]", 120)

    if "photo" in item:  # uygulamadaki kapak fotoğrafı: app/assets/stratejiler/ altında yerel bir görsel
        photo = item["photo"]
        keys(photo, f"{where}.photo", ("src", "alt"))
        src = photo["src"]
        check(isinstance(src, str) and src.startswith("stratejiler/") and ARTICLE_COVER.fullmatch(src[12:]),
              f"{where}.photo.src", "stratejiler/<ad>.webp|jpg|png biçiminde olmalı.")
        check((STRATEGY_PHOTOS / src[12:]).is_file(), f"{where}.photo.src", f"app/assets/{src} dosyası bulunamadı.")
        text(photo["alt"], f"{where}.photo.alt", 300, required=False)

    cover = item["cover"]
    if cover is not None:
        keys(cover, f"{where}.cover", ("src", "alt"))
        src = cover["src"]
        check(isinstance(src, str) and src.startswith("kapaklar/") and COVER_NAME.fullmatch(src[9:]),
              f"{where}.cover.src", "kapaklar/kapak-…-<özet>.jpg|png|webp biçiminde olmalı.")
        check((content_dir / src).is_file(), f"{where}.cover.src", f"{src} dosyası bulunamadı.")
        text(cover["alt"], f"{where}.cover.alt", 300, required=False)

    steps = item["steps"]
    keys(steps, f"{where}.steps", STEP_KEYS)
    for key in STEP_KEYS:
        step = steps[key]
        keys(step, f"{where}.steps.{key}", ("title", "body", "actions") if key == "try" else ("title", "body"))
        text(step["title"], f"{where}.steps.{key}.title", 90)
        text(step["body"], f"{where}.steps.{key}.body", 16000)
    actions = steps["try"]["actions"]
    check(isinstance(actions, list) and len(actions) <= 3, f"{where}.steps.try.actions", "en fazla 3 aksiyonluk bir liste olmalı.")
    for index, action in enumerate(actions):
        check(not isinstance(action, dict) or action.get("type") != "tactile-beat", f"{where}.steps.try.actions[{index}].type",
              "tactile-beat yalnızca özgün içeriklerde kullanılır.")
        validate_action(action, f"{where}.steps.try.actions[{index}]")


def validate(document, content_dir=None):
    content_dir = content_dir or CONTENT
    keys(document, "strategies.json", ("schemaVersion", "strategies"))
    check(document["schemaVersion"] == SCHEMA_VERSION, "schemaVersion", f"{SCHEMA_VERSION} olmalı.")
    strategies = document["strategies"]
    check(isinstance(strategies, list) and strategies, "strategies", "en az bir strateji içermeli.")
    seen_ids, seen_slugs = set(), set()
    for index, item in enumerate(strategies):
        where = f"strategies[{index}]"
        validate_strategy(item, where, content_dir)
        check(item["id"] not in seen_ids, f"{where}.id", "yinelenen kimlik.")
        check(item["slug"] not in seen_slugs, f"{where}.slug", "yinelenen adres.")
        seen_ids.add(item["id"])
        seen_slugs.add(item["slug"])
    return len(strategies)


def validate_articles(document, strategy_slugs):
    """Özgün içerikler (content/articles.json), elle düzenlenir."""
    keys(document, "articles.json", ("schemaVersion", "articles"))
    check(document["schemaVersion"] == SCHEMA_VERSION, "articles.json schemaVersion", f"{SCHEMA_VERSION} olmalı.")
    articles = document["articles"]
    check(isinstance(articles, list), "articles", "liste olmalı.")
    seen_ids, seen_slugs = set(), set()
    for index, item in enumerate(articles):
        where = f"articles[{index}]"
        keys(item, where, ("id", "slug", "kind", "title", "person", "summary", "minutes",
                           "sections", "source", "relatedStrategy", "sample"), optional=("accentColor", "role", "try", "hidden", "cover"))
        text(item["id"], f"{where}.id", 64)
        check(isinstance(item["slug"], str) and SLUG.fullmatch(item["slug"]), f"{where}.slug",
              "küçük harf, rakam ve tire içermeli.")
        check(item["kind"] in ARTICLE_KINDS, f"{where}.kind", "hikaye veya makale olmalı.")
        text(item["title"], f"{where}.title", 180)
        text(item["person"], f"{where}.person", 120, required=False)
        if "role" in item:
            text(item["role"], f"{where}.role", 60)
        text(item["summary"], f"{where}.summary", 400)
        integer(item["minutes"], f"{where}.minutes", 1, 60)
        if "accentColor" in item:
            check(isinstance(item["accentColor"], str) and HEX_COLOR.fullmatch(item["accentColor"]),
                  f"{where}.accentColor", "#RRGGBB biçiminde bir renk olmalı (ör. #0F766E).")
        check(isinstance(item["sample"], bool), f"{where}.sample", "true veya false olmalı.")
        if "cover" in item:  # kapak fotoğrafı: app/assets/kapaklar/ altında yerel bir görsel
            cover = item["cover"]
            keys(cover, f"{where}.cover", ("src", "alt"))
            src = cover["src"]
            check(isinstance(src, str) and src.startswith("kapaklar/") and ARTICLE_COVER.fullmatch(src[9:]),
                  f"{where}.cover.src", "kapaklar/<ad>.webp|jpg|png biçiminde olmalı.")
            check((ARTICLE_COVERS / src[9:]).is_file(), f"{where}.cover.src", f"app/assets/{src} dosyası bulunamadı.")
            text(cover["alt"], f"{where}.cover.alt", 300, required=False)
        if "hidden" in item:  # geçici olarak yayından kaldırılmış içerik (site ve uygulamada gösterilmez)
            check(isinstance(item["hidden"], bool), f"{where}.hidden", "true veya false olmalı.")
        sections = item["sections"]
        check(isinstance(sections, list) and 1 <= len(sections) <= 12, f"{where}.sections", "1–12 bölüm içermeli.")
        for i, section in enumerate(sections):
            keys(section, f"{where}.sections[{i}]", ("heading", "body"))
            text(section["heading"], f"{where}.sections[{i}].heading", 120)
            text(section["body"], f"{where}.sections[{i}].body", 16000)
        source = item["source"]
        if source is not None:
            keys(source, f"{where}.source", ("note", "url"))
            text(source["note"], f"{where}.source.note", 600, required=False)
            check(source["url"] is None or https_url(source["url"]), f"{where}.source.url",
                  "null veya https:// ile başlayan bir adres olmalı.")
        if "try" in item:
            # İsteğe bağlı "Dene" alanı: okuma ekranının sonunda lime zeminli odak oturumu.
            try_step = item["try"]
            keys(try_step, f"{where}.try", ("title", "body", "actions"))
            text(try_step["title"], f"{where}.try.title", 120)
            text(try_step["body"], f"{where}.try.body", 2000)
            actions = try_step["actions"]
            check(isinstance(actions, list) and len(actions) == 1, f"{where}.try.actions", "tek aksiyonluk bir liste olmalı.")
            check(isinstance(actions[0], dict) and actions[0].get("type") in ("focus", "tactile-beat"), f"{where}.try.actions[0].type",
                  "özgün içeriklerde yalnızca focus ve tactile-beat desteklenir.")
            validate_action(actions[0], f"{where}.try.actions[0]")
        related = item["relatedStrategy"]
        check(related is None or related in strategy_slugs, f"{where}.relatedStrategy",
              "null veya strategies.json içindeki bir stratejinin slug değeri olmalı.")
        check(item["id"] not in seen_ids, f"{where}.id", "yinelenen kimlik.")
        check(item["slug"] not in seen_slugs, f"{where}.slug", "yinelenen adres.")
        seen_ids.add(item["id"])
        seen_slugs.add(item["slug"])
    return len(articles)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Moda Gir içeriğini doğrular.")
    parser.add_argument("--kontrol", action="store_true", help="strategies.json + articles.json doğrula (varsayılan)")
    parser.parse_args()
    try:
        strategies = json.loads(OUTPUT.read_text(encoding="utf-8"))
        count = validate(strategies)
        slugs = {item["slug"] for item in strategies["strategies"]}
        article_doc = json.loads(ARTICLES.read_text(encoding="utf-8"))
        articles = validate_articles(article_doc, slugs)
        print(f"İçerik geçerli · {count} strateji, {articles} özgün içerik.")
        # Placeholders written for the design must not ship under the "founder's own stories" banner.
        samples = [a["title"] for a in article_doc["articles"] if a["sample"]]
        samples += [s["title"] for s in strategies["strategies"] if s["sample"]]
        if samples:
            print("UYARI · yayından önce değiştirilmesi gereken örnek içerik: " + ", ".join(samples))
    except FileNotFoundError as error:
        parser.exit(1, f"Dosya bulunamadı: {error.filename}\n")
    except (json.JSONDecodeError, KeyError, TypeError, ValueError) as error:
        parser.exit(1, f"İçerik geçersiz. {error}\n")
