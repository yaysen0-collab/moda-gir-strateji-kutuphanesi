# Moda Gir Strateji Kütüphanesi

Yerel önizleme için `index.html` dosyasını tarayıcıda aç. Bir HTTP sunucusuyla denemek için proje klasöründe `python -m http.server 8000` komutunu çalıştır ve tarayıcıda `http://localhost:8000` adresini aç.

- Ana sayfa, kütüphane, kategoriler ve hakkımızda sayfaları kök klasördedir.
- Her strateji `stratejiler/` altında bağımsız bir HTML sayfasıdır. Yeni bir strateji eklediğinde kütüphane kartlarını, ilgili bağlantıları ve `yayin-seo.mjs` içindeki sayfa listesini güncelle.
- Karar verme çalışma kartını `calisma-karti.html` üzerinden yazdırabilirsin. Zaman yönetimi sayfası seçtiğin yerel tarih ve saat için 15 dakikalık bir takvim etkinliği indirir.
- Google Fonts erişilemediğinde sistem yazı tipleri kullanılır.

## Yerel yönetim

Windows Dosya Gezgini'nde proje klasörünü aç ve `Yonetimi-Ac.cmd` dosyasına çift tıkla. Sohbetteki dosya bağlantısı kod önizlemesini açabilir. Python 3 ile açılan yerel yönetim adresi `http://127.0.0.1:8780/`. Alternatif olarak klasörde `python yonetim.py` çalıştırıp bu adresi tarayıcıya yaz. İşin bitince açık komut penceresini kapatabilirsin.

1. **Yeni strateji** seç. Başlık, kategori, kısa özet ve dört metin bölümünü yaz. Kapak için JPG, PNG veya WebP yükleyebilirsin (en fazla 5 MB). Kapak görseli kütüphane kartında kullanılır. Kaynak, arama ifadeleri ve yazdırılabilir çalışma kartı alanları isteğe bağlıdır.
2. **Stratejiyi kaydet**. Okuma süresi yazının uzunluğundan hesaplanır. **Yazı sayfasını önizle** ile üretilen bağımsız sayfayı aç. Başlığı sonradan değiştirsen de sayfanın adresi korunur.
3. Pakete girmesini istediğin yazıda **Yayın paketine dahil et** seçeneğini işaretleyip kaydet. Ardından **Yayın paketini indir**. ZIP yalnızca hazır işaretlediğin yazıları, yüklediğin görselleri, site sayfalarını ve ilgili çalışma kartlarını içerir. Örnek stratejiler, taslaklar ve yönetim ekranı paket dışında kalır.
4. Alan adın hazır olduğunda HTTPS adresini paket paneline yaz. Bu, canonical adreslerini, paylaşım görsellerini, sitemap ve robots ayarlarını üretir. ZIP dosyasını açıp içeriğini seçtiğin statik barındırmaya yükle. Paket alma işlemi kendi başına siteyi internete göndermez.

Taslaklar ve kapaklar bu bilgisayardaki `.moda-gir/stratejiler.json` dosyasına yazılır. Tarayıcıyı kapatınca silinmez. Başka bir bilgisayara taşırken proje ile birlikte bu dosyayı da kopyala. Yönetim ekranı yalnızca bu bilgisayardan erişilir. Klasörün tamamı yerine yayın ZIP'ini kullan.

## Mobil uygulama içeriği

Mobil uygulama (iOS + Android, Capacitor) içeriğini `content/strategies.json` dosyasından okur. Yönetimde yazıyı **Yayın paketine dahil et** ile kaydettikten sonra `python icerik-aktar.py` komutunu çalıştır. Dene adımındaki düğme, yönetimdeki **Uygulamadaki Dene düğmesi** alanından gelir. Şema ve aksiyon türleri için `content/README.md` dosyasına bak. Eski SwiftUI projesi `arsiv/` klasöründe duruyor.

## Mevcut örnek sitenin teknik yayını

Canlı HTTPS adresi belirlendiğinde `node yayin-seo.mjs` komutuna o adresi argüman olarak ver. Komut yedi içerik sayfasının canonical ve Open Graph adreslerini, `sitemap.xml` ve `robots.txt` dosyalarını günceller. Adres değişirse komutu yeniden çalıştırabilirsin. Ardından HTML dosyalarını, `stratejiler/` ve `assets/` klasörlerini, robots ve sitemap dosyalarını statik sunucuya yükle.

## Bültene ve siteye içerik ekleme

### İlk kurulum

