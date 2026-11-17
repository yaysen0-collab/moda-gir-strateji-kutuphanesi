# Moda Gir · iPhone

SwiftUI ile yazılmış, içeriğini uygulamanın içinden okuyan iPhone projesi. En düşük hedef iOS 17. Proje, çalışma alanındaki web sürümünden ayrı.

## Mac'te aç

1. Bu klasörü bir Mac'e kopyala ve `ModaGir.xcodeproj` dosyasını Xcode'da aç.
2. `ModaGir` şemasıyla bir iPhone simülatörü seçip **Run** düğmesine bas.
3. Fiziksel cihaz ve dağıtım için **Signing & Capabilities** bölümünde kendi Apple ekibini seç. `com.modagir.ios` başlangıç bundle kimliğidir. Apple hesabında kullanacağın benzersiz kimliği ayarla.

## Kendi stratejilerini ekle

Mevcut yerel Moda Gir yönetim ekranında yazını ve kapak görselini kaydet. Uygulamaya girecek yazılarda **Yayın paketine dahil et** seçeneğini işaretle. Ardından proje ana klasöründe şu komutu çalıştır.

```text
python ModaGir-iOS/icerigi-aktar.py
```

Mac'te Python komutu `python3` olabilir. iOS klasörünü tek başına taşıdıysan, komuta yönetim ekranının `stratejiler.json` dosyasının yolunu da verebilirsin. Aktarım yalnızca hazır işaretli yazıları ve kapaklarını iOS projesine ekler. Üç örnek stratejinin yerini kendi yazıların alır. Yeni içerik için uygulamayı yeniden derlemen gerekir.

## App Store'a hazırlık

- Kendi stratejilerini ve kapaklarını aktar. Gerçek cihazda arama, kategoriler, deneme notu, paylaşım ve metin boyutu kontrollerini yap.
- Apple ekibi ve uygulama kaydı hazır olduğunda Xcode'da arşiv oluştur. TestFlight veya App Store Connect üzerinden bir deneme derlemesi yükle ve App Review adımlarını tamamla.
- App Store Connect'te gizlilik beyanı, kamuya açık gizlilik politikası ve destek adresleri ile mağaza bilgilerini hazırla.
- İçerikler paketle gelir. Kaydedilen stratejiler ve deneme notları cihazda tutulur. Bu sürümde uygulama hesabı, bülten veya üçüncü taraf analiz entegrasyonu yoktur.

[Xcode ve yükleme koşulları](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) · [Apple Developer Program](https://developer.apple.com/help/account/membership/programs-overview) · [Uygulama gizliliği](https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy)
