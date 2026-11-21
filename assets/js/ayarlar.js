// Moda Gir web sitesi ayarları. Değiştirip `npm run build` ve `npm run deploy` çalıştır.
// Boş bırakılan adresler güvenli bir yedekle çalışır (aşağıdaki açıklamalara bak).
window.MODA_GIR_AYARLAR = {
  // Bülten aboneliği: formun POST edileceği adres (ör. Buttondown embed-subscribe ya da Formspree).
  // Boşsa abonelik isteği e-posta uygulamasında hazır olarak açılır (CONTACT_EMAIL adresine).
  NEWSLETTER_FORM_URL: "",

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
