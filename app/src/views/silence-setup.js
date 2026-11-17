import { html } from "../html.js";
import { getState } from "../store.js";
import { platform } from "../device.js";
import {
  SHORTCUT_NAME, getSilenceStatus, refreshSilenceReady, requestSilencePermission, setShortcutInstalled, testShortcut,
} from "../silence.js";

const dateFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

function androidSection(status) {
  const granted = status.permission === "granted";
  return html`
    <section class="group">
      <h2>Tek dokunuşla Rahatsız Etme</h2>
      <p>Bir odak oturumu başlattığında Moda Gir, Rahatsız Etme'yi <strong>öncelikli</strong> modda açar.
        Oturum bitince ya da duraklatınca eski hâline döndürür. Uygulama kapalı olsa bile bunu yapar.
        Rahatsız Etme ayarlarındaki istisnalar (alarmlar, yıldızlı kişiler) geçerli kalır.</p>
      <p class="status-line ${granted ? "ok" : ""}">${granted ? "✓ İzin verildi" : "Henüz izin verilmedi"}</p>
      ${granted ? "" : html`
        <p class="hint">Açılan ekranda listeden Moda Gir'i seç, izni aç ve uygulamaya geri dön.</p>
        <button type="button" class="button primary" data-permission>İzin ver</button>`}
    </section>`;
}

function iosSections(status) {
  const installed = getState().settings.iosShortcut;
  const filter = status.filter;
  return html`
    <section class="group">
      <h2>1. Tek dokunuşla Rahatsız Etme</h2>
      <p>iPhone, uygulamaların Odak modunu doğrudan açmasına izin vermiyor. Bunun yerine bir kez kuracağın kestirme,
        her oturumun başında Rahatsız Etme'yi oturum süresi kadar açar ve seni Moda Gir'e geri getirir.</p>
      <ol class="setup-steps">
        <li><strong>Kestirmeler</strong> uygulamasını aç ve <strong>+</strong> ile yeni bir kestirme oluştur.</li>
        <li>Adını tam olarak <strong>“${SHORTCUT_NAME}”</strong> yap.</li>
        <li><strong>Tarihi Ayarla</strong> (Adjust Date) eylemini ekle: <em>Geçerli Tarih</em>'e <em>Kestirme Girdisi</em> kadar <em>dakika</em> ekle.</li>
        <li><strong>Odağı Ayarla</strong> (Set Focus) eylemini ekle: <em>Rahatsız Etme</em>'yi <em>Aç</em>, kapanma zamanı olarak bir önceki adımdaki <em>Ayarlanmış Tarih</em>'i seç.</li>
        <li>Kaydet ve aşağıdaki <strong>Dene</strong> düğmesiyle kontrol et. Rahatsız Etme 1 dakika açık kalmalı.</li>
      </ol>
      <p class="hint">Eylem adları iOS sürümüne göre biraz farklı olabilir. Kestirme girdisi, oturumun dakika cinsinden süresidir.</p>
      <div class="row-actions">
        <button type="button" class="button ghost" data-test>Dene (1 dk)</button>
      </div>
      <label class="check">
        <input type="checkbox" data-installed ${installed ? html`checked` : ""}>
        <span>Kestirmeyi kurdum. Odak oturumu başlarken çalıştır.</span>
      </label>
      <p class="save-status" data-test-status role="status"></p>
    </section>

    <section class="group">
      <h2>2. Odak açılınca oturumu başlat</h2>
      ${status.focusFilter ? html`
        <p>Rahatsız Etme'yi ya da başka bir Odak'ı kendin açtığında, Moda Gir'e geldiğinde oturum hazır başlasın.</p>
        <ol class="setup-steps">
          <li><strong>Ayarlar › Odak</strong> bölümünde bir Odak seç (ör. Rahatsız Etme ya da İş).</li>
          <li>En altta <strong>Odak Filtreleri › Filtre Ekle › Moda Gir</strong>'e dokun.</li>
          <li><strong>Oturumu otomatik başlat</strong>'ı aç ve süreyi seç.</li>
        </ol>
        <p class="hint">Odak açıldıktan sonraki 15 dakika içinde Moda Gir'i açarsan oturum kendiliğinden başlar.</p>
        <p class="status-line ${filter?.autoStart ? "ok" : ""}">${filter?.changedAt
          ? `Son Odak değişikliği: ${dateFormat.format(filter.changedAt)} · ${filter.autoStart ? `${filter.minutes} dk oturum` : "otomatik başlatma kapalı"}`
          : "Odak Filtresi henüz kullanılmadı."}</p>` : html`
        <p>Odak Filtreleri iOS 16 ve sonrasında kullanılabilir.</p>`}
    </section>`;
}

function webSection() {
  return html`
    <section class="group">
      <p>Rahatsız Etme'yi otomatik açma özelliği Moda Gir'in iPhone ve Android uygulamasında çalışır.
        Tarayıcıda oturum başlarken telefonundan elle açmanı hatırlatırız.</p>
    </section>`;
}

export function silenceSetupView() {
  return {
    tab: "stratejiler",
    html: html`
      <header class="topbar">
        <a class="icon-button" href="#/" data-back aria-label="Geri dön">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
        </a>
        <p class="topbar-title">Rahatsız Etme</p>
        <span class="icon-button" aria-hidden="true"></span>
      </header>
      <div class="screen setup" data-scroll>
        <h1 tabindex="-1" data-autofocus>Odaklanırken sessiz kal.</h1>
        <div data-content><p class="hint">Yükleniyor…</p></div>
      </div>`,

    mount(root, app) {
      let active = true;
      root.querySelector("[data-back]").addEventListener("click", event => {
        event.preventDefault();
        if (history.length > 1) history.back();
        else app.navigate("/");
      });
      refreshSilenceReady().catch(() => {});
      getSilenceStatus().then(status => {
        if (!active) return;
        const content = root.querySelector("[data-content]");
        const body = platform === "android" ? androidSection(status)
          : platform === "ios" ? iosSections(status) : webSection();
        content.innerHTML = body.toString();

        content.querySelector("[data-permission]")?.addEventListener("click", requestSilencePermission);
        content.querySelector("[data-installed]")?.addEventListener("change", event => {
          setShortcutInstalled(event.target.checked);
        });
        content.querySelector("[data-test]")?.addEventListener("click", () => {
          testShortcut().catch(() => {
            content.querySelector("[data-test-status]").textContent = "Kestirmeler uygulaması açılamadı.";
          });
        });
      });
      // Re-read the status when coming back from system settings or Shortcuts.
      const onVisible = () => { if (document.visibilityState === "visible") app.render({ keepScroll: true }); };
      document.addEventListener("visibilitychange", onVisible);
      return () => {
        active = false;
        document.removeEventListener("visibilitychange", onVisible);
      };
    },
  };
}
