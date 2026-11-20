"""Moda Gir mobil uygulamasının içeriğini üretir ve doğrular.

    python icerik-aktar.py            # Yerel yönetimdeki hazır yazıları content/strategies.json ile birleştirir
                                      # (JSON'daki diğer stratejiler ve kapakları korunur)
    python icerik-aktar.py --kontrol  # strategies.json + articles.json doğrular, yönetimle senkron durumunu yazar

Şema açıklaması için content/README.md dosyasına bak.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re
from uuid import uuid4

from yonetim import CATEGORIES, DRAFTS, STEP_TITLES, https_url, image_content

ROOT = Path(__file__).resolve().parent
CONTENT = ROOT / "content"
OUTPUT = CONTENT / "strategies.json"
ARTICLES = CONTENT / "articles.json"
ARTICLE_KINDS = {"hikaye", "kitap", "makale"}
THEMES = ("dikkat", "baslama", "hazirlik", "zihin", "planlama")  # Uygulamadaki kapak stili (isteğe bağlı)
COVERS = CONTENT / "kapaklar"
SCHEMA_VERSION = 1

STEP_KEYS = ("discover", "understand", "adapt", "try")
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
COVER_NAME = re.compile(r"kapak-[a-z0-9-]+-[a-f0-9]{12}\.(?:jpg|png|webp)")
TIME = re.compile(r"(?:[01]\d|2[0-3]):[0-5]\d")
HEX_COLOR = re.compile(r"#[0-9A-Fa-f]{6}")

# Yönetim ekranında "Otomatik" seçildiğinde kategoriye göre kullanılan Dene aksiyonu.
DEFAULT_ACTION = {"odaklanma": ("focus", 25), "zaman-yonetimi": ("calendar", 15)}
FALLBACK_ACTION = ("focus", 10)
ACTION_CHOICES = {"", "focus", "calendar", "none"}
AMBIENT_SOUNDS = {"rain", "fire"}
MOVE_EXERCISES = {"squat"}


# ---------------------------------------------------------------- doğrulama

class Invalid(ValueError):
    pass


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
    else:
        raise Invalid(f"{where}.type: focus, calendar, reflect, silence, gaze, ambient veya move olmalı.")
    text(action["label"], f"{where}.label", 60)


def validate_strategy(item, where, content_dir):
    keys(item, where, ("id", "slug", "title", "category", "summary", "minutes", "person",
                       "source", "intents", "cover", "sample", "steps"), optional=("theme", "accentColor"))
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
    """Özgün içerikler (content/articles.json). Elle düzenlenir; yönetim ekranı üretmez."""
    keys(document, "articles.json", ("schemaVersion", "articles"))
    check(document["schemaVersion"] == SCHEMA_VERSION, "articles.json schemaVersion", f"{SCHEMA_VERSION} olmalı.")
    articles = document["articles"]
    check(isinstance(articles, list), "articles", "liste olmalı.")
    seen_ids, seen_slugs = set(), set()
    for index, item in enumerate(articles):
        where = f"articles[{index}]"
        keys(item, where, ("id", "slug", "kind", "title", "person", "summary", "minutes",
                           "sections", "source", "relatedStrategy", "sample"), optional=("accentColor", "role", "try"))
        text(item["id"], f"{where}.id", 64)
        check(isinstance(item["slug"], str) and SLUG.fullmatch(item["slug"]), f"{where}.slug",
              "küçük harf, rakam ve tire içermeli.")
        check(item["kind"] in ARTICLE_KINDS, f"{where}.kind", "hikaye, kitap veya makale olmalı.")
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
            check(isinstance(actions[0], dict) and actions[0].get("type") == "focus", f"{where}.try.actions[0].type",
                  "özgün içeriklerde yalnızca focus desteklenir.")
            validate_action(actions[0], f"{where}.try.actions[0]")
        related = item["relatedStrategy"]
        check(related is None or related in strategy_slugs, f"{where}.relatedStrategy",
              "null veya strategies.json içindeki bir stratejinin slug değeri olmalı.")
        check(item["id"] not in seen_ids, f"{where}.id", "yinelenen kimlik.")
        check(item["slug"] not in seen_slugs, f"{where}.slug", "yinelenen adres.")
        seen_ids.add(item["id"])
        seen_slugs.add(item["slug"])
    return len(articles)


# ---------------------------------------------------------------- dönüştürme

def try_actions(row):
    """Yönetim ekranındaki Dene ayarlarını uygulamanın aksiyon listesine çevirir."""
    choice = row.get("try_action", "")
    if choice not in ACTION_CHOICES:
        raise Invalid(f"{row['slug']}: Dene aksiyonu okunamadı.")
    kind, minutes = DEFAULT_ACTION.get(row["category"], FALLBACK_ACTION)
    if choice:
        kind = choice
    if str(row.get("try_minutes", "")).strip():
        minutes = int(row["try_minutes"])

    actions = []
    if kind == "focus":
        actions.append({"type": "focus", "label": f"{minutes} dakikalık odak başlat",
                        "minutes": minutes, "silence": True, "keepAwake": True})
    elif kind == "calendar":
        actions.append({"type": "calendar", "label": "Takvime ekle", "title": row["title"],
                        "minutes": max(5, minutes), "dayOffset": 1, "time": "18:00"})
    prompts = [line.strip() for line in row.get("worksheet", "").splitlines() if line.strip()]
    if prompts:
        actions.append({"type": "reflect", "label": "Çalışma kartını doldur", "prompts": prompts[:5]})
    return actions


def convert(row, covers):
    slug = row.get("slug", "")
    if not SLUG.fullmatch(slug):
        raise Invalid(f"{row.get('title', '?')}: strateji adresi okunamadı.")
    cover = None
    if row.get("image"):
        extension, blob = image_content(row["image"])
        name = f"kapak-{slug}-{hashlib.sha256(blob).hexdigest()[:12]}.{extension}"
        covers[name] = blob
        cover = {"src": f"kapaklar/{name}", "alt": row.get("alt", "")}
    note, url = row.get("source", ""), row.get("source_url", "") or None
    return {
        "id": row["id"],
        "slug": slug,
        "title": row["title"],
        "category": row["category"],
        "summary": row["summary"],
        "minutes": max(1, int(row["minutes"])),
        "person": row.get("person", ""),
        "source": {"note": note, "url": url} if note or url else None,
        "intents": [part.strip() for part in row.get("intents", "").split(",") if part.strip()],
        "cover": cover,
        "sample": False,
        "steps": {
            key: {
                "title": row.get(f"{key}_title", "").strip() or STEP_TITLES[key],
                "body": row[key].replace("\r\n", "\n").strip(),
                **({"actions": try_actions(row)} if key == "try" else {}),
            }
            for key in STEP_KEYS
        },
    }


def export(source):
    rows = json.loads(source.read_text(encoding="utf-8-sig"))
    if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
        raise Invalid("Yerel yönetimin strateji listesi okunamadı.")
    covers = {}
    exported = [convert(row, covers) for row in rows if row.get("ready") is True]
    if not exported:
        raise Invalid("Önce yerel yönetimde en az bir yazıyı yayına hazır olarak kaydet. "
                      "content/strategies.json değiştirilmedi.")

    # Birleştirme: content/strategies.json içindeki elle yazılmış stratejiler (yönetimin
    # taşıyamadığı tema, renk, ses/gaze/sessiz aksiyonları ve özel buton metinleriyle)
    # korunur. Yönetim yalnızca kendi kimliğiyle eşleşen kaydı günceller; yeni yazılar
    # listenin başına (öne çıkanlara) eklenir.
    current = json.loads(OUTPUT.read_text(encoding="utf-8"))["strategies"] if OUTPUT.exists() else []
    position = {item["id"]: index for index, item in enumerate(current)}
    merged, added = list(current), []
    for item in exported:
        if item["id"] in position:
            previous = merged[position[item["id"]]]
            for key in ("theme", "accentColor"):  # yönetim ekranında olmayan isteğe bağlı alanlar
                if key in previous:
                    item[key] = previous[key]
            merged[position[item["id"]]] = item
        else:
            taken = next((s for s in current if s["slug"] == item["slug"]), None)
            if taken:
                raise Invalid(f"“{item['title']}” adresi ({item['slug']}) content/strategies.json içindeki "
                              f"“{taken['title']}” stratejisinde kullanılıyor. Başlığı değiştirip yeniden kaydet; "
                              "content/strategies.json değiştirilmedi.")
            added.append(item)
    merged = added + merged

    COVERS.mkdir(parents=True, exist_ok=True)
    for name, blob in covers.items():
        atomic_write(COVERS / name, blob)
    document = {"schemaVersion": SCHEMA_VERSION, "strategies": merged}
    validate(document)  # Yazmadan önce doğrula: hatalı içerik uygulamaya girmez.
    atomic_write(OUTPUT, (json.dumps(document, ensure_ascii=False, indent=2) + "\n").encode())
    # Yalnızca artık hiçbir stratejinin kullanmadığı kapaklar silinir.
    in_use = {item["cover"]["src"].split("/")[-1] for item in merged if item.get("cover")}
    for file in COVERS.glob("kapak-*"):
        if COVER_NAME.fullmatch(file.name) and file.name not in in_use:
            file.unlink()
    return len(added), len(exported) - len(added), len(merged)


def sync_report():
    """Yönetim taslakları ile content/strategies.json arasındaki durumu tek satırda özetler."""
    strategies = json.loads(OUTPUT.read_text(encoding="utf-8"))["strategies"]
    ids = {item["id"] for item in strategies}
    if not DRAFTS.exists():
        return (f"Yönetim taslağı yok · {len(strategies)} stratejinin tamamı content/strategies.json içinde "
                "(özgün içerikler articles.json'da elle düzenlenir).")
    rows = json.loads(DRAFTS.read_text(encoding="utf-8-sig"))
    ready = [row for row in rows if row.get("ready") is True]
    waiting = [row["title"] for row in ready if row.get("id") not in ids]
    line = (f"Yönetim: {len(rows)} taslak, {len(ready)} yayına hazır · "
            f"{len(strategies) - len(ready) + len(waiting)} strateji yalnızca JSON'da (aktarım bunları korur).")
    if waiting:
        line += " Aktarılmayı bekleyen: " + ", ".join(waiting) + " (çalıştır: python icerik-aktar.py)"
    return line


def atomic_write(path, data):
    temp = path.with_name(f".{uuid4().hex}.tmp")
    try:
        temp.write_bytes(data)
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Moda Gir uygulama içeriğini aktarır ve doğrular.")
    parser.add_argument("source", type=Path, nargs="?", default=DRAFTS, help="yönetimin stratejiler.json dosyası")
    parser.add_argument("--kontrol", action="store_true", help="yalnızca content/strategies.json dosyasını doğrula")
    args = parser.parse_args()
    try:
        if args.kontrol:
            strategies = json.loads(OUTPUT.read_text(encoding="utf-8"))
            count = validate(strategies)
            slugs = {item["slug"] for item in strategies["strategies"]}
            article_doc = json.loads(ARTICLES.read_text(encoding="utf-8"))
            articles = validate_articles(article_doc, slugs)
            print(f"İçerik geçerli · {count} strateji, {articles} özgün içerik.")
            print(sync_report())
            # Placeholders written for the design must not ship under the "founder's own stories" banner.
            samples = [a["title"] for a in article_doc["articles"] if a["sample"]]
            samples += [s["title"] for s in strategies["strategies"] if s["sample"]]
            if samples:
                print("UYARI · yayından önce değiştirilmesi gereken örnek içerik: " + ", ".join(samples))
        else:
            added, updated, total = export(args.source)
            print(f"Aktarıldı · {added} yeni, {updated} güncellenen strateji; "
                  f"content/strategies.json toplam {total} strateji.")
    except FileNotFoundError as error:
        parser.exit(1, f"Dosya bulunamadı: {error.filename}\n")
    except (json.JSONDecodeError, KeyError, TypeError, ValueError) as error:
        parser.exit(1, f"İçerik aktarılamadı. {error}\n")
