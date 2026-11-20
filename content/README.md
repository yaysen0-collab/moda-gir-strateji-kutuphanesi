# Uygulama içeriği · `strategies.json` (şema 1)

Mobil uygulamanın tek veri kaynağı bu klasördür. Dosyayı elle düzenleyebilir ya da yerel yönetimden üretebilirsin.

```text
python icerik-aktar.py            # yönetimde "Yayın paketine dahil et" işaretli yazıları strategies.json ile birleştirir
python icerik-aktar.py --kontrol  # dosyayı değiştirmeden doğrular ve yönetimle senkron durumunu yazar
```

Aktarım, yazmadan önce içeriği doğrular. Hata varsa mevcut dosya olduğu gibi kalır. Kapaklar `kapaklar/` klasörüne yazılır.

**Aktarım dosyayı ezmez, birleştirir.** Yönetim yalnızca kendi kaydettiği yazıları (aynı `id`) günceller; yeni yazılar listenin başına eklenir. Elle yazılmış stratejiler ve kapakları olduğu gibi kalır. Bu stratejilerdeki `theme`, `accentColor`, `silence` / `gaze` / `ambient` aksiyonları ve özel buton metinleri yönetim ekranında yoktur. Bu kayıtlar yalnızca bu dosyada düzenlenir. Bir stratejiyi kaldırmak için kaydı bu dosyadan sil. Yeni bir yazının adresi mevcut bir stratejiyle çakışırsa aktarım durur.

## Strateji

| Alan | Tür | Not |
|---|---|---|
| `id` | metin | Değişmez kimlik. Kullanıcının ilerlemesi ve notları buna bağlanır. |
| `slug` | metin | `kucuk-harf-ve-tire`, web sayfasının adresiyle aynı |
| `title`, `summary` | metin | |
| `category` | metin | `odaklanma`, `karar-verme`, `ogrenme`, `zaman-yonetimi`, `disiplin`, `yaraticilik` |
| `theme` | metin, isteğe bağlı | Kapaktaki motif: `dikkat`, `baslama`, `hazirlik`, `zihin`, `planlama`. Yoksa kategoriden türetilir. |
| `accentColor` | metin, isteğe bağlı | Kapağın imza rengi, `#RRGGBB`. Yoksa temadan türetilir. |
| `minutes` | tam sayı | Tahmini okuma süresi |
| `person` | metin | Boş olabilir |
| `source` | `{note, url}` veya `null` | `url` yalnızca `https://` ya da `null` |
| `intents` | metin listesi | Arama ifadeleri |
| `cover` | `{src, alt}` veya `null` | `src` → `kapaklar/…` |
| `sample` | true/false | Örnek içerik işareti |
| `steps` | nesne | `discover` (01 Keşfet), `understand` (02 Anla), `adapt` (03 Kendine Uyarla), `try` (04 Dene). Her biri `{title, body}`. `body` içindeki her satır bir paragraftır. |

`steps.try.actions` en fazla 3 aksiyon içerir. Uygulama bunları Dene adımında düğme olarak gösterir.

## Dene aksiyonları

```json
{"type": "focus", "label": "25 dakikalık odak başlat", "minutes": 25, "silence": true, "keepAwake": true}
```
Odak sayacı. `silence`: Android'de Rahatsız Etme modunu açmayı, iOS'ta Odak kestirmesini önerir. `keepAwake`: oturum boyunca ekranı açık tutar. Süre 1–180 dk.

```json
{"type": "calendar", "label": "Takvime ekle", "title": "Zaman kaydını gözden geçir", "minutes": 15, "dayOffset": 1, "time": "18:00"}
```
Takvim hatırlatıcısı. `dayOffset` gün sonra, `time` saatinde başlayan bir öneri sunar. Kullanıcı tarihi değiştirebilir.

```json
{"type": "reflect", "label": "Çalışma kartını doldur", "prompts": ["Vermek istediğim karar ne?"]}
```
Dene kartında "Kendine sor" soruları olarak gösterilir (1–5 soru). Her sorunun altında isteğe bağlı bir not alanı vardır; yazılanlar cihazda strateji `slug` değerine göre saklanır ve "Temizle · yeni oturum" ile silinir. Yönetimdeki "Yazdırılabilir çalışma kartı" alanından üretilir.

```json
{"type": "silence", "label": "Rahatsız Etme Modunu Aç ve Telefonu Bırak"}
```
Sayaçsız Rahatsız Etme. Sayaç başlatmaz; Android'de Rahatsız Etme'yi açar, iOS'ta "Moda Gir Odak" kestirmesini çalıştırır, ardından "Rahatsız Etme aktif" bildirimini gösterir. Unutulmasın diye 3 saat sonra kendiliğinden kapanır.

