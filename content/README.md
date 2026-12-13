# Uygulama içeriği · `strategies.json` (şema 1)

Uygulamanın ve web sitesinin tek veri kaynağı bu klasördür. Dosyalar doğrudan kod üzerinden düzenlenir.

```text
python icerik-aktar.py --kontrol  # strategies.json + articles.json dosyalarını değiştirmeden doğrular
python -B web-icerik-aktar.py     # web sayfalarını bu dosyalardan yeniden üretir
```

Bir stratejiyi kaldırmak için kaydı bu dosyadan sil; `slug` değerleri benzersiz olmalı.

**Yayınlanmış bir strateji ya da içeriğin `id` ve `slug` değeri değiştirilmez.** Kullanıcının ilerlemesi `id`'ye,
çalışma kartı notları `slug`'a bağlıdır ve uygulama içeriği uzaktan güncellenir: slug değişirse web adresi
kırılır, kullanıcının notları da görünmez olur. Başlık, metin ve diğer alanlar serbestçe düzenlenebilir.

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
| `source` | `{note, url}` veya `null` | `url` yalnızca `https://` ya da `null`. Araştırmanın DOI (`https://doi.org/…`), PubMed ya da Google Scholar bağlantısı. Uygulamada ve web'de bağlantı adresine göre “Araştırmayı İncele ↗” (DOI, Scholar, dergi) ya da “Kaynağı İncele ↗” (biyografi, deneme, röportaj) olarak görünür. |
| `intents` | metin listesi | Arama ifadeleri |
| `cover` | `{src, alt}` veya `null` | `src` → `kapaklar/…` |
| `sample` | true/false | Örnek içerik işareti |
| `steps` | nesne | `discover` (01 Keşfet), `understand` (02 Anla), `adapt` (03 Kendine Uyarla), `try` (04 Dene). Her biri `{title, body}`. `body` içindeki her satır bir paragraftır. |

`steps.try.actions` en fazla 3 aksiyon içerir. Uygulama bunları Dene adımında düğme olarak gösterir.

## Dene aksiyonları

```json
{"type": "focus", "label": "25 dakikalık odak başlat", "minutes": 25, "silence": true, "keepAwake": true}
```
Odak sayacı. `silence`: iOS'ta Odak kestirmesini önerir. `keepAwake`: oturum boyunca ekranı açık tutar. Süre 1–180 dk.

```json
{"type": "calendar", "label": "Takvime ekle", "title": "Zaman kaydını gözden geçir", "minutes": 15, "dayOffset": 1, "time": "18:00"}
```
Takvim hatırlatıcısı. `dayOffset` gün sonra, `time` saatinde başlayan bir öneri sunar. Kullanıcı tarihi değiştirebilir.

```json
{"type": "reflect", "label": "Çalışma kartını doldur", "prompts": ["Vermek istediğim karar ne?"]}
```
Dene kartında "Kendine sor" soruları olarak gösterilir (1–5 soru). Her sorunun altında isteğe bağlı bir not alanı vardır; yazılanlar cihazda strateji `slug` değerine göre saklanır ve "Temizle · yeni oturum" ile silinir.

```json
{"type": "silence", "label": "Rahatsız Etme Modunu Aç ve Telefonu Bırak"}
```
Sayaçsız Rahatsız Etme. Sayaç başlatmaz; iOS'ta "Moda Gir Odak" kestirmesini çalıştırır, ardından "Rahatsız Etme aktif" bildirimini gösterir. Unutulmasın diye 3 saat sonra kendiliğinden kapanır.

```json
{"type": "ambient", "label": "Yağmur Sesini Başlat", "sound": "rain"}
```
Süresiz arka plan sesi oynatıcısı (başlat/durdur, ses seviyesi, dört ses arasında seçim, Kaset Kilit Modu). `sound` stratejinin varsayılan sesidir: `rain` (yağmur), `fire` (ateş çıtırtısı), `library` (kütüphane ortamı: uzak oda dinginliği, ara sıra sayfa çevirme) veya `lofi` (derin lo-fi: kahverengi gürültü üstünde sözsüz, düşük ritim). Kullanıcı oynatıcıdaki çiplerle diğer üç sese geçebilir. `rain` / `fire`: `app/public/audio/` içindeki kayıt kesintisiz döngüde çalar: önce `<ad>.wav`, yoksa `<ad>.mp3` (`yagmur`, `ates`). Kayıtlar kamu malı (Wikimedia Commons; kaynaklar `app/src/ambient.js` başında). Dosya yoksa 180 Hz altı derin bir uğultu çalar. `library` / `lofi` dosya kullanmaz: `app/src/synth-sounds.js` cihazda kısa, kesintisiz bir döngü üretir. İnternet gerekmez; stratejiden çıkınca durur. Kullanıcı ses açıkken uygulamadan çıkarsa ses duraklar; döndüğünde “Kaset duraklatıldı” kartı devam etmeyi sorar.

