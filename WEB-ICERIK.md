# Web içerik aktarımı

## Dosya sınırları
- `app/`: güncel mobil uygulama (yalnızca referans).
- `arsiv/ModaGir-iOS-SwiftUI/`: eski mobil uygulama (yalnızca referans).
- `content/`: mobil uygulamanın strateji ve özgün içerik kaynağı (yalnızca okunur).
- Kökteki HTML sayfaları, `stratejiler/`, `icerikler/`, `calisma-kartlari/` ve `assets/`: web.

## Aktarım
`python -B web-icerik-aktar.py`

Bu komut mobil kaynakları okur; yalnızca web HTML sayfalarını ve `web-content-manifest.json` dosyasını üretir. Üretilen sayfalardaki elle yapılan değişiklikler yeniden aktarımda yazılır. Kaynak metinler, kaynak kişi, süre, kategori, arama niyetleri, adımlar, sorular ve takvim varsayılanları korunur. Yeni kapak görseli eklenmedi; mevcut kayıtların kapak alanları boş.

Web vitrini: strateji sayfalarında etkileşimli "Dene" araçları (sayaç, notlar, takvim dosyası) yoktur. "Bugün ne yapabilirsin?" bölümünün sonunda, uygulamanın tarayıcı sürümündekiyle (`app/src/web-funnel.js`) aynı kaset görünümlü "Bu Stratejiyi Moda Gir Uygulamasında Dene" kartı yer alır. Düğme bağlantısı `app/src/app-info.js` içindeki `APP_STORE_URL` → `APP_WAITLIST_URL` → destek e-postası sırasıyla seçilir; adresi orada değiştirip aktarımı yeniden çalıştır. `calisma-kartlari/` sayfaları soruları salt okunur gösterir ve aynı kartla biter. `hakkinda.html`, Hakkında & Destek sayfası `hakkimizda.html`'e yönlendirir.

Yönetim sayfasının yayın paketi bu aktarılmış sayfaları da içerir. Yayına hazır yönetim taslakları varsa aynı adreslerde öncelik onlara verilir. Buradaki aktarım yönetim taslaklarını veya mobil içerik dosyalarını değiştirmez. Web üzerinden metin düzenlemek için yönetimde ayrıca taslak oluşturulabilir; bu işlem mobil kaynakla iki yönlü eşitlenmez.

İçerikler verilen halleriyle aktarılmıştır; kaynak iddialarına yönelik bağımsız doğrulama yapılmamıştır. Herhangi bir yayınlama yapılmaz.
