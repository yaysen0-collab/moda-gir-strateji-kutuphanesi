# Moda Gir · Yayın Hazırlık Raporu (v1.0, 20 Kasım 2026)

405 kişilik ilk lansman ve App Store / web yayını öncesi uçtan uca denetim.

---

## 1. Teknik denetim: bulunanlar ve düzeltilenler

**Nasıl test edildi:** Tüm rotalar (ana ekran, Stratejiler + her kategori, 27 strateji sayfası, Dene derin bağlantısı, Özgün İçerikler + 5 içerik, Rahatsız Etme kurulumu, hareket kaseti, odak, Hakkında, Geri Bildirim, olmayan bir adres; toplam 46) gerçek bir tarayıcı motorunda (Chromium/Edge, DevTools protokolü) 360px ve 430px genişlikte otomatik açıldı. Her sayfada JS hataları, konsol hataları/uyarıları, başarısız ağ istekleri, HTTP 4xx/5xx ve ekran kenarından taşan öğeler toplandı. `npm run icerik` ile iki JSON dosyası şemaya karşı doğrulandı.

**Sonuç:** İki genişlikte de JS hatası, kırık bağlantı, eksik görsel/ses dosyası, başarısız istek veya yatay taşma yok. Ses dosyaları (`audio/yagmur|ates.bin`) derlemede mevcut ve göreli yolla yükleniyor.

| Bulgu | Etki | Düzeltme |
|---|---|---|
| Hareket kaseti doğrudan açılınca dokunuş olmadan `navigator.vibrate` çağrılıyordu | Konsol uyarısı | Sahne açılışındaki titreşim kaldırıldı (açan dokunuş zaten titreşim veriyor) |
| `localStorage.getItem` korumasızdı | Safari'de depolama/çerez engelliyse uygulama açılmazdı | `loadState` try/catch; depolama yoksa bellekte temiz başlar |
| `.button`, `.fb-done` gibi `display` kuralları `[hidden]`ı eziyordu | Gizli olması gereken öğeler görünebilirdi | Genel `[hidden] { display: none !important }` |
| Tam ekran katmanlarda (odak noktası, Rahatsız Etme rehberi) arka plan kayabiliyordu | iOS lastik bant / arkadaki sayfanın kayması | `touch-action: none; overscroll-behavior: contain` |
| `Info.plist`: `UIRequiredDeviceCapabilities = armv7` | iOS 15 hedefli 64-bit uygulamada yanlış | `arm64` |
| `Info.plist`: `ITSAppUsesNonExemptEncryption` yok | Her yüklemede ihracat uyumluluğu sorusu | `false` eklendi (uygulama yalnızca HTTPS/OS şifrelemesi kullanıyor) |
| Uygulama düzeyinde gizlilik bildirimi (`PrivacyInfo.xcprivacy`) yok | 2024'ten beri "required reason API" kullanan uygulamalarda ITMS uyarısı/ret | Dosya oluşturuldu (UserDefaults CA92.1, FileTimestamp C617.1, veri toplama/izleme yok). **Xcode'da hedefe eklenmeli (aşağıda)** |
| `package.json` sürümü 0.1.0, Xcode 1.0 | Tutarsız sürüm | 1.0.0 |

**Daha önce bu sürümde ele alınanlar (tekrar kontrol edildi):** iOS `datetime-local` taşması (takvim kartı), güvenli alanlar (`--safe-*`, SystemBars `insetsHandling: css`), modal odak yönetimi (`inert`, ESC), azaltılmış hareket desteği, 16px+ form alanları (iOS yakınlaştırma yapmaz).

**Bilinen sınırlar (kod dışı):**
- iPhone'da Rahatsız Etme'yi açan herkese açık bir API yok; çözüm Kestirmeler entegrasyonu + elle açma rehberi. Bu, App Store incelemesinde sorun değildir; özel `App-prefs:` bağlantıları bilerek kullanılmadı (ret sebebi).
- iOS'ta takvime ekleme `.ics` paylaşım menüsüyle çalışır (EventKit yerel ekranı Mac'te derlenip test edilmeden eklenmedi).
- Gerçek iPhone'da kaydırma/animasyon akıcılığı bu ortamda ölçülemedi; TestFlight'ta bakılmalı.

