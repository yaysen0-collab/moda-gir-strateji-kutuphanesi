# Yeni strateji bildirimleri — kurulum

Kod: `src/news.js` (açma/kapama, dokununca stratejiyi açma), `bildirim-gonder.mjs` (gönderme),
`.github/workflows/bildirim.yml` (main'e yeni strateji eklenince kendiliğinden). Hesap ve kişi listesi yok:
telefon `yeni-tr` / `yeni-en` / `yeni-es` kanalına abone olur.

1. **Apple › Keys › +**: ad "Moda Gir Bildirim", **Apple Push Notifications service (APNs)** › Configure:
   Sandbox & Production, Team Scoped › Register › `.p8` dosyasını indir (yalnızca bir kez iner), Key ID'yi not et.
2. **Apple › Identifiers › com.modagir.app**: **Push Notifications**'ı işaretle › Save.
3. **Apple › Profiles**: `com.modagir.app` profilini Edit › Save ile yenile, indir; base64'ünü GitHub'daki
   `IOS_PROVISION_PROFILE_BASE64` secret'ına yaz (eskisinin yerine).
4. **Firebase › modagir projesi › Add app › iOS**: Bundle ID `com.modagir.app` › `GoogleService-Info.plist`'in
   base64'ü GitHub'da `FIREBASE_IOS_PLIST_BASE64` secret'ı olur (repoda durmaz; derleme `ios/scripts/firebase_ekle.py` ile ekler).
5. **Firebase › Project settings › Cloud Messaging › APNs Authentication Key › Upload**: 1. adımdaki `.p8`, Key ID, Team ID.
6. **Firebase › Project settings › Service accounts › Generate new private key**: dosyanın içeriği GitHub'da
   `FIREBASE_SERVICE_ACCOUNT` secret'ı olur. Bu dosyayı repoya koyma, kimseyle paylaşma.

Bunlar yapılana kadar derleme bozulmaz; yalnızca bildirim açılamaz ("Şu an açılamadı").
App Store Connect › App Privacy: Identifiers › Device ID, "App Functionality", kimlikle bağlantısız, izleme yok.
