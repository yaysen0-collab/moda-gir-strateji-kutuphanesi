# Moda Gir · iOS uygulaması

Vite ile yazılmış sade JS uygulaması, Capacitor 8 ile iOS'a paketlenir; aynı derleme tarayıcıda web vitrini olarak açılır (04 Dene araçları yerine uygulama kartı, `src/web-funnel.js`). İçerik `../content/strategies.json` (stratejiler) ve `../content/articles.json` (özgün içerikler) dosyalarından gelir ve derlemeye gömülür, bu yüzden uygulama çevrimdışı çalışır. Hesap ya da giriş yok.

```text
npm install
npm run dev       # http://localhost:5173 · telefondan aynı ağdaki IP adresiyle açılabilir
npm run build     # dist/ klasörü → Capacitor bu klasörü paketler
npm run icerik    # content/strategies.json dosyasını doğrular
npm run ios       # derler, ios/ projesini günceller ve Xcode'da açar (yalnızca Mac)
npm run sync      # derler ve ios/ projesini günceller (içerik ya da kod değişince)
npm run ikonlar   # assets/icon-only.png ve splash.png dosyalarından ikon ve açılış ekranı üretir
```

## Yerel uygulama

- **Kimlik:** `com.modagir.app`. Mağazaya yüklemeden önce kendi alan adına göre değiştirebilirsin (`capacitor.config.json` + `npx cap sync`).
- **Ekran yönü:** Yalnızca dikey (`Info.plist`). iOS sürümü yalnızca iPhone için. iPad'de iPhone uygulaması olarak açılır.
- **Eklentiler:** Preferences (kullanıcı verisi), Local Notifications (odak bitiş bildirimi), Keep Awake (ekranı açık tutma), Haptics (titreşim), App (uygulamaya dönüş, kestirme geri dönüş adresleri), Filesystem + Share (takvim dosyası). Durum çubuğu ve safe-area için Capacitor'ın kendi `SystemBars` bileşeni kullanılıyor.
- **iOS'u derlemek için:** Xcode yüklü bir Mac gerekir. Projeyi Mac'e kopyala, `npm install` ve `npm run ios` komutlarını çalıştır. **Signing & Capabilities** bölümünde Apple ekibini seç.
- `ios/` klasörü git'te tutulur. Bu klasörlere kopyalanan web dosyaları ve derleme çıktıları tutulmaz.

Tarayıcıda telefon görünümüyle denemek için geliştirici araçlarında cihaz modunu aç (ör. 390×844).

## Yapı

