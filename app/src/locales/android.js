// Wording for Android phones only, laid over the locale of the language (i18n.js): the same English keys as in
// the code, where the iPhone text talks about iOS, the App Store, Shortcuts or Control Center; and the texts of
// screens only Android has (Do Not Disturb permission, home screen widget). Turkish and English: the Android app
// has no Spanish yet (LANGS in i18n.js).
const TR = {
  // ---------------------------------------------------------------- iPhone wording → Android wording
  "We don't technically lock other apps. Instead, Do Not Disturb, physical distance and an iOS Shortcut help you get your phone off the desk entirely.": "Diğer uygulamaları teknik olarak kilitlemeyiz; Rahatsız Etme modu ve fiziksel uzaklaştırmayla telefonu masadan tamamen ayırmayı hedefleriz.",
  "To get new strategies and stories without waiting for an App Store update, the app occasionally downloads content files from modagir.app. These requests carry no account, identity or notes from your device; as with any web request, the site's hosting provider (Google Firebase Hosting) keeps the IP address and request time in short-lived server logs.": "Uygulama, yeni strateji ve içerikleri Google Play güncellemesi beklemeden alabilmek için zaman zaman modagir.app adresinden içerik dosyaları indirir. Bu isteklerle hesap, kimlik ya da cihazındaki notlar gönderilmez; sitenin barındırma sağlayıcısı (Google Firebase Hosting), her web isteğinde olduğu gibi IP adresini ve istek zamanını kısa süreli sunucu kayıtlarında tutar.",
  "This policy covers the iOS app, which uses no analytics or tracking tools. On the modagir.app website, anonymous, cookie-free visit statistics are collected with Umami Analytics only if you tap “Accept” on the cookie notice. Details and the KVKK (Turkish data protection) notice: modagir.app/en/privacy": "Bu politika Android uygulaması içindir; uygulamada hiçbir analiz ya da izleme aracı kullanılmaz. modagir.app web sitesinde ise yalnızca çerez bildiriminde “Kabul Et” dersen Umami Analytics ile anonim, çerezsiz ziyaret istatistiği tutulur. Ayrıntılar ve KVKK aydınlatma metni: modagir.app/gizlilik",
  "These notifications are off by default. If you turn them on, a random notification token created for your device and your chosen language are shared with Google Firebase Cloud Messaging and Apple so the notification can be delivered. Your name, email, notes and focus history are never sent, and the token isn't used for ads or tracking. Turning them all off deletes the token.": "Bu bildirimler kapalı gelir. Açarsan, cihazın için üretilen rastgele bir bildirim anahtarı ve seçtiğin dil, bildirimi iletebilmek için Google Firebase Cloud Messaging ile paylaşılır. Adın, e-postan, notların ya da odak geçmişin gönderilmez; anahtar reklam ya da izleme için kullanılmaz. Hepsini kapattığında anahtar silinir.",
  "Notification permission is used only to let you know when a focus session ends and, if you turn it on, to show your daily focus reminder at the time you choose, the Sunday evening notice of your week or notifications about new strategies and magazine issues; reminders are scheduled on your device, not sent from a server. Adding to your calendar opens your device's own calendar screen or a calendar file; Taped In never reads your calendar.": "Bildirim izni yalnızca odak oturumunun bittiğini haber vermek ve açarsan seçtiğin saatte günlük odak hatırlatıcısını, pazar akşamı haftanın bildirimini ya da yeni strateji ve dergi sayısı bildirimlerini göstermek için kullanılır; hatırlatıcılar sunucudan değil, cihazında kurulur. Rahatsız Etme izni verirsen yalnızca odak oturumunda açıp bitince kapatmak için, alarm izni verirsen yalnızca oturumun tam zamanında bittiğini haber vermek için kullanılır. Takvime ekleme, cihazının kendi takvim ekranını açar; Moda Gir takvimini okumaz.",
  "Notifications are off. You can turn them on in Settings › Taped In › Notifications.": "Bildirim izni kapalı. Ayarlar › Uygulamalar › Moda Gir › Bildirimler'den açabilirsin.",
  "Reminders work in the Taped In iPhone app.": "Hatırlatıcı Moda Gir uygulamasında çalışır.",
  "Reminder & Shortcuts": "Hatırlatıcı & Widget",
  "Saved to your iPhone Calendar; you'll be reminded 10 min before.": "Takvimin açıldı, etkinlik dolduruldu. Eklemek için orada Kaydet'e dokun.",
  "{title} blocked": "{title} hazır",
  // ---------------------------------------------------------------- Do Not Disturb (silence.js, views/silence-setup.js)
  "Turn on Do Not Disturb automatically: allow it ›": "Rahatsız Etme kendiliğinden açılsın: izin ver ›",
  "To turn it on in one tap, allow Taped In to control Do Not Disturb once.": "Tek dokunuşla açmak için Moda Gir'e bir kez Rahatsız Etme izni ver.",
  "Allow →": "İzin ver →",
  "It was already on; we leave it as it is.": "Zaten açıktı; olduğu gibi bırakıyoruz.",
  "1. Do Not Disturb during a session": "1. Oturum boyunca Rahatsız Etme",
  "Allow it once: Do Not Disturb turns on when a focus session starts and off again when it ends. Alarms and the people you marked as priority still get through.": "Bir kez izin ver: odak oturumu başlayınca Rahatsız Etme açılır, bitince kapanır. Alarmlar ve öncelikli yaptığın kişiler yine ulaşır.",
  "✓ Allowed · it turns on with every session.": "✓ İzin verildi · her oturumda kendiliğinden açılır.",
  "Not allowed yet.": "Henüz izin verilmedi.",
  "On the screen that opens, find Taped In and turn the switch on, then come back.": "Açılan ekranda Moda Gir'i bulup düğmesini aç, sonra geri dön.",
  "Allow Do Not Disturb": "Rahatsız Etme İzni Ver",
  "Change the permission": "İzni değiştir",
  "2. End on the minute": "2. Tam zamanında bitsin",
  "To save battery, Android may end a session in the background a few minutes late: the notification arrives late and Do Not Disturb stays on a little longer. Allow alarms and both happen on the minute.": "Android, pil için arka plandaki oturumu birkaç dakika geç bitirebilir: bildirim geç gelir, Rahatsız Etme biraz daha açık kalır. Alarmlara izin verirsen ikisi de tam zamanında olur.",
  "✓ Allowed · your session ends on the minute.": "✓ İzin verildi · oturum tam zamanında biter.",
  "To end on the minute: allow alarms ›": "Tam zamanında bitsin: alarm izni ver ›",
  "Allow Alarms": "Alarmlara İzin Ver",
  "Couldn't open the settings. Look for “Do Not Disturb access” in your phone's settings.": "Ayarlar açılamadı. Telefonunun ayarlarında “Rahatsız Etme erişimi” diye ara.",
  "Daily reminder and home screen widget ›": "Günlük hatırlatıcı ve ana ekran widget'ı ›",
  // ---------------------------------------------------------------- home screen widget (views/reminders.js)
  "Start from the Home Screen": "Ana Ekrandan Başlat",
  "Start without hunting for the app: one tap on the widget and the clock is running. “Random Focus” opens a different strategy each time.": "Uygulamayı aramadan başla: widget'a tek dokunuş, saat işlemeye başlar. “Rastgele Odak” her seferinde başka bir strateji açar.",
  "Add the Widget": "Widget'ı Ekle",
  "✓ The widget is on your home screen.": "✓ Widget ana ekranında.",
  "Press and hold an empty spot on your home screen, tap Widgets and choose Taped In.": "Ana ekranında boş bir yere basılı tut, Widget'lar'a dokun ve Moda Gir'i seç.",
  // ---------------------------------------------------------------- notification channels (device.js, news.js)
  "End of a focus session": "Odak oturumu bitti",
  "Reminders (channel)": "Hatırlatıcılar",
  "New strategies and issues": "Yeni strateji ve sayılar",
};

