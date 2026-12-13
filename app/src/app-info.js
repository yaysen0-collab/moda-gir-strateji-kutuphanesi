// One place for what the About screen, the feedback form and the privacy notes say.
import { version } from "../package.json";
import { BRAND, lang, t } from "./i18n.js";

export const APP_VERSION = version;
export const SUPPORT_EMAIL = "iletisim@modagir.app";

// Optional: a Formspree / webhook URL that accepts a JSON POST. Empty → the form hands the
// message to the mail app (mailto) and copies it to the clipboard. If you set this, update the
// privacy text below and the App Store privacy label (feedback then leaves the device directly).
export const FEEDBACK_ENDPOINT = "";

// Web (browser) build only: where the "Bu Stratejiyi Moda Gir Uygulamasında Dene" cards send people.
// APP_STORE_URL set → "App Store'da Aç" opens the store page (e.g. https://apps.apple.com/app/id…).
// Empty → APP_WAITLIST_URL (a waiting list / download page) is used with "Uygulamada Dene";
// both empty → a "notify me when it's out" e-mail to SUPPORT_EMAIL. The native app never shows these.
export const APP_STORE_URL = "https://apps.apple.com/app/id6837970093";
export const APP_WAITLIST_URL = "";

// Web'deki tam metinler (App Store Connect'teki gizlilik politikası URL'si de bu adres).
// English: the site's /en pages (en/privacy.html, en/terms.html). Spanish: es/privacidad.html; the terms are in English.
export const PRIVACY_URL = `https://modagir.app/${{ tr: "gizlilik", es: "es/privacidad" }[lang] ?? "en/privacy"}`;
export const TERMS_URL = lang === "tr" ? "https://modagir.app/kullanim-kosullari" : "https://modagir.app/en/terms";

export const TAGLINE = t("Odaklanma & Başlama İstasyonu");

// First-launch card (views/station.js): how Moda Gir differs from a timer, and why it doesn't
// lock other apps. The website's "Nasıl çalışır?" says the same (web_sablon.py, web-icerik-aktar.py).
export const WELCOME_COMPARE = [
  { name: t("Sıradan sayaçlar (Pomodoro / Forest)"), text: t("Zaten masaya oturmuşken süre tutar; başlamakta zorlanıyorsan işe yaramaz.") },
  { name: BRAND, us: true, text: t("Çalışırken açık duran bir kronometre değil: masaya oturamadığın o ilk 30 saniyelik direnci kıran, tek tuşla Rahatsız Etme'yi açan ve 27+ bilimsel stratejiyle sana özel başlama ritüeli kuran bir odak istasyonu.") },
];
export const WELCOME_NO_LOCK =
  t("Diğer uygulamaları teknik olarak kilitlemeyiz; Rahatsız Etme modu, fiziksel uzaklaştırma ve iOS Kestirme kilidiyle telefonu masadan tamamen ayırmayı hedefleriz.");

// Short form, shown on the home screen footer.
export const PRIVACY_SHORT =
  t("Moda Gir hesap veya giriş gerektirmez. Çalışma kartlarına yazdığınız tüm notlar, odak geçmişiniz ve tercihleriniz yalnızca kendi cihazınızda saklanır; hiçbir sunucuya gönderilmez ve üçüncü taraflarla paylaşılmaz.");

// Full policy, shown on the About screen (and mirrored in public/gizlilik.html for the store URL).
export const PRIVACY_POLICY = [
  [t("Özet"), t("Moda Gir hesap, giriş veya kayıt istemez. Reklam göstermez, analiz ya da izleme (tracking) aracı kullanmaz. Cihazından çıkan tek bilgi, yeni strateji bildirimlerini açarsan kullanılan ve kimliğini içermeyen bildirim anahtarıdır.")],
  [t("Cihazında kalanlar"), t("Çalışma kartı notların, odak oturumu geçmişin ve tercihlerin (ör. ses, Rahatsız Etme ayarı) yalnızca bu cihazda saklanır: uygulamada cihazın uygulama depolamasında, tarayıcıda localStorage içinde. Bu veriler hiçbir sunucuya gönderilmez ve üçüncü taraflarla paylaşılmaz. Uygulamayı silmek ya da tarayıcı verilerini temizlemek hepsini kalıcı olarak siler.")],
  [t("İzinler"), t("Bildirim izni yalnızca odak oturumu bittiğinde haber vermek ve (açarsan) seçtiğin saatte günlük odak hatırlatıcısını ya da yeni strateji bildirimlerini göstermek için kullanılır; hatırlatıcı cihazında planlanır, hiçbir sunucudan gönderilmez. Takvime ekleme, cihazının kendi takvim ekranını ya da bir takvim dosyasını açar; Moda Gir takvimini okumaz.")],
  [t("Yeni strateji bildirimleri"), t("Bu bildirimler kapalı gelir. Açarsan, cihazın için üretilen rastgele bir bildirim anahtarı ve seçtiğin dil, bildirimi iletebilmek için Google Firebase Cloud Messaging ve Apple ile paylaşılır. Adın, e-postan, notların ya da odak geçmişin gönderilmez; anahtar reklam ya da izleme için kullanılmaz. Kapattığında anahtar silinir.")],
  [t("İçerik güncellemeleri"), t("Uygulama, yeni strateji ve içerikleri App Store güncellemesi beklemeden alabilmek için zaman zaman modagir.app adresinden içerik dosyaları indirir. Bu isteklerle hesap, kimlik ya da cihazındaki notlar gönderilmez; sitenin barındırma sağlayıcısı (Google Firebase Hosting), her web isteğinde olduğu gibi IP adresini ve istek zamanını kısa süreli sunucu kayıtlarında tutar.")],
  [t("Geri bildirim"), t("Geri bildirim formunu gönderdiğinde mesajın e-posta uygulamanda hazır olarak açılır; yalnızca sen Gönder'e dokunursan, yazdığın mesaj (ve istersen e-posta adresin) bize ulaşır. Bu e-postaları yalnızca yanıt vermek ve uygulamayı geliştirmek için kullanırız.")],
  [t("Çocuklar"), t("Moda Gir çocuklara yönelik değildir ve kimseden bilerek kişisel veri toplamaz.")],
  [t("Web sitesi ve çerez tercihleri"), t("Bu politika iOS uygulaması içindir; uygulamada hiçbir analiz ya da izleme aracı kullanılmaz. modagir.app web sitesinde ise yalnızca çerez bildiriminde “Kabul Et” dersen Umami Analytics ile anonim, çerezsiz ziyaret istatistiği tutulur. Ayrıntılar ve KVKK aydınlatma metni: modagir.app/gizlilik")],
  [t("İletişim"), t("Veri sorumlusu: Moda Gir, Adapazarı / Sakarya. Sorular ve silme talepleri için: {email}", { email: SUPPORT_EMAIL })],
];