| Dosya | Görev |
|---|---|
| `src/main.js` | Hash tabanlı yönlendirme ve üç sekmeli alt çubuk (**Ana Sayfa**, **Stratejiler**, **Özgün İçerikler**). Ekranlar: `#/`, `#/stratejiler[?kategori=…]`, `#/strateji/<slug>`, `#/icerikler`, `#/icerik/<slug>`, `#/odak` (yalnızca 04 Dene'den), `#/odak/sessiz`, `#/kose/<slug>` (“Köşeni seç”: sayaçtan önce dört mekân fotoğrafı, `src/places.js`), `#/tamam/<slug>` (denenen stratejinin paylaşım kartı), `#/hatirlatici` (günlük hatırlatıcı + Siri / kilit ekranı kestirmesi), `#/gunun-stratejisi` (günün stratejisinin Dene adımına yönlendirir; hatırlatıcı bildirimi ve `modagir://basla` buraya açılır) |
| `src/content.js` | Strateji ve özgün içerik verisi, kategoriler, 4 adım, arama |
| `src/i18n.js`, `src/locales/` | Dil: Türkçe (kaynak), İngilizce, İspanyolca. Cihazın diline göre açılır, Hakkında & Destek ekranından değişir. Arayüz metinleri `locales/en.js` ve `locales/es.js` (aynı anahtarlar), içerik `content/en` ve `content/es`. Yeni bir strateji üç dilde de tam olmadan site yayınlanmaz (`web-hazirla.py`) |
| `src/store.js` | Cihazdaki kullanıcı verisi: okuma ilerlemesi, odak oturumu ve geçmişi, ayarlar. Uygulamada Preferences, tarayıcıda localStorage kullanır |
| `src/timer.js` | Odak oturumu. Bitiş zamanını saklar, uygulama arka plana alınsa da doğru süreyi hesaplar |
| `src/device.js` | Cihaz özellikleri. Uygulamada Capacitor eklentilerini, tarayıcıda web API'lerini kullanır |
| `src/focus-shield.js` | **Kaset Kilit Modu** (tam ekran, yazısız siyah odak kalkanı: kaset + dijital rakamlar, yan çevrilebilir; 2,5 sn basılı tutarak açılır, o sırada makaralar geri sarar) ve uygulamadan çıkıp dönünce gösterilen yumuşak uyarı kartı. Diğer uygulamaları kilitlemez (iOS izin vermez); ekran kilidi ile uygulama değiştirme WebView'da ayırt edilemediği için odak sayacını hiç durdurmaz, yalnızca arka plan sesini duraklatır |
| `src/orientation.js` | **Acil Durum** kilit ekranının yan çevrilmesi (iPhone). Uygulama diktir; yalnızca bu ekran açıkken döner (`ios/App/App/OrientationPlugin.swift`). Acil Durum: ana sayfadaki kırmızı düğme ya da widget (`modagir://focus`) → süre sormadan ileri sayan oturum (`timer.js` `startEmergency`, en çok 8 saat) → `focus-shield.js` içindeki dijital saatli kilit |
| `src/scenes.js` | Ateş ve yağmur sesinin arkasındaki sessiz videolar (`assets/sahneler/`): ses çalarken kartta, Kaset Kilit Modu'nda tam ekran |
| `src/segments.js` | Dijital saat rakamları (7 parça): kilit ekranında SVG, paylaşım kartında canvas. `segments.js` ve `card-art.js` web sitesindeki odak sayacına da kopyalanır (`web-icerik-aktar.py`) |
| `src/card-art.js`, `src/share-card.js` | Oturum sonu kartı (1080×1920) ve paylaşımı; cihazda çizilir, hiçbir yere yüklenmez |
| `src/synth-sounds.js` | Dosyasız iki odak sesi: kütüphane ortamı ve derin lo-fi / kahverengi gürültü. Her başlatmada 24 kHz mono kısa bir döngü üretilir (~70 ms), `ambient.js` kayıtlar gibi kesintisiz çalar |
| `src/cassette.js` | Odak ekranındaki kaset çalar ve kaset modu sesi. Açılıştaki 1,5 saniyelik geçiş `index.html` içinde |
| `src/cards.js`, `src/art.js` | Görsel kartlar (strateji, özgün içerik, konu) ile satır içi SVG ikonlar ve analog desenler (makara, dalga, halka, çizgi, nokta) |
| `src/views/` | `station` (Ana Sayfa · Karşılama İstasyonu), `reminders` (Hatırlatıcı & Kestirmeler; Hakkında & Destek ekranından açılır), `strategies` (Stratejiler sekmesi), `strategy` (akan okuma + 04 Dene), `articles` / `article` (özgün içerikler), `focus` (sayaç), `corner` (köşe seçimi), `done` (strateji kartı), `silence-setup` |
| `scripts/kaset-gorselleri.mjs` | Web'deki kaset görsellerinden mobil WebP sürümlerini üretir: `node scripts/kaset-gorselleri.mjs` |
| `src/html.js` | Ekrana yazılan her değeri HTML'e karşı güvenli hâle getiren şablon yardımcısı |

## Rahatsız Etme (odak oturumunda sessize alma)

`src/silence.js` platforma göre karar verir. Kullanıcı tarafındaki kurulum ekranı: **Odak › Rahatsız Etme** (`#/odak/sessiz`).

| | Nasıl çalışır | Yerel kod |
|---|---|---|
| iOS | Apple, uygulamaların Odak modunu açmasına izin vermiyor. (1) Kullanıcının kurduğu **“Moda Gir Odak”** kestirmesi oturum başında `shortcuts://x-callback-url` ile çalıştırılır. Kestirme bitince `modagir://odak` adresiyle uygulamaya dönülür. (2) **Odak Filtresi** (iOS 16+): Kullanıcı bir Odak açınca uygulama sonraki 15 dakika içinde açılırsa oturum otomatik başlar. | `ios/App/App/FocusModePlugin.swift`, `ModaGirFocusFilter.swift`, `MainViewController.swift` |
| Web | Sunulmaz; Rahatsız Etme ve odak ekranları yerine uygulama kartı gösterilir. | — |

## Performans kuralları

WebView'ı yormamak için `src/styles/app.css` şu kurallara uyar: `backdrop-filter` yok, tam ekran desen ya da maske yok, 3B dönüşüm yok, gölgeler küçük. Animasyonlar yalnızca `transform` ve `opacity` kullanır. Görseller WebP (~69 KB). Ses dosyası yok: kaset klikleri Web Audio ile sentezlenir (gürültü kaynağı olmadığı için cızırtı yok, dokunuşta gecikmesiz).
