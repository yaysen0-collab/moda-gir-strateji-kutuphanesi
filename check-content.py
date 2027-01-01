"""Validates the Taped In content. Content is edited directly in the repo:
content/strategies.json (strategies) and content/articles.json (originals).

    python check-content.py --check  # validates strategies.json + articles.json (npm run content)

The schema is described in content/README.md.
"""
import argparse
from datetime import date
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
ARTICLE_COVERS = ROOT / "app" / "assets" / "kapaklar"  # cover photos of the originals
STRATEGY_PHOTOS = ROOT / "app" / "assets" / "stratejiler"  # strategy cover photos (app)
OUTPUT = CONTENT / "strategies.json"
ARTICLES = CONTENT / "articles.json"
ARTICLE_KINDS = {"hikaye", "makale"}
THEMES = ("dikkat", "baslama", "hazirlik", "zihin", "planlama")  # cover style in the app (optional)
SCHEMA_VERSION = 1

STEP_KEYS = ("discover", "understand", "adapt", "try")
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
ARTICLE_COVER = re.compile(r"[a-z0-9-]+\.(?:jpg|png|webp)")
COVER_NAME = re.compile(r"kapak-[a-z0-9-]+-[a-f0-9]{12}\.(?:jpg|png|webp)")
TIME = re.compile(r"(?:[01]\d|2[0-3]):[0-5]\d")
HEX_COLOR = re.compile(r"#[0-9A-Fa-f]{6}")

AMBIENT_SOUNDS = {"rain", "fire"}  # real recordings: app/public/audio/rain.bin, fire.bin
MOVE_EXERCISES = {"squat"}


# ---------------------------------------------------------------- validation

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
    check(isinstance(value, dict), where, "must be an object.")
    missing = set(required) - value.keys()
    extra = value.keys() - set(required) - set(optional)
    check(not missing, where, f"missing field: {', '.join(sorted(missing))}.")
    check(not extra, where, f"unknown field: {', '.join(sorted(extra))}.")


def text(value, where, limit, required=True):
    check(isinstance(value, str), where, "must be text.")
    check(len(value) <= limit, where, f"can be at most {limit} characters.")
    if required:
        check(value.strip(), where, "cannot be empty.")


def integer(value, where, low, high):
    check(isinstance(value, int) and not isinstance(value, bool) and low <= value <= high,
          where, f"must be a whole number from {low} to {high}.")


def validate_action(action, where):
    check(isinstance(action, dict), where, "must be an object.")
    kind = action.get("type")
    if kind == "focus":
        keys(action, where, ("type", "label", "minutes", "silence", "keepAwake"))
        integer(action["minutes"], f"{where}.minutes", 1, 180)
        check(isinstance(action["silence"], bool), f"{where}.silence", "must be true or false.")
        check(isinstance(action["keepAwake"], bool), f"{where}.keepAwake", "must be true or false.")
    elif kind == "calendar":
        keys(action, where, ("type", "label", "title", "minutes", "dayOffset", "time"))
        text(action["title"], f"{where}.title", 120)
        integer(action["minutes"], f"{where}.minutes", 5, 240)
        integer(action["dayOffset"], f"{where}.dayOffset", 0, 30)
        check(isinstance(action["time"], str) and TIME.fullmatch(action["time"]),
              f"{where}.time", "must be HH:MM (e.g. 18:00).")
    elif kind == "reflect":
        keys(action, where, ("type", "label", "prompts"))
        prompts = action["prompts"]
        check(isinstance(prompts, list) and 1 <= len(prompts) <= 5, f"{where}.prompts", "must hold 1–5 questions.")
        for index, prompt in enumerate(prompts):
            text(prompt, f"{where}.prompts[{index}]", 200)
    elif kind == "silence":
        # No timer: only turns on Do Not Disturb, a ritual for putting the phone down.
        keys(action, where, ("type", "label"))
    elif kind == "gaze":
        # Full-screen focus point: a visual anchor with no text and no timer.
        keys(action, where, ("type", "label"))
    elif kind == "ambient":
        # Open-ended background sound that plays offline.
        keys(action, where, ("type", "label", "sound"))
        check(action["sound"] in AMBIENT_SOUNDS, f"{where}.sound", f"must be one of: {', '.join(sorted(AMBIENT_SOUNDS))}.")
    elif kind == "move":
        # Inline SVG movement animation + countdown (downloads nothing, CSS transforms only).
        keys(action, where, ("type", "label", "exercise", "seconds"))
        check(action["exercise"] in MOVE_EXERCISES, f"{where}.exercise", f"must be one of: {', '.join(sorted(MOVE_EXERCISES))}.")
        integer(action["seconds"], f"{where}.seconds", 30, 600)
    elif kind == "tactile-beat":
        # Full-screen rhythm exercise: 45 s of "tick tock", tap on each sound, match rate at the end.
        keys(action, where, ("type", "label"))
    else:
        raise Invalid(f"{where}.type: must be focus, calendar, reflect, silence, gaze, ambient, move or tactile-beat.")
    text(action["label"], f"{where}.label", 60)


