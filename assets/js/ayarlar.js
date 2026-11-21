// Moda Gir web sitesi ayarları. Değiştirip `npm run build` ve `npm run deploy` çalıştır.
// Boş bırakılan adresler güvenli bir yedekle çalışır (aşağıdaki açıklamalara bak).
window.MODA_GIR_AYARLAR = {
  // Bülten aboneliği: Google Apps Script (Google E-Tablolar'a kayıt). Abonelik sayfadan ayrılmadan
  // { email, source } JSON'u olarak gönderilir. Boşsa istek e-posta uygulamasında hazır açılır.
  NEWSLETTER_FORM_URL: "https://script.google.com/macros/s/AKfycbzwCLit8BtAgXM4fPh2DdbN7yaVuxswba1ThZE2FSmhWXPyQPJh5tmFXRv2qWPNof2Y3Q/exec",

  // İletişim formu: JSON kabul eden bir form servisi (ör. https://formspree.io/f/xxxx).
  // Boşsa mesaj e-posta uygulamasında hazır olarak açılır. Doldurursan gizlilik metnini de güncelle.
  CONTACT_FORM_URL: "",

  CONTACT_EMAIL: "iletisim@modagir.app",

  // Resmî hesaplar (https://…). Boş bırakılan bağlantı sayfada gösterilmez.
  INSTAGRAM_URL: "https://www.instagram.com/modagir0/",
  YOUTUBE_URL: "https://www.youtube.com/@modagir0",
  TIKTOK_URL: "https://www.tiktok.com/@ayvarseng",

  // Umami Analytics (çerezsiz, anonim ziyaret istatistiği). Ziyaretçi alttaki çerez bildiriminde
  // "Kabul Et" demeden script yüklenmez ve hiçbir istek gönderilmez. Site kimliği boşsa hiç yüklenmez.
  umamiWebsiteId: "b8a89073-a61d-47d1-8131-1342042ed238",
  umamiScriptUrl: "https://cloud.umami.is/script.js",
};
