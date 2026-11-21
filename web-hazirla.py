"""Firebase Hosting için yayın klasörünü (hosting/) hazırlar.

    python -B web-hazirla.py

firebase.json bunu her `firebase deploy` öncesinde kendiliğinden çalıştırır. Yalnızca sitenin
dosyaları kopyalanır (izin listesi): web-content-manifest.json içindeki sayfalar, robots.txt,
sitemap.xml ve assets/. Uygulama kaynağı, içerik JSON'ları, betikler ve belgeler yayına girmez.
İçerik değiştiyse önce `python -B web-icerik-aktar.py` ile sayfaları yeniden üret.
"""
import json
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "hosting"
# hakkinda.html yalnızca yerel önizleme için bir yönlendirme sayfası; Firebase'de aynı işi
# firebase.json içindeki 301 yönlendirmesi yapar.
SKIP = {"hakkinda.html"}
EXTRA = ("robots.txt", "sitemap.xml")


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
    print(f"hosting/ hazır: {len(files)} dosya + assets/.")


if __name__ == "__main__":
    main()