def added_date(item, where):
    """The day the piece was added; the app lists the newest first."""
    try:
        check(date.fromisoformat(item.get("added") or "").isoformat() == item["added"], f"{where}.added", "must be YYYY-MM-DD.")
    except (TypeError, ValueError):
        check(False, f"{where}.added", 'is required: the day it was added, e.g. "2027-01-15".')


def validate_strategy(item, where, content_dir):
    keys(item, where, ("id", "slug", "title", "category", "summary", "minutes", "person",
                       "source", "intents", "cover", "sample", "steps"), optional=("theme", "accentColor", "photo", "added"))
    added_date(item, where)
    text(item["id"], f"{where}.id", 64)
    check(isinstance(item["slug"], str) and SLUG.fullmatch(item["slug"]), f"{where}.slug",
          "must hold only lowercase letters, digits and hyphens.")
    text(item["title"], f"{where}.title", 180)
    check(item["category"] in CATEGORIES, f"{where}.category", f"must be one of: {', '.join(CATEGORIES)}.")
    if "theme" in item:
        check(item["theme"] in THEMES, f"{where}.theme", f"must be one of: {', '.join(THEMES)}.")
    if "accentColor" in item:
        check(isinstance(item["accentColor"], str) and HEX_COLOR.fullmatch(item["accentColor"]),
              f"{where}.accentColor", "must be a #RRGGBB colour (e.g. #2563EB).")
    text(item["summary"], f"{where}.summary", 600)
    integer(item["minutes"], f"{where}.minutes", 1, 120)
    text(item["person"], f"{where}.person", 120, required=False)
    check(isinstance(item["sample"], bool), f"{where}.sample", "must be true or false.")

    source = item["source"]
    if source is not None:
        keys(source, f"{where}.source", ("note", "url"))
        text(source["note"], f"{where}.source.note", 600, required=False)
        check(source["url"] is None or https_url(source["url"]), f"{where}.source.url",
              "must be null or an address starting with https://.")
        check(source["note"].strip() or source["url"], f"{where}.source", "use null when empty.")

    intents = item["intents"]
    check(isinstance(intents, list), f"{where}.intents", "must be a list.")
    for index, intent in enumerate(intents):
        text(intent, f"{where}.intents[{index}]", 120)

    if "photo" in item:  # cover photo in the app: a local image under app/assets/stratejiler/
        photo = item["photo"]
        keys(photo, f"{where}.photo", ("src", "alt"))
        src = photo["src"]
        check(isinstance(src, str) and src.startswith("stratejiler/") and ARTICLE_COVER.fullmatch(src[12:]),
              f"{where}.photo.src", "must be stratejiler/<name>.webp|jpg|png.")
        check((STRATEGY_PHOTOS / src[12:]).is_file(), f"{where}.photo.src", f"file app/assets/{src} not found.")
        text(photo["alt"], f"{where}.photo.alt", 300, required=False)

    cover = item["cover"]
    if cover is not None:
        keys(cover, f"{where}.cover", ("src", "alt"))
        src = cover["src"]
        check(isinstance(src, str) and src.startswith("kapaklar/") and COVER_NAME.fullmatch(src[9:]),
              f"{where}.cover.src", "must be kapaklar/kapak-…-<hash>.jpg|png|webp.")
        check((content_dir / src).is_file(), f"{where}.cover.src", f"file {src} not found.")
        text(cover["alt"], f"{where}.cover.alt", 300, required=False)

    steps = item["steps"]
    keys(steps, f"{where}.steps", STEP_KEYS)
    for key in STEP_KEYS:
        step = steps[key]
        keys(step, f"{where}.steps.{key}", ("title", "body", "actions") if key == "try" else ("title", "body"))
        text(step["title"], f"{where}.steps.{key}.title", 90)
        text(step["body"], f"{where}.steps.{key}.body", 16000)
    actions = steps["try"]["actions"]
    check(isinstance(actions, list) and len(actions) <= 3, f"{where}.steps.try.actions", "must be a list of at most 3 actions.")
    for index, action in enumerate(actions):
        check(not isinstance(action, dict) or action.get("type") != "tactile-beat", f"{where}.steps.try.actions[{index}].type",
              "tactile-beat is only for originals.")
        validate_action(action, f"{where}.steps.try.actions[{index}]")