1. Buttondown'da Moda Gir için bir bülten hesabı oluştur. Herkese açık bülten adresindeki kullanıcı adını kopyala.
2. `assets/js/bulten.js` dosyasını aç. `buttondownUsername` alanındaki boş tırnakların içine kullanıcı adını yaz ve dosyayı kaydet. Yerel sayfayı yenilediğinde form açılır. Yayındaki form için yeni bir yayın paketi oluştur. Bu alana API anahtarı veya parola girme.
3. Yayındaki siteden kendi e-posta adresinle formu dene. Abonelik onayının geldiğini ve adresin Buttondown panelinde göründüğünü kontrol et.

### Her haftanın sayısı

- **E-postaya yazmak için** Buttondown panelinde **Emails → New** seç. Konuyu “Moda Gir · Haftanın kişisi — [ad]” biçiminde yaz. Gövdede kişiyi bir cümleyle tanıt, yöntemini ve bu hafta denenebilecek bir adımı yaz. Sonuna “Yöntemi oku” bağlantısını ekle. Bağlantı, yayındaki sayfanın tam HTTPS adresi olmalı. Önce **Preview** üzerinden kendine test gönder, ardından göndereceğin günü ve saati seç.
- **Aynı sayıyı sitede göstermek için** `assets/js/bulten.js` içindeki `label`, `person`, `message` ve `link` alanlarını düzenle. Kendi içeriğini eklediğinde `label` değerini “Haftanın kişisi” olarak değiştirebilirsin. Bu kart yerel önizlemede görünür. Yayın paketi abonelik ayarını içerir, örnek sayı kartını içermez. Kartı düzenlemek e-posta göndermez.
- **Yeni bir strateji yazısı için** `stratejiler/` içindeki bir yazıyı örnek al. Başlığı, kısa açıklamayı, Keşfet / Anla / Kendine Uyarla / Dene bölümlerini ve kaynakları değiştir. Yeni sayfanın kartını `stratejiler.html` dosyasına, sayfasını da `yayin-seo.mjs` listesindeki stratejilere ekle. İhtiyaca göre aramada bulunması için kartın `data-intents` alanına “zamanımı planlamak” gibi virgülle ayrılan ifadeler ekleyebilirsin.

[Buttondown abonelik formu](https://docs.buttondown.com/building-your-subscriber-base) · [Bülten yazma, test ve planlama](https://docs.buttondown.com/sending-emails)


Yayın öncesinde üç örnek stratejiyi ve onlara bağlanan örnek kartları kendi içeriklerinle değiştir. Keşfet ekranındaki hazır arama önerilerini de yeni içeriklere göre güncelle.


## Strateji metni hazırlama

Metnini bir belgeye yazabilir veya doğrudan sohbette paylaşabilirsin. Çalıştığın biçim aşağıdaki kadar basit olabilir.

- **Başlık**
- **Kategori**
- **Kısa özet** (kartta görünecek bir veya iki cümle)
- **Keşfet** (yöntemin fikri ve varsa kaynak kişi)
- **Anla** (hangi soruna nasıl yardımcı oluyor?)
- **Kendine uyarla** (okuyucu kendi koşullarına göre neyi değiştirebilir?)
- **Dene** (bugün atılabilecek somut bir adım)
- **Kaynak** (kitap, makale veya bağlantı)

Yerel yönetim ekranında metnini ilgili alanlara yapıştırabilirsin. Yayın paketi, strateji detay sayfasını ve kütüphane kartını oluşturur.

## Yayın öncesi

1. İlk özgün stratejileri hazırla. Yayın paketinde kütüphane kartlarını, kişi atıflarını ve görselleri son kez gözden geçir.
2. Alan adı ve statik barındırma seçildikten sonra, canlı adresi girerek yayın paketini yeniden üret. Üretim adresinde sayfaları, yönlendirmeleri, mobil görünümü, paylaşım önizlemesini ve İngilizce önizleme bağlantısını kontrol et.
3. Yazdırma önizlemesinde çalışma kartının A4’e sığdığını doğrula. Takvim dosyasını bir takvim uygulamasına aktararak saatini ve süresini doğrula.
4. Bültenin abonelik durumu yayınla birlikte değişmek zorunda değil. Hesap bağlandığında abonelik onayı, test gönderimi ve çıkış bağlantısını dene.

5. Umami için canlı yayın adresi ve Umami site kimliği belli olduğunda ziyaretçi ölçümünü bağla. Yerel yönetim ekranı yayın paketinde yer almadığı için ölçüme dahil edilmez.
