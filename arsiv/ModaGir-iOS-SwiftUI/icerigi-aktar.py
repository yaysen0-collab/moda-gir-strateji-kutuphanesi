"""Copy ready entries from the local editor to the native app bundle."""
import argparse
import base64
import binascii
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
from uuid import uuid4


ROOT = Path(__file__).resolve().parent
CATEGORIES = {"odaklanma", "karar-verme", "ogrenme", "zaman-yonetimi", "disiplin", "yaraticilik"}
MAX_IMAGE = 5 * 1024 * 1024


def cover(data, slug):
    if not data:
        return None, None
    if not isinstance(data, str) or len(data) > MAX_IMAGE * 4 // 3 + 100:
        raise ValueError(f"{slug}: kapak en fazla 5 MB olabilir.")
    header, separator, encoded = data.partition(",")
    formats = {"data:image/jpeg;base64": "jpg", "data:image/png;base64": "png", "data:image/webp;base64": "webp"}
    file_type = formats.get(header)
    if not separator or not file_type:
        raise ValueError(f"{slug}: JPG, PNG veya WebP kapak kullan.")
    try:
        blob = base64.b64decode(encoded, validate=True)
    except binascii.Error as error:
        raise ValueError(f"{slug}: kapak dosyası okunamadı.") from error
    is_image = {
        "jpg": blob.startswith(b"\xff\xd8\xff"),
        "png": blob.startswith(b"\x89PNG\r\n\x1a\n"),
        "webp": blob.startswith(b"RIFF") and blob[8:12] == b"WEBP",
    }
    if not blob or len(blob) > MAX_IMAGE or not is_image[file_type]:
        raise ValueError(f"{slug}: kapak geçerli bir {file_type.upper()} dosyası değil.")
    digest = hashlib.sha256(blob).hexdigest()[:12]
    return f"kapak-{slug}-{digest}.{file_type}", blob


def export(source, output):
    rows = json.loads(source.read_text(encoding="utf-8-sig"))
    if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
        raise ValueError("Yerel yönetimin strateji listesi okunamadı.")
    converted = []
    covers = {}
    used_ids = set()
    for row in rows:
        if row.get("ready") is not True:
            continue
        identifier = row.get("id", "")
        slug = row.get("slug", "")
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug) or not identifier or identifier in used_ids:
            raise ValueError("Eksik veya yinelenen strateji kimliği bulundu.")
        used_ids.add(identifier)
        if row["category"] not in CATEGORIES:
            raise ValueError(f"{slug}: kategori okunamadı.")
        image, blob = cover(row.get("image"), slug)
        if image:
            covers[image] = blob
        source_url = row.get("source_url") or None
        if source_url:
            parsed = urlsplit(source_url)
            if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
                raise ValueError(f"{slug}: geçersiz kaynak bağlantısı.")
        converted.append({
            "id": identifier, "title": row["title"], "category": row["category"], "summary": row["summary"],
            "minutes": max(1, int(row["minutes"])), "person": row["person"], "discover": row["discover"],
            "understand": row["understand"], "adapt": row["adapt"], "practice": row["try"],
            "source": row["source"], "sourceURL": source_url, "intents": row["intents"],
            "image": image, "imageDescription": row["alt"], "sample": False,
            "worksheet": [q.strip() for q in row["worksheet"].splitlines() if q.strip()],
        })
    if not converted:
        raise ValueError("Önce yerel yönetimde en az bir yazıyı yayına hazır olarak kaydet.")

    output.mkdir(parents=True, exist_ok=True)
    for name, blob in covers.items():
        atomic_write(output / name, blob)
    atomic_write(output / "strategies.json", (json.dumps(converted, ensure_ascii=False, indent=2) + "\n").encode())
    for file in output.glob("kapak-*"):
        if re.fullmatch(r"kapak-[a-z0-9-]+-[a-f0-9]{12}\.(jpg|png|webp)", file.name) and file.is_file() and file.name not in covers:
            file.unlink()
    return len(converted)


def atomic_write(path, data):
    temp = path.with_name(f".{uuid4().hex}.tmp")
    try:
        temp.write_bytes(data)
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, nargs="?", default=ROOT.parent / ".moda-gir" / "stratejiler.json")
    args = parser.parse_args()
    try:
        count = export(args.source, ROOT / "ModaGir" / "Content")
    except (KeyError, OSError, TypeError, ValueError) as error:
        parser.exit(1, f"İçerik aktarılamadı. {error}\n")
    print(f"{count} strateji iPhone projesine aktarıldı.")