def validate(document, content_dir=None):
    content_dir = content_dir or CONTENT
    keys(document, "strategies.json", ("schemaVersion", "strategies"))
    check(document["schemaVersion"] == SCHEMA_VERSION, "schemaVersion", f"must be {SCHEMA_VERSION}.")
    strategies = document["strategies"]
    check(isinstance(strategies, list) and strategies, "strategies", "must hold at least one strategy.")
    seen_ids, seen_slugs = set(), set()
    for index, item in enumerate(strategies):
        where = f"strategies[{index}]"
        validate_strategy(item, where, content_dir)
        check(item["id"] not in seen_ids, f"{where}.id", "duplicate id.")
        check(item["slug"] not in seen_slugs, f"{where}.slug", "duplicate slug.")
        seen_ids.add(item["id"])
        seen_slugs.add(item["slug"])
    return len(strategies)


def validate_articles(document, strategy_slugs):
    """Originals (content/articles.json), edited by hand."""
    keys(document, "articles.json", ("schemaVersion", "articles"))
    check(document["schemaVersion"] == SCHEMA_VERSION, "articles.json schemaVersion", f"must be {SCHEMA_VERSION}.")
    articles = document["articles"]
    check(isinstance(articles, list), "articles", "must be a list.")
    seen_ids, seen_slugs = set(), set()
    for index, item in enumerate(articles):
        where = f"articles[{index}]"
        keys(item, where, ("id", "slug", "kind", "title", "person", "summary", "minutes",
                           "sections", "source", "relatedStrategy", "sample"), optional=("accentColor", "role", "try", "hidden", "cover", "added"))
        added_date(item, where)
        text(item["id"], f"{where}.id", 64)
        check(isinstance(item["slug"], str) and SLUG.fullmatch(item["slug"]), f"{where}.slug",
              "must hold only lowercase letters, digits and hyphens.")
        check(item["kind"] in ARTICLE_KINDS, f"{where}.kind", "must be hikaye or makale.")
        text(item["title"], f"{where}.title", 180)
        text(item["person"], f"{where}.person", 120, required=False)
        if "role" in item:
            text(item["role"], f"{where}.role", 60)
        text(item["summary"], f"{where}.summary", 400)
        integer(item["minutes"], f"{where}.minutes", 1, 60)
        if "accentColor" in item:
            check(isinstance(item["accentColor"], str) and HEX_COLOR.fullmatch(item["accentColor"]),
                  f"{where}.accentColor", "must be a #RRGGBB colour (e.g. #0F766E).")
        check(isinstance(item["sample"], bool), f"{where}.sample", "must be true or false.")
        if "cover" in item:  # cover photo: a local image under app/assets/kapaklar/
            cover = item["cover"]
            keys(cover, f"{where}.cover", ("src", "alt"))
            src = cover["src"]
            check(isinstance(src, str) and src.startswith("kapaklar/") and ARTICLE_COVER.fullmatch(src[9:]),
                  f"{where}.cover.src", "must be kapaklar/<name>.webp|jpg|png.")
            check((ARTICLE_COVERS / src[9:]).is_file(), f"{where}.cover.src", f"file app/assets/{src} not found.")
            text(cover["alt"], f"{where}.cover.alt", 300, required=False)
        if "hidden" in item:  # temporarily unpublished (not shown on the site or in the app)
            check(isinstance(item["hidden"], bool), f"{where}.hidden", "must be true or false.")
        sections = item["sections"]
        check(isinstance(sections, list) and 1 <= len(sections) <= 12, f"{where}.sections", "must hold 1–12 sections.")
        for i, section in enumerate(sections):
            keys(section, f"{where}.sections[{i}]", ("heading", "body"))
            text(section["heading"], f"{where}.sections[{i}].heading", 120)
            text(section["body"], f"{where}.sections[{i}].body", 16000)
        source = item["source"]
        if source is not None:
            keys(source, f"{where}.source", ("note", "url"))
            text(source["note"], f"{where}.source.note", 600, required=False)
            check(source["url"] is None or https_url(source["url"]), f"{where}.source.url",
                  "must be null or an address starting with https://.")
        if "try" in item:
            # Optional "Try" field: a focus session on lime at the end of the reading screen.
            try_step = item["try"]
            keys(try_step, f"{where}.try", ("title", "body", "actions"))
            text(try_step["title"], f"{where}.try.title", 120)
            text(try_step["body"], f"{where}.try.body", 2000)
            actions = try_step["actions"]
            check(isinstance(actions, list) and len(actions) == 1, f"{where}.try.actions", "must be a list of exactly one action.")
            check(isinstance(actions[0], dict) and actions[0].get("type") in ("focus", "tactile-beat"), f"{where}.try.actions[0].type",
                  "originals support only focus and tactile-beat.")
            validate_action(actions[0], f"{where}.try.actions[0]")
        related = item["relatedStrategy"]
        check(related is None or related in strategy_slugs, f"{where}.relatedStrategy",
              "must be null or the slug of a strategy in strategies.json.")
        check(item["id"] not in seen_ids, f"{where}.id", "duplicate id.")
        check(item["slug"] not in seen_slugs, f"{where}.slug", "duplicate slug.")
        seen_ids.add(item["id"])
        seen_slugs.add(item["slug"])
    return len(articles)


