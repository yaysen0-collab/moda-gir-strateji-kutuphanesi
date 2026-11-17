# Moda Gir · mobil uygulama

Vite ile yazılmış sade JS uygulaması, Capacitor 8 ile iOS ve Android'e paketlenir. İçerik `../content/strategies.json` (stratejiler) ve `../content/articles.json` (özgün içerikler) dosyalarından gelir ve derlemeye gömülür, bu yüzden uygulama çevrimdışı çalışır. Hesap ya da giriş yok.

```text
npm install
npm run dev       # http://localhost:5173 · telefondan aynı ağdaki IP adresiyle açılabilir
npm run build     # dist/ klasörü → Capacitor bu klasörü paketler
npm run icerik    # content/strategies.json dosyasını doğrular
npm run android   # derler, android/ projesini günceller ve Android Studio'da açar
npm run ios       # derler, ios/ projesini günceller ve Xcode'da açar (yalnızca Mac)
npm run sync      # iki platformu da günceller (içerik ya da kod değişince)
npm run ikonlar   # assets/icon-only.png ve splash.png dosyalarından ikon ve açılış ekranı üretir
```

## Yerel uygulama

- **Kimlik:** `com.modagir.app`. Mağazaya yüklemeden önce kendi alan adına göre değiştirebilirsin (`capacitor.config.json` + `npx cap sync`).
- **Ekran yönü:** Yalnızca dikey. Android'de `AndroidManifest.xml` (`screenOrientation="portrait"`), iOS'ta `Info.plist` ayarlı. iOS sürümü yalnızca iPhone için. iPad'de iPhone uygulaması olarak açılır.
- **Eklentiler:** Preferences (kullanıcı verisi), Local Notifications (odak bitiş bildirimi), Keep Awake (ekranı açık tutma), Haptics (titreşim), App (geri tuşu, uygulamaya dönüş), Filesystem + Share (takvim dosyası). Durum çubuğu ve safe-area için Capacitor'ın kendi `SystemBars` bileşeni kullanılıyor.
- **Android'i derlemek için:** [Android Studio](https://developer.android.com/studio) kur. Kurulum JDK ve Android SDK'yı da getirir. `npm run android` komutundan sonra Android Studio'da bir cihaz ya da emülatör seçip ▶ ile çalıştır.
- **iOS'u derlemek için:** Xcode yüklü bir Mac gerekir. Projeyi Mac'e kopyala, `npm install` ve `npm run ios` komutlarını çalıştır. **Signing & Capabilities** bölümünde Apple ekibini seç.
- `android/` ve `ios/` klasörleri git'te tutulur. Bu klasörlere kopyalanan web dosyaları ve derleme çıktıları tutulmaz.

Tarayıcıda telefon görünümüyle denemek için geliştirici araçlarında cihaz modunu aç (ör. 390×844).

## Yapı

| Dosya | Görev |
|---|---|
| `src/main.js` | Hash tabanlı yönlendirme ve üç sekmeli alt çubuk (**Ana Sayfa**, **Stratejiler**, **Özgün İçerikler**). Ekranlar: `#/`, `#/stratejiler[?kategori=…]`, `#/strateji/<slug>`, `#/icerikler`, `#/icerik/<slug>`, `#/odak` (yalnızca 04 Dene'den), `#/odak/sessiz` |
| `src/content.js` | Strateji ve özgün içerik verisi, kategoriler, 4 adım, arama |
| `src/store.js` | Cihazdaki kullanıcı verisi: okuma ilerlemesi, odak oturumu ve geçmişi, ayarlar. Uygulamada Preferences, tarayıcıda localStorage kullanır |
| `src/timer.js` | Odak oturumu. Bitiş zamanını saklar, uygulama arka plana alınsa da doğru süreyi hesaplar |
| `src/device.js` | Cihaz özellikleri. Uygulamada Capacitor eklentilerini, tarayıcıda web API'lerini kullanır |
| `src/cassette.js` | Odak ekranındaki kaset çalar ve kaset modu sesi. Açılıştaki 1,5 saniyelik geçiş `index.html` içinde |
| `src/cards.js`, `src/art.js` | Görsel kartlar (strateji, özgün içerik, konu) ile satır içi SVG ikonlar ve analog desenler (makara, dalga, halka, çizgi, nokta) |
| `src/views/` | `station` (Ana Sayfa · Karşılama İstasyonu), `strategies` (Stratejiler sekmesi), `strategy` (akan okuma + 04 Dene), `articles` / `article` (özgün içerikler), `focus` (sayaç), `silence-setup` |
| `scripts/kaset-gorselleri.mjs` | Web'deki kaset görsellerinden mobil WebP sürümlerini üretir: `node scripts/kaset-gorselleri.mjs` |
| `src/html.js` | Ekrana yazılan her değeri HTML'e karşı güvenli hâle getiren şablon yardımcısı |

## Rahatsız Etme (odak oturumunda sessize alma)

`src/silence.js` platforma göre karar verir. Kullanıcı tarafındaki kurulum ekranı: **Odak › Rahatsız Etme** (`#/odak/sessiz`).

| | Nasıl çalışır | Yerel kod |
|---|---|---|
| Android | Kullanıcı bir kez "Rahatsız Etme erişimi" izni verir. Sonra her oturum başlarken Rahatsız Etme **öncelikli** modda açılır. Duraklatınca ya da bitince eski hâline döner. Uygulama kapalıysa bunu bir alarm yapar. Kullanıcı Rahatsız Etme'yi zaten açtıysa ya da oturum sırasında değiştirdiyse uygulama dokunmaz. | `android/.../FocusMode.java`, `FocusModePlugin.java`, `FocusModeRestoreReceiver.java` |
| iOS | Apple, uygulamaların Odak modunu açmasına izin vermiyor. (1) Kullanıcının kurduğu **“Moda Gir Odak”** kestirmesi oturum başında `shortcuts://x-callback-url` ile çalıştırılır. Kestirme bitince `modagir://odak` adresiyle uygulamaya dönülür. (2) **Odak Filtresi** (iOS 16+): Kullanıcı bir Odak açınca uygulama sonraki 15 dakika içinde açılırsa oturum otomatik başlar. | `ios/App/App/FocusModePlugin.swift`, `ModaGirFocusFilter.swift`, `MainViewController.swift` |
| Web | Kullanıcıya elle açmasını hatırlatır. | — |

## Performans kuralları

Android WebView'ı yormamak için `src/styles/app.css` şu kurallara uyar: `backdrop-filter` yok, tam ekran desen ya da maske yok, 3B dönüşüm yok, gölgeler küçük. Animasyonlar yalnızca `transform` ve `opacity` kullanır. Görseller WebP (~69 KB). Ses dosyası yok: kaset klikleri Web Audio ile sentezlenir (gürültü kaynağı olmadığı için cızırtı yok, dokunuşta gecikmesiz).
