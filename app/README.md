# Moda Gir · mobil uygulama

Vite ile yazılmış sade JS uygulaması. İçerik `../content/strategies.json` dosyasından gelir ve derlemeye gömülür, bu yüzden uygulama çevrimdışı çalışır.

```text
npm install
npm run dev       # http://localhost:5173 · telefondan aynı ağdaki IP adresiyle açılabilir
npm run build     # dist/ klasörü → Capacitor bu klasörü paketler
npm run icerik    # content/strategies.json dosyasını doğrular
```

Tarayıcıda telefon görünümüyle denemek için geliştirici araçlarında cihaz modunu aç (ör. 390×844).

## Yapı

| Dosya | Görev |
|---|---|
| `src/main.js` | Hash tabanlı yönlendirme (`#/`, `#/strateji/<slug>/1-4`, `#/strateji/<slug>/kart`, `#/odak`, `#/notlar`) ve alt sekme çubuğu |
| `src/content.js` | Strateji verisi, kategoriler, 4 adım, arama |
| `src/store.js` | Cihazdaki kullanıcı verisi: ilerleme, notlar, kaydedilenler, odak geçmişi |
| `src/timer.js` | Odak oturumu. Bitiş zamanını saklar, uygulama arka plana alınsa da doğru süreyi hesaplar |
| `src/device.js` | Cihaz özellikleri (ekranı açık tutma, titreşim, takvim dosyası). Şimdilik web sürümü, 4. adımda Capacitor eklentileriyle değişecek |
| `src/views/` | Ekranlar |
| `src/html.js` | Ekrana yazılan her değeri HTML'e karşı güvenli hâle getiren şablon yardımcısı |
