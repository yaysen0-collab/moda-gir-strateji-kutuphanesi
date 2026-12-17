// English UI text. Keys are the Turkish source strings used with t() (see i18n.js); values are
// plain text with the same {placeholders}, or a function of them where English needs a plural.
// Strategy and article texts are in content/en/*.json. Brand: the English app is "Taped In"
// (shortcut "Taped In Focus"; see BRAND in i18n.js); the tagline carries "Get in the mode". iOS names follow Apple's English UI (Do Not Disturb, Focus,
// Control Center, Shortcuts). Keep button and pill text short: it must fit a 320 pt wide screen.

const plural = (n, one, many) => (Number(n) === 1 ? one : many);

export default {
  // ---------------------------------------------------------------- brand, welcome, privacy (app-info.js)
  "Odaklanma & Başlama İstasyonu": "Get in the mode · Focus station",  "Sıradan sayaçlar (Pomodoro / Forest)": "Ordinary timers (Pomodoro / Forest)",  "Zaten masaya oturmuşken süre tutar; başlamakta zorlanıyorsan işe yaramaz.":    "They keep time once you're already at your desk. If getting started is the hard part, they don't help.",
  "Çalışırken açık duran bir kronometre değil: masaya oturamadığın o ilk 30 saniyelik direnci kıran, tek tuşla Rahatsız Etme'yi açan ve 27+ bilimsel stratejiyle sana özel başlama ritüeli kuran bir odak istasyonu.":    "Not a stopwatch running in the background: a focus station that breaks the first 30 seconds of resistance before you sit down, turns on Do Not Disturb in one tap and builds your own starting ritual from 27+ science-backed strategies.",
  "Diğer uygulamaları teknik olarak kilitlemeyiz; Rahatsız Etme modu, fiziksel uzaklaştırma ve iOS Kestirme kilidiyle telefonu masadan tamamen ayırmayı hedefleriz.":    "We don't technically lock other apps. Instead, Do Not Disturb, physical distance and an iOS Shortcut help you get your phone off the desk entirely.",
  "Moda Gir hesap veya giriş gerektirmez. Çalışma kartlarına yazdığınız tüm notlar, odak geçmişiniz ve tercihleriniz yalnızca kendi cihazınızda saklanır; hiçbir sunucuya gönderilmez ve üçüncü taraflarla paylaşılmaz.":    "Taped In needs no account or sign-in. Every note you write on your cards, your focus history and your preferences stay on your own device; nothing is sent to a server or shared with third parties.",
  "Özet": "Summary",  "Moda Gir hesap, giriş veya kayıt istemez. Reklam göstermez, analiz ya da izleme (tracking) aracı kullanmaz. Cihazından çıkan tek bilgi, yeni strateji bildirimlerini açarsan kullanılan ve kimliğini içermeyen bildirim anahtarıdır.": "Taped In asks for no account, login or sign-up. It shows no ads and uses no analytics or tracking tools. The only information that leaves your device is the notification token used if you turn on new strategy notifications; it doesn't identify you.",
  "Cihazında kalanlar": "What stays on your device",  "Çalışma kartı notların, odak oturumu geçmişin ve tercihlerin (ör. ses, Rahatsız Etme ayarı) yalnızca bu cihazda saklanır: uygulamada cihazın uygulama depolamasında, tarayıcıda localStorage içinde. Bu veriler hiçbir sunucuya gönderilmez ve üçüncü taraflarla paylaşılmaz. Uygulamayı silmek ya da tarayıcı verilerini temizlemek hepsini kalıcı olarak siler.":    "Your card notes, focus session history and preferences (e.g. sound, Do Not Disturb setting) are stored only on this device: in the app's storage on your phone, or in localStorage in a browser. This data is never sent to a server or shared with third parties. Deleting the app or clearing your browser data erases it permanently.",
  "İzinler": "Permissions",  "Bildirim izni yalnızca odak oturumu bittiğinde haber vermek ve (açarsan) seçtiğin saatte günlük odak hatırlatıcısını ya da yeni strateji bildirimlerini göstermek için kullanılır; hatırlatıcı cihazında planlanır, hiçbir sunucudan gönderilmez. Takvime ekleme, cihazının kendi takvim ekranını ya da bir takvim dosyasını açar; Moda Gir takvimini okumaz.":    "Notification permission is used only to let you know when a focus session ends and, if you turn it on, to show your daily focus reminder at the time you choose or new strategy notifications; the reminder is scheduled on your device, not sent from a server. Adding to your calendar opens your device's own calendar screen or a calendar file; Taped In never reads your calendar.",
  "İçerik güncellemeleri": "Content updates",
  "Uygulama, yeni strateji ve içerikleri App Store güncellemesi beklemeden alabilmek için zaman zaman modagir.app adresinden içerik dosyaları indirir. Bu isteklerle hesap, kimlik ya da cihazındaki notlar gönderilmez; sitenin barındırma sağlayıcısı (Google Firebase Hosting), her web isteğinde olduğu gibi IP adresini ve istek zamanını kısa süreli sunucu kayıtlarında tutar.":
    "To get new strategies and stories without waiting for an App Store update, the app occasionally downloads content files from modagir.app. These requests carry no account, identity or notes from your device; as with any web request, the site's hosting provider (Google Firebase Hosting) keeps the IP address and request time in short-lived server logs.",
  "Geri bildirim": "Feedback",  "Geri bildirim formunu gönderdiğinde mesajın e-posta uygulamanda hazır olarak açılır; yalnızca sen Gönder'e dokunursan, yazdığın mesaj (ve istersen e-posta adresin) bize ulaşır. Bu e-postaları yalnızca yanıt vermek ve uygulamayı geliştirmek için kullanırız.":    "When you send the feedback form, your message opens ready to go in your mail app; it only reaches us (with your email address, if you choose) when you tap Send. We use these emails only to reply and to improve the app.",
  "Çocuklar": "Children",  "Moda Gir çocuklara yönelik değildir ve kimseden bilerek kişisel veri toplamaz.":    "Taped In is not directed at children and does not knowingly collect personal data from anyone.",
  "Web sitesi ve çerez tercihleri": "Website and cookie preferences",  "Bu politika iOS uygulaması içindir; uygulamada hiçbir analiz ya da izleme aracı kullanılmaz. modagir.app web sitesinde ise yalnızca çerez bildiriminde “Kabul Et” dersen Umami Analytics ile anonim, çerezsiz ziyaret istatistiği tutulur. Ayrıntılar ve KVKK aydınlatma metni: modagir.app/gizlilik":    "This policy covers the iOS app, which uses no analytics or tracking tools. On the modagir.app website, anonymous, cookie-free visit statistics are collected with Umami Analytics only if you tap “Accept” on the cookie notice. Details and the KVKK (Turkish data protection) notice: modagir.app/en/privacy",
  "İletişim": "Contact",  "Veri sorumlusu: Moda Gir, Adapazarı / Sakarya. Sorular ve silme talepleri için: {email}":    "Data controller: Taped In (Moda Gir), Adapazarı / Sakarya, Türkiye. For questions and deletion requests: {email}",

  // ---------------------------------------------------------------- tabs, steps, categories (main.js, content.js)
  "Ana Sayfa": "Home",  "Stratejiler": "Strategies",  "Özgün İçerikler": "Originals",  "Ana sekmeler": "Main tabs",  "Keşfet": "Discover",  "Anla": "Understand",  "Kendine Uyarla": "Adapt",  "Uyarla": "Adapt",  "Dene": "Try",  "Odaklanma": "Focus",  "Karar Verme": "Decision-Making",  "Öğrenme": "Learning",  "Zaman Yönetimi": "Time Management",  "Disiplin": "Discipline",  "Yaratıcılık": "Creativity",  "Araştırmayı İncele ↗": "View the Research ↗",  "Kaynağı İncele ↗": "View the Source ↗",
  // ---------------------------------------------------------------- cards (cards.js)
  "Denendi": "Tried",  "4 adımdan {n}. adımda": "Step {n} of 4",  "{n} dk odak": "{n} min focus",  "{n} dk okuma": "{n} min read",
  // ---------------------------------------------------------------- cassette, notifications, calendar
  "Kaset çalar": "Tape deck",  "Kaset sona erdi": "Tape finished",  "{n} dakikalık kaset bitti. Eşiği geçtin.": "Your {n}-minute tape is done. You crossed the threshold.",  "Moda Gir · Günlük odak": "Taped In · Daily focus",  "Bugünün stratejisi hazır. Dokun, doğrudan Dene adımı açılsın; ilk 30 saniyeyi birlikte geçelim.":    "Today's strategy is ready. Tap to jump straight to the Try step, and let's get through the first 30 seconds together.",
  "Takvime ekle": "Add to calendar",
  // ---------------------------------------------------------------- Do Not Disturb, close
  "Kapat": "Close",  "Rahatsız Etme'yi aç": "Turn on Do Not Disturb",  
  // ---------------------------------------------------------------- Tape Lock Mode, away card, focal point
  "Kaset Kilit Modu": "Tape Lock Mode",
  "Kilidi açmak için basılı tut": "Press and hold to unlock",  "Kaset Kilit Modu'na geç ›": "Switch to Tape Lock Mode ›",  "Odak noktası. Yalnızca ortadaki noktaya bak.": "Focal point. Look only at the point in the middle.",  "Odak noktasından çık": "Exit the focal point",
  // ---------------------------------------------------------------- movement tape (move.js, views/move.js)
  "{n} sn": "{n} sec",  "{n} dk": "{n} min",  "tam ekran kaset": "full-screen tape",  "{n} saniyelik hareket kaseti": "{n}-second movement tape",  "{n} dakikalık hareket kaseti": "{n}-minute movement tape",  "Figürle aynı sakin tempoda çömel ve kalk. Nefesini tutma; sadece ritme eşlik et.":    "Squat down and stand up at the figure's calm pace. Don't hold your breath; just move with the rhythm.",
  "Kaset duraklatıldı. Hazır olduğunda devam et.": "Tape paused. Continue when you're ready.",  "Kanın hızlandı, zihnin uyandı. Şimdi masana dön ve tek bir işe başla.":    "Your blood is pumping and your mind is awake. Now head back to your desk and start one task.",
  "Kasedi çıkar ve stratejiye dön": "Eject the tape and return to the strategy",  "Hareket kasetinin kalan süresi": "Time left on the movement tape",
  // ---------------------------------------------------------------- Do Not Disturb shortcut (silence.js)
  "Moda Gir Odak": "Taped In Focus",
  // ---------------------------------------------------------------- common navigation
  "Stratejiye dön": "Back to Strategy",
  "Geri": "Back",
  "Sadece ilk 30 saniyeyi aşman yeterli.": "You only need to get past the first 30 seconds.",
  "Şu an çıkmak gerçekten gerekli mi, yoksa sadece erteleme refleksi mi?": "Do you really need to leave right now, or is it just the urge to put things off?",
  "Odakta Kal": "Stay Focused",
  "Evet, kilidi aç": "Yes, unlock",
  "Öne çıkan": "Featured",

  "Görünüm": "View",
  "Liste görünümü": "List view",
  "Izgara görünümü": "Grid view",
  "Yakında": "Coming soon",
  "Bugün hangi moda giriyorsun?": "Which mode are you in today?",
  "İyi geceler": "Good night",
  "Günaydın": "Good morning",
  "İyi günler": "Good afternoon",
  "İyi akşamlar": "Good evening",
  "Geri: {label}": "Back: {label}",
  "Hakkında": "About",  "Ana sayfaya dön": "Back to Home",  "Ana sayfa": "Home",  "İçeriğe dön": "Back to Story",  "Kütüphaneye dön": "Back to Library",  "Hakkında & Destek": "About & Support",  "Geri Bildirim & İstek Gönder": "Send Feedback & Requests",
  // ---------------------------------------------------------------- About (views/about.js)
  "Hata bildir, strateji öner ya da görüşünü yaz.": "Report a bug, suggest a strategy or share your thoughts.",  "Destek & İletişim": "Support & Contact",  "Bir sorunla mı karşılaştın ya da merak ettiğin bir şey mi var? Yaz, en kısa sürede dönelim.":    "Ran into a problem or curious about something? Write to us and we'll get back to you as soon as we can.",
  "[Moda Gir] Destek": "[Taped In] Support",  "Gizlilik Politikası": "Privacy Policy",  "Yasal metinler": "Legal",  "Gizlilik politikası, KVKK aydınlatma metni ve kullanım koşullarının güncel tam metinleri web sitemizde.":    "The full, current versions of our privacy policy, KVKK notice and terms of use are on our website.",
  "Gizlilik Politikası ve KVKK ↗": "Privacy Policy & KVKK ↗",  "Kullanım Koşulları ↗": "Terms of Use ↗",  "Sürüm {v}": "Version {v}",  "Dil": "Language",  "Uygulamanın dili. Değiştirince uygulama yeniden açılır; notların ve ilerlemen olduğu gibi kalır.":    "The app's language. Changing it restarts the app; your notes and progress stay as they are.",

  // ---------------------------------------------------------------- articles (views/article.js, views/articles.js)
  "{n} dk · Rahatsız Etme açılır": "{n} min · turns on Do Not Disturb",  "{n} dakikalık odak": "{n}-minute focus",  "Bu Ritüeli Moda Gir Uygulamasında Dene": "Try This Ritual in the Taped In App",  "Kaynak": "Source",  "Kaynağı aç ↗": "Open the Source ↗",  "Bu ritüeli Moda Gir iOS uygulamasında başlat": "Start this ritual in the Taped In iOS app",  "Dene —": "Try —",  "Odaklanmaya başla": "Start focusing",  "İlgili strateji · 4 adımda uygula": "Related strategy · put it to work in 4 steps",  "Süren bir odak oturumu var. Onu bitirip yenisini başlatmak ister misin?":    "A focus session is already running. End it and start a new one?",
  "Özgün içerikler": "Originals",  "Gerçek isimler,": "Real people,",  "gerçek hikâyeler.": "real stories.",  "Yakında burada ilk özgün içerik olacak.": "The first original story is coming here soon.",  "Tüm okumalar": "All reads",
  // ---------------------------------------------------------------- feedback (views/feedback.js)
  "Hata Bildir": "Report a Bug",  "Strateji / İçerik Öner": "Suggest a Strategy / Story",  "Görüş & Şikayet": "Thoughts & Complaints",  "Tür: {label}": "Type: {label}",  "Dönüş için e-posta: {email}": "Reply-to email: {email}",  "Dönüş için e-posta: (yazılmadı)": "Reply-to email: (not provided)",  "Cihaz: {device}": "Device: {device}",  "…(devamı panoda)": "…(the rest is on your clipboard)",  "Geri Bildirim": "Feedback",  "İlk kullanıcılarımızdan biri olarak söyleyeceğin her şey uygulamayı doğrudan şekillendirecek.":    "As one of our first users, everything you tell us shapes the app directly.",
  "Ne göndermek istiyorsun?": "What would you like to send?",  "Mesajın": "Your message",  "(zorunlu)": "(required)",  "Ne oldu, ne öneriyorsun ya da neyi değiştirmemizi istersin?": "What happened, what do you suggest, or what should we change?",  "E-posta": "Email",  "(isteğe bağlı · dönüş istersen)": "(optional · if you'd like a reply)",  "ornek@posta.com": "you@example.com",  "Gönder": "Send",  "Mesajın doğrudan bize iletilir.": "Your message comes straight to us.",  "Gönder'e dokunduğunda e-posta uygulaman mesajınla hazır açılır; mesajın ayrıca panoya kopyalanır. Adresimiz:":    "When you tap Send, your mail app opens with your message ready, and it's also copied to your clipboard. Our address:",
  "Teşekkürler!": "Thank you!",  "E-posta uygulamasını yeniden aç": "Reopen Mail App",  "Mesajı panoya kopyala": "Copy Message",  "Lütfen kısa da olsa bir mesaj yaz.": "Please write a message, even a short one.",  "E-posta adresi geçerli görünmüyor; boş da bırakabilirsin.": "That email address doesn't look right. You can also leave it blank.",  "Geri bildirimin alındı, teşekkürler!": "Feedback received, thank you!",  "Mesajın bize ulaştı. E-posta bıraktıysan en kısa sürede dönüş yapacağız.":    "Your message reached us. If you left an email, we'll get back to you soon.",
  "Teşekkürler, mesajın hazır!": "Thanks, your message is ready!",  "E-posta uygulaman mesajınla açıldı; göndermek için Gönder'e dokunman yeterli.":    "Your mail app opened with your message. Just tap Send.",
  "Mesajın panoya da kopyalandı; e-posta açılmadıysa {email} adresine yapıştırıp gönderebilirsin.":    "It's also on your clipboard; if your mail app didn't open, paste it into an email to {email}.",
  "E-posta açılmadıysa mesajını {email} adresine gönderebilirsin.": "If your mail app didn't open, you can send your message to {email}.",  "Panoya kopyalandı.": "Copied to clipboard.",  "Kopyalanamadı; metni elle seçip kopyalayabilirsin.": "Couldn't copy. You can select the text and copy it by hand.",
  // ---------------------------------------------------------------- focus session (views/focus.js)
  "Bir daha gösterme": "Don't show again",  "Odak'ı otomatik aç: kestirmeyi kur ›": "Turn on Focus automatically: set up the Shortcut ›",  "Kestirme çalışmadı · kontrol et ›": "Shortcut didn't run · check it ›",  "Telefonumu sessize aldım ✓": "I've silenced my phone ✓",  "Bildirimleri sessize al": "Silence notifications",  "Eşiği geçtin: masaya oturdun ve işe başladın.": "You crossed the threshold: you sat down and got started.",  "Masaya oturdun, bu da bir başlangıç. Bir dahaki sefere kaseti sonuna kadar dinle.":    "You sat down, and that's a start. Next time, let the tape play to the end.",
  "Oturumu arka planda sürdür ve geri dön": "Keep the session running and go back",  "{n} dakikalık kaset": "{n}-minute tape",  "Kasedi çıkar ve oturumu bitir": "Eject the tape and end the session",  "Kaset duraklatıldı": "Tape paused",  "Kaset çalıyor": "Tape playing",  "Kasetin kalan süresi": "Time left on the tape",  "Geçen süre": "Time passed",  "Bitirdim": "I'm done",
  "Kaset Kilit Modu: tam ekran odak kalkanı": "Tape Lock Mode: full-screen focus shield",  "Kilit": "Lock",  "Devam Et": "Resume",  "Başa sar": "Rewind",  "Durdur": "Stop",  "Çal": "Play",  "İleri sar": "Fast forward",  "Sol ses seviyesi": "Left volume",  "Sağ ses seviyesi": "Right volume",  "Sesi kapat": "Mute",  "Sesi aç": "Unmute",  "Duraklat": "Pause",  "Kasedi şimdi çıkarmak istiyor musun?": "Eject the tape now?",  "Kaset seni bekliyor": "Your tape is waiting",  "Zihnini bölen uygulamayı kapatıp kaldığın yerden devam et. Sayaç durmadı; telefonu bırakmak hâlâ en doğru hamle.":    "Close the app that pulled you away and pick up where you left off. The timer kept running; putting the phone down is still the best move.",
  "Kaldığım yerden devam et": "Pick Up Where I Left Off",
  // ---------------------------------------------------------------- not found
  "Bu sayfa bulunamadı.": "Page not found.",  "Aradığın sayfa kaldırılmış ya da adresi değişmiş olabilir.": "The page you're looking for may have been removed or moved.",
  // ---------------------------------------------------------------- reminders & shortcuts (views/reminders.js)
  "✓ Hatırlatıcı açık · her gün saat {time}": "✓ Reminder on · every day at {time}",  "Bildirim izni kapalı. Ayarlar › Moda Gir › Bildirimler'den açabilirsin.":    "Notifications are off. You can turn them on in Settings › Taped In › Notifications.",
  "Hatırlatıcı kurulamadı. Birazdan yeniden dene.": "Couldn't set the reminder. Try again in a moment.",  "Hatırlatıcı Moda Gir'in iPhone uygulamasında çalışır.": "Reminders work in the Taped In iPhone app.",  "Kapalı. Açınca seçtiğin saatte tek bir bildirim gelir.": "Off. Turn it on to get one notification at the time you choose.",  "Hatırlatıcı & Kestirmeler": "Reminder & Shortcuts",  "Başlamak için telefonu eline alman gerekmesin.": "Start without having to pick up your phone.",  "Günlük Odak Hatırlatıcısı": "Daily Focus Reminder",  "Her gün hatırlat": "Remind me every day",  "Saat": "Time",  "Kilit Ekranından / Siri ile Başlat": "Start from the Lock Screen / with Siri",  "Uygulamayı aramadan başla: tek dokunuş ya da tek cümle; telefon susar, günün stratejisi açılır.":    "Start without hunting for the app: one tap or one sentence, and your phone goes quiet as today's strategy opens.",
  "Bağlantıyı kopyala": "Copy Link",  "Her odak oturumunda Rahatsız Etme otomatik açılsın ›": "Turn on Do Not Disturb automatically every session ›",  "Kuruluyor…": "Setting up…",  "✓ {url} kopyalandı. Kestirmede “URL'yi Aç” eylemine yapıştır.": "✓ {url} copied. Paste it into the “Open URLs” action in your shortcut.",  "Kopyalanamadı. Elle yaz: {url}": "Couldn't copy. Type it in by hand: {url}",
  // ---------------------------------------------------------------- Do Not Disturb setup (views/silence-setup.js)
  "1. Tek dokunuşla Rahatsız Etme": "1. One-tap Do Not Disturb",  "iPhone, uygulamaların Odak modunu doğrudan açmasına izin vermiyor. Bunun yerine bir kez kuracağın kestirme, her oturumun başında Rahatsız Etme'yi oturum süresi kadar açar ve seni Moda Gir'e geri getirir.":    "iPhone doesn't let apps turn on a Focus directly. Instead, a shortcut you set up once turns on Do Not Disturb for the length of each session and brings you back to Taped In.",
  "Eylem adları iOS sürümüne göre biraz farklı olabilir. Kestirme girdisi, oturumun dakika cinsinden süresidir.":    "Action names may differ slightly between iOS versions. The shortcut input is the session length in minutes.",
  "Dene (1 dk)": "Try (1 min)",  "Kestirmeyi kurdum. Odak oturumu başlarken çalıştır.": "I've set up the shortcut. Run it when a focus session starts.",  "2. Odak açılınca oturumu başlat": "2. Start a session when a Focus turns on",  "Rahatsız Etme'yi ya da başka bir Odak'ı kendin açtığında, Moda Gir'e geldiğinde oturum hazır başlasın.":    "When you turn on Do Not Disturb or another Focus yourself, a session is ready to go when you open Taped In.",
  "Odak açıldıktan sonraki 15 dakika içinde Moda Gir'i açarsan oturum kendiliğinden başlar.":    "Open Taped In within 15 minutes of the Focus turning on and the session starts by itself.",
  "Kilit ekranından ya da “Hey Siri, Moda Gir” ile başlat ›": "Start from the Lock Screen or with “Hey Siri, Taped In” ›",  "Son Odak değişikliği: {date}": "Last Focus change: {date}",  "{n} dk oturum": "{n}-min session",  "otomatik başlatma kapalı": "auto-start off",  "Odak Filtresi henüz kullanılmadı.": "The Focus filter hasn't been used yet.",  "Odak Filtreleri iOS 16 ve sonrasında kullanılabilir.": "Focus filters are available on iOS 16 and later.",  "Rahatsız Etme'yi otomatik açma özelliği Moda Gir'in iPhone uygulamasında çalışır. Tarayıcıda oturum başlarken telefonundan elle açmanı hatırlatırız.":    "Turning on Do Not Disturb automatically works in the Taped In iPhone app. In a browser, we'll remind you to turn it on by hand when a session starts.",
  "Rahatsız Etme": "Do Not Disturb",  "Odaklanırken sessiz kal.": "Stay quiet while you focus.",  "Yükleniyor…": "Loading…",  "Kestirmeler uygulaması açılamadı.": "Couldn't open the Shortcuts app.",
  "Daha önce kurduğun “{name}” kestirmesi çalışmaya devam eder; yenisini kurman gerekmez.":
    "The “{name}” shortcut you already set up keeps working; you don't need a new one.",
  // ---------------------------------------------------------------- home (views/station.js)
  "Başarılı isimlerden alınan gerçek odaklanma hikâyeleri ve günlük hayat stratejileri.":    "Real focus stories from accomplished people, and strategies for everyday life.",
  "Bu bir kronometre değil; masaya oturamadığın, elinin sürekli telefona gittiği o ilk anı kırma istasyonu.":    "This isn't a stopwatch. It's a station for breaking that first moment when you can't sit down and your hand keeps reaching for your phone.",
  "Kafan mı dağınık? Sana uyan stratejiyi seç, 2 dakikada mantığını çöz ve tek tuşla bildirimleri susturup kasedi tak. Gerisini uygulamaya bırak.":    "Mind all over the place? Pick a strategy that fits, get the idea in 2 minutes, then silence notifications and insert the tape in one tap. Leave the rest to the app.",
  "Kur →": "Set up →",  "Rahatsız Etme Aktif · Kapat": "Do Not Disturb On · Turn Off",  "Moda Gir ile sıradan sayaçların farkı": "How Taped In differs from ordinary timers",  "Anladım, İstasyonu Aç": "Got It, Open the Station",  "Duraklatıldı": "Paused",  "Şerit dönüyor": "Tape rolling",  "Odak oturumu": "Focus session",  "Kaseti tak ya da çıkar: Moda Gir ambiyansı": "Insert or eject the tape: Taped In ambience",  "Kaseti çıkar": "Eject tape",  "Kaseti tak": "Insert tape",  "Bugün beni rastgele bir moda sok": "Put me in a random mode today",  "Şu an ne yapmak istiyorsun?": "What do you want to do right now?",  "Stratejileri keşfet": "Explore strategies",  "Adım adım uygulanabilir odaklanma teknikleri.": "Step-by-step focus techniques you can actually use.",  "{n} strateji": ({ n }) => `${n} ${plural(n, "strategy", "strategies")}`,  "{n} okuma": ({ n }) => `${n} ${plural(n, "read", "reads")}`,  "Kurucunun seçkisinden": "Founder's picks",  "Tümü": "All",  "Gizlilik ve Veri Güvenliği": "Privacy & Data Security",  "Gizlilik politikasının tamamı ›": "Full privacy policy ›",  "Destek": "Support",
  // ---------------------------------------------------------------- strategy list (views/strategies.js)
  "Adım adım uygulanabilir odaklanma teknikleri. Okuduktan sonra Dene ile tek dokunuşla başla.":    "Step-by-step focus techniques. Once you've read one, start it in a single tap with Try.",
  "Strateji ara": "Search strategies",  "Ne istiyorsun? Örn. odaklanmak": "What do you need? e.g. focus",  "Konuya göre süz": "Filter by topic",  "Rastgele strateji aç": "Open a random strategy",  "Bu aramayla eşleşen bir strateji yok.": "No strategies match this search.",
  // ---------------------------------------------------------------- strategy screen (views/strategy.js)
  "şimdi telefonunu görüş alanından çıkarıp masana dön.": "move your phone out of sight and get back to your desk.",  "Rahatsız Etme aktif": "Do Not Disturb on",  "3 saat sonra kendiliğinden kapanır.": "It turns itself off after 3 hours.",  "Tek dokunuşla açmak için bir kez “{name}” kestirmesini kur.": "To turn it on in one tap, set up the “{name}” shortcut once.",  "Şimdilik Denetim Merkezi'nden Rahatsız Etme'yi aç; sonra telefonunu bırak.":    "For now, turn on Do Not Disturb from Control Center, then put your phone down.",
  "Kestirme çalışmadı. Rahatsız Etme'yi Denetim Merkezi'nden aç; sonra telefonunu bırak.":    "The shortcut didn't run. Turn on Do Not Disturb from Control Center, then put your phone down.",
  "Kestirmeyi kontrol et →": "Check the shortcut →",  "Rahatsız Etme'yi telefonunun ayarlarından aç;": "Turn on Do Not Disturb in your phone's settings, then",  "Yağmur": "Rain",  "Yağmur sesini başlat": "Start rain sound",  "Yağmur sesini durdur": "Stop rain sound",  "Yağmur sesi seviyesi": "Rain volume",  "Ateş": "Fire",  "Ateş sesini başlat": "Start fire sound",  "Ateş sesini durdur": "Stop fire sound",  "Ateş sesi seviyesi": "Fire volume",  "Sözsüz yağmur · dış sesleri maskeler": "Wordless rain · masks outside noise",  "Şömine çıtırtısı · sinir sistemini yatıştırır": "Crackling fireplace · calms your nervous system",  "iPhone Takvim'ine kaydedildi; 10 dk önce hatırlatılır.": "Saved to your iPhone Calendar; you'll be reminded 10 min before.",  "Paylaşım menüsünden Takvim'i seç ve etkinliği ekle.": "Choose Calendar from the share sheet and add the event.",  "İnen takvim dosyasını aç; etkinlik takvimine eklenir.": "Open the downloaded calendar file to add the event to your calendar.",  "Hareket kasetini başlat": "Start the movement tape",  "Sayaç yok · telefonunu bırak": "No timer · put your phone down",  "Odak noktasını aç": "Open the focal point",  "Süre sınırı yok · internet gerekmez": "No time limit · works offline",  "Hatırlatıcı planla": "Schedule a reminder",  "Denendi ✓": "Tried ✓",  "Denedim": "I Tried It",  "Bugünkü adımını işaretle": "Mark today's step",  "Sayaç yok · tek dokunuş": "No timer · one tap",  "Odak sesi": "Focus sound",  "Ses": "Volume",  "Kaset Kilit Modu · tam ekran": "Tape Lock Mode · full screen",  "{n} dakikalık “{title}” etkinliği": "{n}-minute “{title}” event",  "Ne zaman?": "When?",  "Takvime Ekle": "Add to Calendar",  "Apple / Outlook (.ics) İndir": "Download for Apple / Outlook (.ics)",  "Google Takvim ↗": "Google Calendar ↗",  "Google Takvim'de Aç ↗": "Open in Google Calendar ↗",  "Kendine sor": "Ask yourself",  "Çalışma kartları": "Worksheet cards",  "Buraya not alabilir veya kendi defterine yazabilirsin...": "Jot a note here, or write it in your own notebook...",  "Kart seç": "Choose a card",  "Kart {n} / {total}": "Card {n} of {total}",  "Sola kaydır": "Swipe left",  "Temizle · yeni oturum": "Clear · new session",  "Kaynak kişi": "Featuring",  "✓ Denendi": "✓ Tried",  "Denedim olarak işaretle": "Mark as tried",  "Sıradaki strateji": "Next strategy",  "Örnek içerik": "Sample content",  "Bu stratejiyi Moda Gir iOS uygulamasında uygula": "Put this strategy to work in the Taped In iOS app",  "Rahatsız Etme açılıyor…": "Turning on Do Not Disturb…",  "Bu cihaz sesi oynatamıyor.": "This device can't play the sound.",  "Zihnini bölen uygulamayı kapatıp kaldığın yerden devam et.": "Close the app that pulled you away and pick up where you left off.",  "Kaldığın yerden devam et": "Pick Up Where You Left Off",  "{title} bloklandı": "{title} blocked",  "Takvime eklenmedi; etkinlik ekranını kapattın. İstediğin zaman yeniden dene.":    "Not added to your calendar; you closed the event screen. Try again whenever you like.",
  "Takvime eklenmedi. İstersen yeniden dene ya da Google Takvim'i kullan.":    "Not added to your calendar. Try again, or use Google Calendar.",

  // ---------------------------------------------------------------- Acil Durum (focus-shield.js, views/focus.js, views/station.js)
  "Acil Durum": "Emergency",
  "Hemen odaklan": "Focus now",
  "Acil odak": "Emergency focus",
  "Bitirmek için basılı tut": "Press and hold to finish",
  "Ekranı yan ya da dik çevir": "Turn the screen sideways or upright",
  "Bitiriyor musun?": "Finishing up?",
  "İşin bittiyse harika. Bitmediyse bu yalnızca erteleme refleksi olabilir.": "If you're done, great. If not, this may just be the urge to put it off.",
  "Evet, bitir": "Yes, finish",
  "boyunca odaktaydım.": "of pure focus.",
  "{time} odaklandın": "You focused for {time}",
  "Paylaş": "Share",
  "Paylaşım ekranı açılamadı. Yeniden dene.": "The share sheet didn't open. Try again.",
  "Beklemeden başladın. En zor kısmı buydu.": "You started without waiting. That was the hardest part.",
  "Rahatsız Etme'yi kapat": "Turn Off Do Not Disturb",

  // ---------------------------------------------------------------- web showcase (web-funnel.js)
  "Bu Stratejiyi Moda Gir Uygulamasında Dene": "Try This Strategy in the Taped In App",  "Tek dokunuşla Rahatsız Etme moduna geçmek, çalışma kartlarını kullanmak ve odak ritüelini başlatmak için iOS uygulamasını indir.":    "Download the iOS app to turn on Do Not Disturb in one tap, use the worksheet cards and start your focus ritual.",
  "App Store'da Aç": "Open in the App Store",  "iOS · ücretsiz indir": "iOS · free download",  "Uygulamada Dene": "Get the App",  "iOS uygulaması · indirme bağlantısı": "iOS app · download link",  "[Moda Gir] iOS uygulaması çıkınca haber ver": "[Taped In] Let me know when the iOS app is out",  "iOS uygulaması yakında · çıkınca haber al": "iOS app coming soon · get notified",  "Tek dokunuşla Rahatsız Etme": "One-tap Do Not Disturb",  "Çalışma kartları & notlar": "Worksheet cards & notes",  "Kasetli odak ritüeli": "Cassette focus ritual",  "Moda Gir iOS uygulamasında": "In the Taped In iOS app",  "Odak ritüeli iOS uygulamasında": "Focus ritual in the iOS app",  "Moda Gir uygulaması": "Taped In app",  "Bu bölüm Moda Gir uygulamasında": "This part lives in the Taped In app",  "Odak Ritüeli Moda Gir Uygulamasında": "The Focus Ritual Lives in the Taped In App",  "Stratejilere göz at": "Browse Strategies",

  // ---------------------------------------------------------------- rhythm exercise (views/beat.js)
  "1. Aşama · Düzenli Ritim": "Stage 1 · Steady Rhythm",
  "2. Aşama · Düzensiz Ritim — Sese Bağlı Kal": "Stage 2 · Irregular Rhythm — Stay with the Sound",
  "Kalan süre": "Time left",
  "Egzersizi kapat ve stratejiye dön": "Close the exercise and go back to the strategy",
  "Tahmin etme; ritim değişse bile sesi duyduğun an dokun.": "Don't guess; even when the rhythm changes, tap the moment you hear the sound.",
  "Sesi Duyunca Dokun": "Tap When You Hear It",
  "Stratejiye Dön": "Back to the Strategy",
  "Tekrar Dene": "Try Again",
  "%{n} Eşleşme": "{n}% Match",
  "Kulaklık gecikmesi nedeniyle ölçülemedi": "Not measured: headphone delay",
  "Egzersiz durdu": "Exercise stopped",
  "Ses kesildiği ya da uygulamadan çıktığın için ölçüm yarım kaldı. Baştan başlayabilirsin.": "The sound was cut off or you left the app, so the measurement wasn't finished. You can start over.",
  "Sesi aç ve başla": "Turn up the sound and start",
  "Telefonunun sesini aç ya da kulaklığını tak. 45 saniye boyunca duyduğun her vuruşta dokun.": "Turn up your phone or put on headphones. For 45 seconds, tap on every beat you hear.",
  "Başla": "Start",
  "Ritim egzersizini başlat": "Start the rhythm exercise",
  "45 sn · sesini aç": "45 sec · sound on",
  "45 sn · tam ekran · sesini aç ya da kulaklık tak": "45 sec · full screen · sound on or headphones",
  "Yeşil yanarsa sesi yakaladın": "A green ring means you caught the sound",
  "Yakaladın": "Caught it",
  "Erken bastın · önce sesi bekle": "Too early · wait for the sound",
  "Geç kaldın · sesi duyar duymaz bas": "Too late · tap as soon as you hear it",
  "%{n}": "{n}%",
  "Eşleşme": "Match",
  "Düzenli": "Steady",
  "Düzensiz": "Irregular",
  "ses yakalandı": "sounds caught",
  "vuruş kaçtı": "beats missed",
  "ortalama tepki süresi": "average reaction time",
  "erken ya da boş dokunuş": "early or empty taps",
  "Bitir ve yenisini başlat": "End it and start a new one",
  "Vazgeç": "Cancel",
  "Kasedi çıkar": "Eject the tape",
  "Odağa devam et": "Keep focusing",
  "45 saniye boyunca sesi takip ettim.": "I followed the sound for 45 seconds.",
  "Basılı tut": "Press and hold",
  "Kafe": "Café",
  "Bahçe": "Garden",
  "Kütüphane": "Library",
  "Sakin bir oda": "A quiet room",
  "Köşeni seç": "Choose your corner",
  "Bu stratejiyi denedim.": "I tried this strategy.",
  "{title}: denendi": "{title}: tried",
  "Okumakla kalmadın, denedin.": "You didn't just read it. You tried it.",
  "Tam ekran · 5 dakika": "Full screen · 5 minutes",
  "5 dakika · yalnızca ortadaki noktaya bak": "5 minutes · look only at the center point",
  "Kartını paylaş": "Share your card",

  // ---------------------------------------------------------------- new strategy notifications (news.js)
  "Yeni strateji bildirimleri": "New strategy notifications",
  "Bu bildirimler kapalı gelir. Açarsan, cihazın için üretilen rastgele bir bildirim anahtarı ve seçtiğin dil, bildirimi iletebilmek için Google Firebase Cloud Messaging ve Apple ile paylaşılır. Adın, e-postan, notların ya da odak geçmişin gönderilmez; anahtar reklam ya da izleme için kullanılmaz. Kapattığında anahtar silinir.": "These notifications are off by default. If you turn them on, a random notification token created for your device and your chosen language are shared with Google Firebase Cloud Messaging and Apple so the notification can be delivered. Your name, email, notes and focus history are never sent, and the token isn't used for ads or tracking. Turning them off deletes the token.",
  "✓ Açık · yeni bir strateji eklenince haber vereceğiz.": "✓ On · we'll let you know when a new strategy arrives.",
  "Kapalı. Açınca yalnızca yeni strateji eklendiğinde bildirim gelir.": "Off. Turn it on to be notified only when a new strategy is added.",
  "Şu an açılamadı. İnternet bağlantını kontrol edip yeniden dene.": "Couldn't turn it on. Check your connection and try again.",
  "Yeni strateji gelince haber ver": "Tell me about new strategies",
  "Yeni bir strateji eklendiğinde tek bir bildirim gelir; dokununca o strateji açılır. Hesap gerekmez.": "You get a single notification when a new strategy is added; tap it to open that strategy. No account needed.",
  "Yeni stratejileri bildir": "Notify me about new strategies",
  "Yeni strateji eklenince haber verelim mi?": "Want to know when a new strategy is added?",
  "Haber ver": "Notify me",
};
