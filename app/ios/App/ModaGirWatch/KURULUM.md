# Apple Watch uygulaması — kurulum

Kod hazır: `ModaGirWatch/` (saat uygulaması), `App/WatchLink.swift` (iPhone tarafı), `src/watch.js` (sayaçla eşleşme).
Xcode projesindeki `ModaGirWatch` target'ı ana uygulamaya gömülüdür; iPhone uygulamasıyla birlikte yüklenir. watchOS 8 ve üstü (Series 3 dahil).

Aşağıdaki adımlar yapılana kadar GitHub derlemesi saat uygulamasını **otomatik olarak dışarıda bırakır**
(`app/ios/scripts/ci_signing.py`); TestFlight derlemesi bozulmaz.

## Apple Developer (developer.apple.com › Certificates, Identifiers & Profiles)

1. **App ID:** Identifiers › + › App IDs › App › açıklama "Moda Gir Watch",
   Bundle ID (Explicit) `com.modagir.app.watchkitapp` › Capabilities'te bir şey işaretleme › Register.
2. **Profil:** Profiles › + › Distribution › **App Store Connect** › App ID: `com.modagir.app.watchkitapp` ›
   mevcut Apple Distribution sertifikası › ad "Moda Gir Watch App Store" › Generate › Download.

Ana uygulamanın ve widget'ın profillerine dokunma.

## GitHub (repo › Settings › Secrets and variables › Actions)

3. Profilin base64'ünü al (Windows PowerShell):
   `[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\...\Moda_Gir_Watch_App_Store.mobileprovision")) | Set-Clipboard`
4. New repository secret › ad `IOS_WATCH_PROVISION_PROFILE_BASE64` › yapıştır › Add secret.

Sonraki derlemede günlükte "Apple Watch: included" yazar.

## Önizleme (imza gerekmez)

Actions › "iOS build → TestFlight" › Run workflow › "Yalnızca Apple Watch önizlemesi": simülatörde derler,
ekran görüntülerini `watch-ekranlari` adıyla saklar.

## App Store'a gönderirken

Saat uygulaması olan sürüm için App Store Connect en az bir Apple Watch ekran görüntüsü ister.
Saat uygulamasının `MARKETING_VERSION`'ı ana uygulamayla aynı olmalı.
