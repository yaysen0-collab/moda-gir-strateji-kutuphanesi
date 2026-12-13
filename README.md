# Moda Gir Strateji Kütüphanesi

Proje iki parçadan oluşur: statik web sitesi (kök klasör) ve iOS uygulaması (`app/`, Vite + Capacitor).
İkisi de içeriğini aynı kaynaktan alır: `content/strategies.json` (stratejiler) ve `content/articles.json` (özgün içerikler).
İçerik doğrudan bu JSON dosyalarında, kod üzerinden düzenlenir.

## İçerik ekleme ve güncelleme

1. `content/strategies.json` veya `content/articles.json` dosyasını düzenle. Şema ve aksiyon türleri `content/README.md` dosyasında.
2. Doğrula: `python icerik-aktar.py --kontrol` (ya da `app/` içinde `npm run icerik`).
3. Web sayfalarını yeniden üret: `python -B web-icerik-aktar.py` (ayrıntılar `WEB-ICERIK.md`).
4. Uygulamayı derle: `app/` içinde `npm run build`, iOS için `npm run ios` (derler, `cap sync ios` yapar ve Xcode'u açar).

## Web sitesi

Yerel önizleme için `index.html` dosyasını tarayıcıda aç ya da proje klasöründe `python -m http.server 8000` çalıştırıp `http://localhost:8000` adresine git.

- Ana sayfa, kütüphane, kategoriler ve hakkımızda sayfaları kök klasördedir. `hakkinda.html`, Hakkında & Destek sayfasına (`hakkimizda.html`) yönlendirir.
- Strateji (`stratejiler/`), özgün içerik (`icerikler/`) ve çalışma kartı (`calisma-kartlari/`) sayfaları `web-icerik-aktar.py` ile üretilir; elle düzenleme bir sonraki üretimde ezilir. Ortak üst menü ve alt bilgi `web_sablon.py` içindedir.
- **Odak sayacı** (`odak.html`, `en/focus.html`): uygulamadaki Acil Durum'un web sürümü, süre sormadan ileri sayar. Sayfa `web-icerik-aktar.py` (`TIMER_COPY`) ile üretilir; davranış `assets/js/odak/sayac.js`, görünüm `assets/css/odak.css`. Rakam ve kart çizimi `app/src` içinden kopyalanır. JavaScript modülleri için `index.html`'i dosyadan değil yerel sunucudan aç.
- Web, strateji sayfalarında etkileşimli "Dene" araçları sunmaz: her stratejinin sonunda Moda Gir iOS uygulamasına yönlendiren kart vardır. Bağlantı `app/src/app-info.js` içindeki `APP_STORE_URL` / `APP_WAITLIST_URL` alanlarından gelir.
- Strateji kapakları (`assets/images/kapaklar/<slug>.svg`) her stratejinin `accentColor` renginden `web-icerik-aktar.py` tarafından üretilir; "Gerçek isimler, gerçek hikâyeler" kartlarındaki alıntılar aynı dosyadaki `QUOTES` listesinden gelir (hikâyedeki "Alıntı" metninden birebir kesit olmalı).
- **Site ayarları:** `assets/js/ayarlar.js` — `NEWSLETTER_FORM_URL` (bülten), `CONTACT_FORM_URL` (iletişim formu), `CONTACT_EMAIL`, `INSTAGRAM_URL`, `YOUTUBE_URL`, `TIKTOK_URL`. Umami için `umamiWebsiteId` ve `umamiScriptUrl`: script yalnızca ziyaretçi çerez bildiriminde "Kabul Et" dedikten sonra yüklenir; site kimliği boşsa hiç yüklenmez. Form adresleri boşken istekler e-posta uygulamasında hazır açılır; sosyal hesap adresi boşsa bağlantı gösterilmez. İletişim formuna bir servis adresi girersen gizlilik metnini de güncelle.
- İletişim sayfaları: `iletisim.html` ve `en/contact.html`; İngilizce ana sayfa: `en.html` (öne çıkan strateji ve hikâye çevirileri `web-icerik-aktar.py` içindeki `EN_STRATEGIES` / `EN_ARTICLES`).
- Google Fonts erişilemediğinde sistem yazı tipleri kullanılır.

## Teknik yayın (Firebase Hosting · https://modagir.app)

Kökteki `package.json` komutları:

```text
npm run seo        # canonical, og:url, og:image, sitemap.xml, robots.txt → https://modagir.app
npm run build      # içeriği doğrular, sayfaları üretir, SEO etiketlerini işler, hosting/ klasörünü hazırlar
npm run deploy     # firebase deploy --only hosting
npm run build:app  # iOS uygulamasının web derlemesi (app/dist)
```

Alan adı `yayin-seo.mjs` içindeki `SITE_URL` değerindedir. `firebase deploy` her seferinde önce `yayin-seo.mjs` ve `web-hazirla.py` dosyalarını çalıştırır; yayına yalnızca `hosting/` klasörü (site sayfaları, `assets/`, robots ve sitemap) gider. Proje: `modagir-69ff6` (`.firebaserc`).

`npm run seo` ayrıca `llms.txt` / `llms-full.txt` (yapay zekâ arama motorları için içerik dizini), `hreflang`, Twitter Card ve JSON-LD (`Article`, `WebSite`, `Organization`) üretir; `seo-lastmod.json` her sayfanın içeriğinin son değiştiği günü tutar (site haritasındaki `lastmod`).

## Bülten

### İlk kurulum

1. Buttondown'da Moda Gir için bir bülten hesabı oluştur. Herkese açık bülten adresindeki kullanıcı adını kopyala.
2. `assets/js/bulten.js` dosyasını aç. `buttondownUsername` alanındaki boş tırnakların içine kullanıcı adını yaz ve dosyayı kaydet. Bu alana API anahtarı veya parola girme.
3. Yayındaki siteden kendi e-posta adresinle formu dene. Abonelik onayının geldiğini ve adresin Buttondown panelinde göründüğünü kontrol et.

### Her haftanın sayısı

Buttondown panelinde **Emails → New** seç. Konuyu “Moda Gir · Haftanın kişisi — [ad]” biçiminde yaz. Gövdede kişiyi bir cümleyle tanıt, yöntemini ve bu hafta denenebilecek bir adımı yaz. Sonuna yayındaki strateji sayfasının tam HTTPS adresini ekle. Önce **Preview** ile kendine test gönder, ardından gönderim zamanını seç.

[Buttondown abonelik formu](https://docs.buttondown.com/building-your-subscriber-base) · [Bülten yazma, test ve planlama](https://docs.buttondown.com/sending-emails)

## Yayın öncesi

1. Örnek (`"sample": true`) işaretli içerik kalmadığını `python icerik-aktar.py --kontrol` çıktısından doğrula.
2. Alan adı ve statik barındırma seçildikten sonra `node yayin-seo.mjs` ile canlı adresi işle. Üretim adresinde sayfaları, mobil görünümü, paylaşım önizlemesini ve İngilizce önizleme bağlantısını kontrol et.
3. App Store bağlantısı belli olduğunda `app/src/app-info.js` içindeki `APP_STORE_URL` alanını doldur, web sayfalarını yeniden üret ve uygulamayı derle.
4. Umami için canlı yayın adresi ve site kimliği belli olduğunda ziyaretçi ölçümünü bağla.

Eski SwiftUI denemesi `arsiv/` klasöründe duruyor.
