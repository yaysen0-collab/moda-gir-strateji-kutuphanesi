# Ana ekran widget'ı — kurulum

Kod hazır: `ModaGirWidget/` (widget), `App/WidgetBridgePlugin.swift` (uygulama → widget veri köprüsü),
`src/widget.js` (oturum değişince köprüyü çağırır), `src/silence.js` (`modagir://focus`: sayaç hemen
başlar; `modagir://random`: her seferinde farklı bir strateji). Xcode projesinde `ModaGirWidgetExtension` target'ı ana uygulamaya gömülü.

Widget ile uygulama veriyi **App Group** üzerinden paylaşır: `group.com.modagir.app`.
App Group ve widget'ın App ID'si yalnızca Apple Developer hesabında açılabilir. Bunlar yapılana kadar
GitHub Actions derlemesi widget'ı **otomatik olarak dışarıda bırakır** ve uygulama eskisi gibi derlenir
(`app/ios/scripts/ci_signing.py`). Yani aşağıdaki adımlar yapılmadan da TestFlight derlemesi bozulmaz.

## Apple Developer (developer.apple.com › Certificates, Identifiers & Profiles)

1. **App Group oluştur:** Identifiers › + › App Groups › açıklama "Moda Gir", kimlik `group.com.modagir.app`.
2. **Ana uygulamanın App ID'si** (`com.modagir.app`) › Capabilities › **App Groups**'u işaretle ›
   Configure › `group.com.modagir.app` › Save.
3. **Widget App ID'si oluştur:** Identifiers › + › App IDs › App › açıklama "Moda Gir Widget",
   Bundle ID (Explicit) `com.modagir.app.widget` › Capabilities › **App Groups** › `group.com.modagir.app`.
4. **Profiller** (Profiles › +, tür: App Store Connect / Distribution, mevcut Apple Distribution sertifikası):
   - Ana uygulamanın profilini **yeniden üret** (App Group eklendiği için eskisi artık geçersiz): `com.modagir.app`.
   - Widget için yeni profil: `com.modagir.app.widget`.
   İkisini de indir (.mobileprovision).

## GitHub (repo › Settings › Secrets and variables › Actions)

- `IOS_PROVISION_PROFILE_BASE64`: yeniden üretilen ana uygulama profilinin base64'ü (eskisinin yerine).
- `IOS_WIDGET_PROVISION_PROFILE_BASE64` (yeni): widget profilinin base64'ü.

base64 almak (Mac): `base64 -i Profil.mobileprovision | pbcopy` · (Windows PowerShell):
`[Convert]::ToBase64String([IO.File]::ReadAllBytes("Profil.mobileprovision")) | Set-Clipboard`

Sonraki derlemede günlükte "Widget: included" yazar; widget TestFlight sürümünde ana ekrana eklenebilir
(ana ekrana uzun bas › + › Moda Gir). iOS 17 ve üstünde görünür; uygulamanın kendisi iOS 15'te çalışmaya devam eder.

## Sürüm numarası

Widget'ın sürümü uygulamayla aynı olmalı (App Store bunu ister). Uygulamanın `MARKETING_VERSION`'ı
değiştiğinde widget target'ındakini de aynı değere getir (project.pbxproj'da `com.modagir.app.widget`
satırlarının yanındaki `MARKETING_VERSION`). Derleme numarası CI'da ikisine birden verilir.

## Mac'te geliştirme

Xcode imzalamayı otomatik yapar: App ve ModaGirWidgetExtension target'larında Signing & Capabilities
sekmesinde ekip seçili olsun; App Groups ikisinde de `group.com.modagir.app` görünür.