---

## 2. Pazar ve rakip kıyası

| | Moda Gir | Forest | Opal | Endel | Headspace |
|---|---|---|---|---|---|
| Ana vaat | Başlama anını kırmak: neden + nasıl + tek dokunuşla dene | Telefona dokunmama oyunu (ağaç büyüt) | Uygulama/site engelleme, ekran süresi | Yapay zekâ ile kişisel ses ortamı | Meditasyon, uyku, odak müziği |
| Bilimsel içerik | 27 kaynaklı strateji, 4 adımlı akış | Yok | Az | Ses bilimi iddiası | Rehberli seanslar |
| Eylem | Odak sayacı, Rahatsız Etme, takvim, hareket, çalışma kartı | Sayaç | Engelleme | Ses | Ses/seans |
| Hesap / veri | Yok, her şey cihazda | Hesap var | Hesap var | Hesap var | Hesap var |
| Dil / pazar | Türkçe yerli | Çok dilli | İngilizce ağırlıklı | Çok dilli | Çok dilli |
| Model | Ücretsiz (v1) | Tek seferlik / Pro | Abonelik | Abonelik | Abonelik |

**En güçlü farklılaşma noktaları**
1. **"Neden + nasıl + şimdi" tek akışta.** Rakipler ya araç (sayaç, engelleyici, ses) ya içerik (meditasyon) verir; Moda Gir her stratejiyi bilimsel gerekçesiyle anlatıp aynı ekranda uygulatıyor (Keşfet → Anla → Kendine Uyarla → Dene).
2. **Türkçe, yerli ve kaynaklı içerik.** Türkiye'de odak kategorisinde özgün Türkçe, kaynak gösteren bir kütüphane neredeyse yok.
3. **Özgün söyleşiler (Özgün İçerikler).** Gerçek isimlerin odak alışkanlıkları; Headspace'in ünlü anlatıcılarına karşı yerel ve samimi bir karşılık, paylaşılabilir içerik.
4. **Gizlilik.** Hesap, reklam ve izleme yok. (1.4'ten beri App Store etiketi "Veri Toplanmıyor" değil: bildirim anahtarı bildirilir.)
5. **Akılda kalan kimlik.** 3B kaset metaforu (kaseti tak / çıkar), ateş-yağmur sesleri; Forest'ın ağacı gibi markaya sahiplik veren bir ritüel.

**Zayıf yanlar / risk:** Engelleme yok (Opal'ın gücü), sosyal/oyunlaştırma yok (Forest'ın tutundurma motoru), iPhone'da Rahatsız Etme tek dokunuş değil (kestirme kurulumu gerekiyor).

### İlk 405 kullanıcıda izlenecek metrikler

Uygulama veri toplamadığı için bu metrikler **anonim ve isteğe bağlı** yollarla ölçülmeli: TestFlight / App Store Connect "App Analytics" (yalnızca paylaşmayı kabul edenler), geri bildirim formu ve kısa bir anket. Analiz SDK'sı eklenirse gizlilik metni ve App Store etiketi güncellenmeli.

| Metrik | Neden kritik | Hedef (ilk ay) |
|---|---|---|
| **İlk oturumda "Dene" oranı** (indirip ilk gün en az bir Dene aksiyonu başlatan) | Ürün vaadinin (başlamak) ilk anda karşılanıp karşılanmadığı | %50+ |
| **D1 / D7 / D30 tutundurma** (App Analytics) | Alışkanlık oluşuyor mu | D1 %35, D7 %15, D30 %8+ |
| **Haftalık tamamlanan odak oturumu / aktif kullanıcı** | Asıl değer anı | 3+ |
| **En çok denenen 5 strateji** (anket/geri bildirim) | İçerik yatırımı ve Pro paketi seçimi | — |
| **Geri bildirim hacmi ve türü** (hata / öneri / görüş) | Hata önceliği ve yol haritası | Her 10 kullanıcıdan 1 |
| **App Store puanı ve yorum sayısı** | Organik büyüme | 4.6+ |

### V2'de Pro (ücretli) olarak satılabilecekler

- **Odak Paketleri:** sınav dönemi, tez/yazı, kodlama, ev-ofis gibi bağlama göre küratörlü strateji programları (ör. 7 günlük "Başlama Kampı").
- **Genişletilmiş ses kütüphanesi** ve kaset koleksiyonu (yeni ortam sesleri, kaset tasarımları): kimliği para kazanmaya dönüştüren en doğal alan.
- **İlerleme ve içgörüler:** haftalık odak özeti, seri (streak), "en iyi çalıştığın saat" (yine cihazda hesaplanarak gizlilik vaadi korunur).
- **Özgün İçerikler arşivi + sesli söyleşiler** (podcast tarzı); yeni söyleşilere erken erişim.
- **Gelişmiş Dene araçları:** özel süreler, art arda bloklar (90/20 planları), iOS kestirmesinin hazır kurulumu, ekran üstü widget / Canlı Etkinlik sayacı.
- Ücretsiz katman: mevcut 27 strateji, temel sayaç ve iki ses kalmalı; değer önce kanıtlanmalı.

---

## 3. Uygulamaya eklenenler (bu sürüm)

- Ana ekran sol üst: "MODA GİR" altında **"Odaklanma & Başlama İstasyonu"** sloganı (360–430px'te tek satır, sağdaki ikonla çakışmaz).
- Sağ üstte bilgi ikonu → **Hakkında & Destek** (`#/hakkinda`): geri bildirim girişi, destek e-postası, tam **Gizlilik Politikası**, sürüm.
- **Geri Bildirim & İstek Gönder** (`#/geri-bildirim`): tür (Hata Bildir / Strateji · İçerik Öner / Görüş & Şikayet), zorunlu mesaj, isteğe bağlı e-posta. Gönderim: e-posta uygulaması mesajla hazır açılır (`mailto:`), mesaj ayrıca panoya kopyalanır, anında teşekkür ekranı. `src/app-info.js` içindeki `FEEDBACK_ENDPOINT`'e bir Formspree/webhook adresi yazılırsa mesaj doğrudan iletilir ve ekran "Geri bildirimin alındı" der (bu durumda gizlilik metnini ve App Store gizlilik etiketini güncelle).
- Ana ekran alt bilgisi: "Gizlilik politikasının tamamı", "Geri Bildirim & İstek Gönder", "Hakkında & Destek" bağlantıları.
- `public/gizlilik.html`: App Store Connect'e verilecek herkese açık gizlilik politikası sayfası (web uygulamasıyla birlikte `/gizlilik.html` adresinde yayınlanır). Metin `src/app-info.js` ile aynı; birini değiştirirsen diğerini de güncelle.
- Destek adresi: `src/app-info.js` → `SUPPORT_EMAIL`.

---

## 4. Apple'a gönderim öncesi kontrol listesi (senin yapacakların)

### Xcode
- [ ] `npm run build && npx cap sync ios`, ardından `npx cap open ios`.
- [ ] **`App/App/PrivacyInfo.xcprivacy` dosyasını hedefe ekle:** Proje gezgininde `App` klasörüne sağ tık → *Add Files to "App"…* → dosyayı seç, *Copy items* kapalı, *Targets: App* işaretli. Build Phases › Copy Bundle Resources içinde göründüğünü kontrol et.
- [ ] Signing & Capabilities: Team seç, Bundle ID `com.modagir.app`, *Automatically manage signing*.
- [ ] Sürüm: Version `1.0`, Build `1` (her yeni yüklemede Build'i artır).
- [ ] Deployment target iOS 15.0; cihaz ailesi yalnızca iPhone (iPad seçili değil — mağazada iPad ekran görüntüsü gerekmez).
- [ ] App ikonu (1024×1024, alfa yok — kontrol edildi ✓) ve LaunchScreen'in gerçek cihazda doğru göründüğünü kontrol et.
- [ ] Kestirme akışı (Kestirmeler uygulaması → `modagir://` dönüşü) ve Odak Filtresi bir iPhone'da denenmeli.
- [ ] Product › Archive → Distribute App → App Store Connect → Upload. Uyarı çıkmadığını kontrol et (özellikle privacy manifest).

### App Store Connect
- [ ] Yeni uygulama: ad "Moda Gir", birincil dil Türkçe, kategori **Üretkenlik** (ikincil: Eğitim veya Sağlık ve Fitness).
- [ ] **Gizlilik Politikası URL'si:** `https://modagir.app/gizlilik` (KVKK aydınlatma metnini de içerir; yayında, açıldığı doğrulandı).
- [ ] **Destek URL'si** (zorunlu): `https://modagir.app/iletisim`; e-posta: `iletisim@modagir.app`.
- [ ] **Kullanım koşulları:** Apple'ın standart EULA'sı yeterli; ek olarak `https://modagir.app/kullanim-kosullari` (uygulamada Hakkında › Yasal metinler).
- [ ] **App Privacy (gizlilik etiketi), 1.4'ten beri:** Identifiers › **Device ID** (bildirim anahtarı, Firebase Cloud Messaging); amaç App Functionality, kimliğe bağlı değil, tracking yok › **Publish**. `PrivacyInfo.xcprivacy` ile aynı olmalı. (1.3'e kadar "Data Not Collected" idi.)
- [ ] **Uygulama Gizliliği, diğer veriler:** Geri bildirim kullanıcının kendi e-posta uygulamasından gittiği için toplanan veri sayılmaz. `FEEDBACK_ENDPOINT` açarsan "Kullanıcı İçeriği › Müşteri Desteği" ve "E-posta Adresi" eklemen gerekir.
- [ ] Yaş derecelendirmesi anketi (beklenen: 4+).
- [ ] İhracat uyumluluğu: Info.plist'te `ITSAppUsesNonExemptEncryption = NO` olduğu için soru sorulmamalı.
- [ ] Ekran görüntüleri: 6.9" (1320×2868) ve 6.5" (1284×2778) iPhone; öneri sırası: ana ekran (kaset), bir strateji (başlık + Keşfet), Dene (odak sayacı), hareket kaseti, Özgün İçerikler, göl manzarası odak noktası.
- [ ] Açıklama, alt başlık (ör. "Odaklanma & Başlama İstasyonu"), anahtar kelimeler (odak, odaklanma, verimlilik, pomodoro, erteleme, çalışma, ders, rahatsız etme).
- [ ] **İnceleme notu (Review Notes):** Hesap/giriş yok. Rahatsız Etme: iOS buna API sunmadığı için kullanıcı isteğe bağlı bir Kestirme kurar ya da Denetim Merkezi'nden açar; uygulama yalnızca rehberlik eder. Bildirim izni odak oturumu bitince haber vermek, günlük hatırlatıcı ve (kullanıcı açarsa) yeni strateji bildirimleri için.
- [ ] TestFlight: önce iç test, sonra 405 kişilik dış test grubu (dış test ilk derlemede kısa bir Beta incelemesinden geçer). TestFlight "Test Bilgileri"ne geri bildirim e-postasını yaz.

### İnceleme kuralları açısından durum
- 2.1 Uygulama bütünlüğü: çökme/kırık bağlantı bulunmadı ✓ · placeholder içerik yok ✓ (`npm run icerik` örnek içerik uyarısı vermiyor)
- 4.2 Minimum işlevsellik: web sitesi kopyası değil; yerel bildirim, Kestirme/Odak Filtresi ile Rahatsız Etme (iOS), haptik, ekranı açık tutma gibi yerel özellikler var ✓
- 5.1.1 Gizlilik: uygulama içinde erişilebilir gizlilik politikası ✓, hesap yok (hesap silme gereksinimi doğmaz) ✓, destek iletişimi ✓
- 5.1.2 Veri kullanımı: izleme yok, reklam yok ✓
- Harici bağlantılar (Google Takvim, `mailto:`): Capacitor dış adresleri sistem uygulamasına (Safari / Mail) devreder; bu ortamda iPhone'da denenemedi → **TestFlight'ta Google Takvim bağlantısını ve geri bildirim formunu bir kez dene.**
