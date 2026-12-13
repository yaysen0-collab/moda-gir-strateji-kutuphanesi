# Web sitesindeki ritim egzersizi

Prof. Dr. Sultan Tarlacı yazısının altındaki "Ritim Egzersizini Başlat" düğmesinin açtığı sayfa: `https://modagir.app/ritim-egzersizi` (İngilizcesi `?lang=en`). Ekran uygulamanınkiyle aynı dosyadan gelir (`app/src/views/beat.js`).

- Egzersiz değişince: `npm run ritim` (çıktı: `ritim-egzersizi.html` ve `assets/ritim/`), sonra `npm run deploy`.
- Geçici: 1 Ocak 2027'de düğme kendiliğinden gizlenir, bu adres yazıya yönlenir. Dosyalar o tarihten sonraki ilk yayında siteden çıkar.
- Tarih iki yerde: `web_sablon.py` (`RITIM_BITIS`) ve `web-ritim/main.js`.