```json
{"type": "gaze", "label": "Tam Ekran Odak Noktasını Aç"}
```
Tam ekran görsel odak modu. Ekranı sakin bir şafak gölü manzarası kaplar (satır içi SVG, dosya indirmez, hareketsiz). Ufkun tam ortasında küçük, sabit bir odak noktası vardır. Yazı ve sayaç yoktur. Açıkken ekran kararmaz; "× Çık" ya da ESC ile kapanır.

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
| `try` | `{title, body, actions}`, isteğe bağlı | Okuma ekranının sonunda lime zeminli "Dene" alanı. `actions` tek bir aksiyondur: `focus` (stratejilerdeki gibi `label`, `minutes`, `silence`, `keepAwake`) ya da `tactile-beat` (aşağıda). Varsa alttaki düğme oturumu doğrudan başlatır ve `relatedStrategy` bağlantısının yerini alır. |
| `sample` | true/false | |

### Ritim egzersizi (yalnızca özgün içeriklerin `try` alanında)

```json
{"type": "tactile-beat", "label": "Ritim Egzersizini Başlat"}
```
İşitsel-taktil ritim egzersizi. Tam ekran sahne açılır (`#/ritim/<slug>`): 45 saniye boyunca "tik tak" çalar, kullanıcı sesi duyduğu an ortadaki büyük daireye dokunur. İlk 15 saniye saniyede bir vuruş, sonraki 30 saniye 0,55–1,65 sn arası değişen aralıklar (`app/src/tactile-beat.js`). Ses cihazda üretilir, dosya indirmez. Sesten sonraki 450 ms içindeki dokunuş her zaman eşleşme sayılır ve tepki süresine girer; erken pay düzenli bölümde 250 ms, düzensiz bölümde 120 ms'dir. Dairenin altında her dokunuşun sonucu yazar (yakaladın, erken, geç); zaman çizgisinde her ses ayrı işaretlenir. Daha erken ya da boş dokunuşlar ayrı sayılır. Sonunda eşleşme oranı, yakalanan ve kaçan vuruş, ortalama tepki süresi görünür; sonuç hiçbir yere kaydedilmez. "×", ESC ve geri ile kapanır; ekrandan ya da uygulamadan çıkınca ses ve zamanlayıcılar tamamen durur. Süre ve aralıklar sabittir, ek ayar almaz. 1.3 sürümünden eski uygulamalar bu türü tanımaz ve içeriği göstermez.

**Sıralama:** Ana ekran, iki dosyada da ilk 6 kaydı "öne çıkanlar" olarak gösterir. Öne çıkarmak istediğin içeriği dosyanın başına taşı.

## İngilizce (`en/`)

`en/strategies.json` ve `en/articles.json`, uygulamanın İngilizce metinleridir. Kayıtlar `id` ile eşleşir ve
yalnızca metin alanlarını içerir (`title`, `summary`, `source.note`, `intents`, `steps.*.title/body`,
aksiyonların `label` / `title` / `prompts`'u; içeriklerde `role`, `sections`, `try`). Renk, süre, kategori,
aksiyon türü ve ayarları her zaman Türkçe dosyadan gelir; listeler (aksiyonlar, sorular, bölümler) sıra ile eşleşir.
Türkçe bir metni değiştirdiğinde ya da yeni strateji eklediğinde İngilizcesini ve İspanyolcasını da
(`content/es/`, aynı biçim) ekle: biri eksikse site yayını durur (`web-hazirla.py`). Arayüz metinleri
`app/src/locales/en.js` ve `es.js`'te. Dili denemek için adrese `?lang=en`, `?lang=es` ya da `?lang=tr` ekle; uygulamada Hakkında › Dil'den değiştirilir.

## Uygulamaya App Store güncellemesi olmadan içerik gönderme

`firebase deploy --only hosting` bu klasördeki içeriği uygulamanın okuduğu adreslere de yayınlar
(`web-hazirla.py` → `hosting/content/`):

```text
https://modagir.app/content/tr/strategies.json   ← content/strategies.json
https://modagir.app/content/tr/articles.json     ← content/articles.json
https://modagir.app/content/en/strategies.json   ← content/en/strategies.json
https://modagir.app/content/en/articles.json     ← content/en/articles.json
https://modagir.app/content/es/strategies.json   ← content/es/strategies.json (yalnızca uygulama)
https://modagir.app/content/es/articles.json     ← content/es/articles.json (yalnızca uygulama)
```

Uygulama (`app/src/content.js`, `app/src/remote-content.js`) açılışta önce paketteki ya da son indirdiği
içeriği gösterir, ardından bu adresleri arka planda kontrol eder (en sık 30 dakikada bir) ve yeni içeriği
cihazda saklar. Ağ hatası, zaman aşımı ya da bozuk dosyada sessizce elindekini kullanmaya devam eder.
Uygulamanın tanımadığı bir aksiyon türü (ör. eski sürümlerde olmayan yeni bir `type`) içeren strateji o
sürümde gösterilmez; diğerleri etkilenmez. Şema değişikliği (`schemaVersion`) eski sürümleri kırar: yeni alan
eklemek serbest, var olan alanın anlamını değiştirmek değil. `"hidden": true` içerik yayına girmez.
`npm run dev` sırasında uzak içerik kapalıdır (yerel düzenlemeleri görürsün); denemek için adrese `?remote=1` ekle.