MAGAZINE = CONTENT / "magazine.json"
MAGAZINE_LANGS = ("tr", "en")  # Spanish shows the English issue
PAGE_IMAGE = re.compile(r"assets/images/dergi/[a-z0-9/-]+\.(?:webp|jpg|png)")


def validate_magazine(document):
    """The magazine (content/magazine.json): the site and the app read it; the app fetches it from the site."""
    keys(document, "magazine.json", ("schemaVersion", "issues"), optional=("note",))
    check(document["schemaVersion"] == SCHEMA_VERSION, "magazine.json schemaVersion", f"must be {SCHEMA_VERSION}.")
    issues = document["issues"]
    check(isinstance(issues, list) and issues, "magazine.json issues", "must be a non-empty list (newest first).")
    seen, numbers = set(), set()
    for index, issue in enumerate(issues):
        where = f"magazine.json issues[{index}]"
        keys(issue, where, ("id", "number") + MAGAZINE_LANGS, optional=("hidden",))
        check(isinstance(issue["id"], str) and SLUG.fullmatch(issue["id"]) is not None, f"{where}.id", "must be lowercase-with-hyphens.")
        check(issue["id"] not in seen, f"{where}.id", "duplicate id.")
        seen.add(issue["id"])
        integer(issue["number"], f"{where}.number", 0, 999)
        check(issue["number"] not in numbers, f"{where}.number", "duplicate number (issues are ordered by it).")
        numbers.add(issue["number"])
        for lang in MAGAZINE_LANGS:
            part, at = issue[lang], f"{where}.{lang}"
            keys(part, at, ("label", "title", "date", "summary", "pdf", "contents", "pages"))
            text(part["label"], f"{at}.label", 30)
            text(part["title"], f"{at}.title", 80)
            text(part["date"], f"{at}.date", 30)
            text(part["summary"], f"{at}.summary", 300)
            pdf = part["pdf"]
            check(pdf is None or (isinstance(pdf, str) and re.fullmatch(r"assets/dergi/[a-z0-9-]+\.pdf", pdf) is not None and (ROOT / pdf).is_file()),
                  f"{at}.pdf", "must be null or assets/dergi/<name>.pdf that exists.")
            check(isinstance(part["contents"], list), f"{at}.contents", "must be a list.")
            for i, row in enumerate(part["contents"]):
                keys(row, f"{at}.contents[{i}]", ("page", "title", "about"))
                integer(row["page"], f"{at}.contents[{i}].page", 1, len(part["pages"]))
                text(row["title"], f"{at}.contents[{i}].title", 80)
                text(row["about"], f"{at}.contents[{i}].about", 120)
            pages = part["pages"]
            check(isinstance(pages, list) and 1 <= len(pages) <= 80, f"{at}.pages", "must be a list of 1 to 80 pages (the first is the cover).")
            for i, page in enumerate(pages):
                keys(page, f"{at}.pages[{i}]", ("src", "alt"))
                src = page["src"]
                check(isinstance(src, str) and PAGE_IMAGE.fullmatch(src) is not None and (ROOT / src).is_file(),
                      f"{at}.pages[{i}].src", "must be assets/images/dergi/<name>.webp|jpg|png that exists.")
                text(page["alt"], f"{at}.pages[{i}].alt", 400)
    return len(issues)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Validates the Taped In content.")
    parser.add_argument("--check", action="store_true", help="validate strategies.json + articles.json (the default)")
    parser.parse_args()
    try:
        strategies = json.loads(OUTPUT.read_text(encoding="utf-8"))
        count = validate(strategies)
        slugs = {item["slug"] for item in strategies["strategies"]}
        article_doc = json.loads(ARTICLES.read_text(encoding="utf-8"))
        articles = validate_articles(article_doc, slugs)
        issues = validate_magazine(json.loads(MAGAZINE.read_text(encoding="utf-8")))
        print(f"Content valid · {count} strategies, {articles} originals, {issues} magazine issue(s).")
        # Placeholders written for the design must not ship under the "founder's own stories" banner.
        samples = [a["title"] for a in article_doc["articles"] if a["sample"]]
        samples += [s["title"] for s in strategies["strategies"] if s["sample"]]
        if samples:
            print("WARNING · sample content to replace before release: " + ", ".join(samples))
    except FileNotFoundError as error:
        parser.exit(1, f"File not found: {error.filename}\n")
    except (json.JSONDecodeError, KeyError, TypeError, ValueError) as error:
        parser.exit(1, f"Content invalid. {error}\n")
