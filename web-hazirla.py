"""Firebase Hosting için yayın klasörünü (hosting/) hazırlar.

    python -B web-hazirla.py

firebase.json bunu her `firebase deploy` öncesinde kendiliğinden çalıştırır. Yalnızca sitenin
dosyaları kopyalanır (izin listesi): web-content-manifest.json içindeki sayfalar, robots.txt,
sitemap.xml ve assets/. Uygulama kaynağı, içerik JSON'ları, betikler ve belgeler yayına girmez.
İçerik değiştiyse önce `python -B web-icerik-aktar.py` ile sayfaları yeniden üret.
"""
import hashlib
import json
from pathlib import Path
import re
import shutil

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "hosting"
# hakkinda.html yalnızca yerel önizleme için bir yönlendirme sayfası; Firebase'de aynı işi
# firebase.json içindeki 301 yönlendirmesi yapar.
SKIP = {"hakkinda.html"}
EXTRA = ("robots.txt", "sitemap.xml", "llms.txt", "llms-full.txt")


def main():
    pages = json.loads((ROOT / "web-content-manifest.json").read_text(encoding="utf-8"))
    files = [p for p in pages if p not in SKIP] + list(EXTRA)
    missing = [p for p in files if not (ROOT / p).is_file()]
    if missing or not (ROOT / "assets").is_dir():
        raise SystemExit("Eksik dosya: " + ", ".join(missing or ["assets/"]))

    if OUT.exists():
        shutil.rmtree(OUT)  # yalnızca üretilen hosting/ klasörü
    for path in files:
        target = OUT / path
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / path, target)
    shutil.copytree(ROOT / "assets", OUT / "assets")
    stamp_assets([OUT / p for p in files if p.endswith(".html")])
    print(f"hosting/ hazır: {len(files)} dosya + assets/.")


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