const EN = {
  "We don't technically lock other apps. Instead, Do Not Disturb, physical distance and an iOS Shortcut help you get your phone off the desk entirely.": "We don't technically lock other apps. Instead, Do Not Disturb and physical distance help you get your phone off the desk entirely.",
  "To get new strategies and stories without waiting for an App Store update, the app occasionally downloads content files from modagir.app. These requests carry no account, identity or notes from your device; as with any web request, the site's hosting provider (Google Firebase Hosting) keeps the IP address and request time in short-lived server logs.": "To get new strategies and stories without waiting for a Google Play update, the app occasionally downloads content files from modagir.app. These requests carry no account, identity or notes from your device; as with any web request, the site's hosting provider (Google Firebase Hosting) keeps the IP address and request time in short-lived server logs.",
  "This policy covers the iOS app, which uses no analytics or tracking tools. On the modagir.app website, anonymous, cookie-free visit statistics are collected with Umami Analytics only if you tap “Accept” on the cookie notice. Details and the KVKK (Turkish data protection) notice: modagir.app/en/privacy": "This policy covers the Android app, which uses no analytics or tracking tools. On the modagir.app website, anonymous, cookie-free visit statistics are collected with Umami Analytics only if you tap “Accept” on the cookie notice. Details and the KVKK (Turkish data protection) notice: modagir.app/en/privacy",
  "These notifications are off by default. If you turn them on, a random notification token created for your device and your chosen language are shared with Google Firebase Cloud Messaging and Apple so the notification can be delivered. Your name, email, notes and focus history are never sent, and the token isn't used for ads or tracking. Turning them all off deletes the token.": "These notifications are off by default. If you turn them on, a random notification token created for your device and your chosen language are shared with Google Firebase Cloud Messaging so the notification can be delivered. Your name, email, notes and focus history are never sent, and the token isn't used for ads or tracking. Turning them all off deletes the token.",
  "Notification permission is used only to let you know when a focus session ends and, if you turn it on, to show your daily focus reminder at the time you choose, the Sunday evening notice of your week or notifications about new strategies and magazine issues; reminders are scheduled on your device, not sent from a server. Adding to your calendar opens your device's own calendar screen or a calendar file; Taped In never reads your calendar.": "Notification permission is used only to let you know when a focus session ends and, if you turn it on, to show your daily focus reminder at the time you choose, the Sunday evening notice of your week or notifications about new strategies and magazine issues; reminders are scheduled on your device, not sent from a server. Do Not Disturb access, if you allow it, is used only to turn it on during a focus session and off when it ends; the alarm permission only to tell you on time that a session has ended. Adding to your calendar opens your device's own calendar screen; Taped In never reads your calendar.",
  "Notifications are off. You can turn them on in Settings › Taped In › Notifications.": "Notifications are off. You can turn them on in Settings › Apps › Taped In › Notifications.",
  "Reminders work in the Taped In iPhone app.": "Reminders work in the Taped In app.",
  "Reminder & Shortcuts": "Reminder & Widget",
  "Saved to your iPhone Calendar; you'll be reminded 10 min before.": "Your calendar is open with the event filled in. Tap Save there to add it.",
  "{title} blocked": "{title} ready",
  "Reminders (channel)": "Reminders",
};

export default { tr: TR, en: EN };