```json
{"type": "ambient", "label": "Yağmur Sesini Başlat", "sound": "rain"}
```
Süresiz arka plan sesi oynatıcısı (başlat/durdur, ses seviyesi). `sound`: `rain` (yağmur) veya `fire` (ateş çıtırtısı). `app/public/audio/` içindeki kayıt kesintisiz döngüde çalar: önce `<ad>.wav`, yoksa `<ad>.mp3` (`yagmur`, `ates`). Kayıtlar kamu malı (Wikimedia Commons; kaynaklar `app/src/ambient.js` başında). Dosya yoksa 180 Hz altı derin bir uğultu çalar. İnternet gerekmez; stratejiden çıkınca durur.

```json
{"type": "gaze", "label": "Tam Ekran Odak Noktasını Aç"}
```
Tam ekran görsel odak modu. Ekranı sakin bir şafak gölü manzarası kaplar (satır içi SVG, dosya indirmez, hareketsiz). Ufkun tam ortasında küçük, sabit bir odak noktası vardır. Yazı ve sayaç yoktur. Açıkken ekran kararmaz; "× Çık", ESC veya Android geri tuşuyla kapanır.

```json
{"type": "move", "label": "3 Dakikalık Hareket Ritmini Başlat", "exercise": "squat", "seconds": 180}
```
Hareket kaseti. Dene alanında tek bir düğme olarak görünür. Basınca tam ekran kaset sahnesi açılır (`#/hareket/<slug>`). Sahnede satır içi SVG bir insan silüeti yaklaşık 3 saniyelik döngüyle squat yapar, çevresinde nabız halkası atar. Altında `seconds` süreli (30–600 sn) geri sayım ve bant çubuğu vardır; geri sayım sahne açılınca başlar. Duraklat / Devam et, "Kasedi çıkar" ile stratejiye dönülür. Süre bitince titreşim verir. Açıkken ekran kararmaz. Görsel dosyası indirmez, yalnızca CSS `transform` / `opacity` animasyonu kullanır. "Azaltılmış hareket" ayarı açıksa figür sabit durur. `exercise`: şimdilik yalnızca `squat`.

Bilinmeyen ya da yazım hatası olan alanlar doğrulamada hata verir. Yeni bir alan eklemek için önce `icerik-aktar.py` dosyasındaki şemayı güncelle ve `schemaVersion` değerini artır.

# Özgün içerikler · `articles.json` (şema 1)

Uygulamadaki **Özgün İçerikler** sekmesi bu dosyadan beslenir. Dosya elle düzenlenir. `python icerik-aktar.py --kontrol` her iki dosyayı da doğrular.

| Alan | Tür | Not |
|---|---|---|
| `id`, `slug` | metin | `slug`: `kucuk-harf-ve-tire` |
| `kind` | metin | `hikaye`, `kitap` veya `makale`. Kartın ikonunu ve rengini belirler. |
| `title`, `summary` | metin | Kartlarda yalnızca başlık ve kişi görünür. Özet, okuma ekranının başında yer alır. |
| `person` | metin | Boş olabilir |
| `role` | metin, isteğe bağlı | Kişinin kısa unvanı (en çok 60 karakter). Kart kapağında adın altında görünür. |
| `minutes` | tam sayı | Okuma süresi |
| `accentColor` | metin, isteğe bağlı | Kartın ve okuma ekranı başlığının imza rengi, `#RRGGBB`. Yoksa türün rengi kullanılır. |
| `sections` | `[{heading, body}]` | 1–12 bölüm. `body` içindeki her satır bir paragraftır. |
| `source` | `{note, url}` veya `null` | |
| `relatedStrategy` | strateji `slug` değeri veya `null` | Okuma ekranının altında "04 Dene" düğmesi bu stratejiye götürür |
| `try` | `{title, body, actions}`, isteğe bağlı | Okuma ekranının sonunda lime zeminli "Dene" alanı. `actions` tek bir `focus` aksiyonudur (stratejilerdeki gibi `label`, `minutes`, `silence`, `keepAwake`). Varsa alttaki düğme oturumu doğrudan başlatır ve `relatedStrategy` bağlantısının yerini alır. |
| `sample` | true/false | |

**Sıralama:** Ana ekran, iki dosyada da ilk 6 kaydı "öne çıkanlar" olarak gösterir. Öne çıkarmak istediğin içeriği dosyanın başına taşı.
