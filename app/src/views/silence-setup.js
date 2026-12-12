import { html } from "../html.js";
import { detailBar } from "../navbar.js";
import { LOCALE, pick, t } from "../i18n.js";
import { getState } from "../store.js";
import { platform } from "../device.js";
import {
  SHORTCUT_NAME, getSilenceStatus, setShortcutInstalled, testShortcut, userShortcutName,
} from "../silence.js";

const dateFormat = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

function iosSections(status) {
  const installed = getState().settings.iosShortcut;
  const filter = status.filter;
  return html`
    <section class="group">
      <h2>${t("1. Tek dokunuşla Rahatsız Etme")}</h2>
      <p>${t("iPhone, uygulamaların Odak modunu doğrudan açmasına izin vermiyor. Bunun yerine bir kez kuracağın kestirme, her oturumun başında Rahatsız Etme'yi oturum süresi kadar açar ve seni Moda Gir'e geri getirir.")}</p>
      <ol class="setup-steps">${pick({ en: html`
        <li>Open the <strong>Shortcuts</strong> app and tap <strong>+</strong> to create a new shortcut.</li>
        <li>Name it exactly <strong>“${SHORTCUT_NAME}”</strong>.</li>
        <li>Add the <strong>Adjust Date</strong> action: add <em>Shortcut Input</em> <em>minutes</em> to the <em>Current Date</em>.</li>
        <li>Add the <strong>Set Focus</strong> action: turn <em>Do Not Disturb</em> <em>On</em> until the <em>Adjusted Date</em> from the previous step.</li>
        <li>Save it and check it with the <strong>Try</strong> button below. Do Not Disturb should stay on for 1 minute.</li>`, es: html`
        <li>Abre la app <strong>Atajos</strong> y toca <strong>+</strong> para crear un atajo nuevo.</li>
        <li>Llámalo exactamente <strong>“${SHORTCUT_NAME}”</strong>.</li>
        <li>Añade la acción <strong>Ajustar fecha</strong>: suma a la <em>Fecha actual</em> la <em>Entrada del atajo</em> en <em>minutos</em>.</li>
        <li>Añade la acción <strong>Establecer Enfoque</strong>: <em>Activar</em> <em>No molestar</em> hasta la <em>Fecha ajustada</em> del paso anterior.</li>
        <li>Guárdalo y compruébalo con el botón <strong>Probar</strong> de abajo. No molestar debería quedar activo 1 minuto.</li>`, tr: html`
        <li><strong>Kestirmeler</strong> uygulamasını aç ve <strong>+</strong> ile yeni bir kestirme oluştur.</li>
        <li>Adını tam olarak <strong>“${SHORTCUT_NAME}”</strong> yap.</li>
        <li><strong>Tarihi Ayarla</strong> (Adjust Date) eylemini ekle: <em>Geçerli Tarih</em>'e <em>Kestirme Girdisi</em> kadar <em>dakika</em> ekle.</li>
        <li><strong>Odağı Ayarla</strong> (Set Focus) eylemini ekle: <em>Rahatsız Etme</em>'yi <em>Aç</em>, kapanma zamanı olarak bir önceki adımdaki <em>Ayarlanmış Tarih</em>'i seç.</li>
        <li>Kaydet ve aşağıdaki <strong>Dene</strong> düğmesiyle kontrol et. Rahatsız Etme 1 dakika açık kalmalı.</li>` })}
      </ol>
      <p class="hint">${t("Eylem adları iOS sürümüne göre biraz farklı olabilir. Kestirme girdisi, oturumun dakika cinsinden süresidir.")}</p>
      ${installed && userShortcutName() !== SHORTCUT_NAME ? html`<p class="hint">${t("Daha önce kurduğun “{name}” kestirmesi çalışmaya devam eder; yenisini kurman gerekmez.", { name: userShortcutName() })}</p>` : ""}
      <div class="row-actions">
        <button type="button" class="button ghost" data-test>${t("Dene (1 dk)")}</button>
      </div>
      <label class="check">
        <input type="checkbox" data-installed ${installed ? html`checked` : ""}>
        <span>${t("Kestirmeyi kurdum. Odak oturumu başlarken çalıştır.")}</span>
      </label>
      <p class="save-status" data-test-status role="status"></p>
    </section>

    <section class="group">
      <h2>${t("2. Odak açılınca oturumu başlat")}</h2>
      ${status.focusFilter ? html`
        <p>${t("Rahatsız Etme'yi ya da başka bir Odak'ı kendin açtığında, Moda Gir'e geldiğinde oturum hazır başlasın.")}</p>
        <ol class="setup-steps">${pick({ en: html`
          <li>In <strong>Settings › Focus</strong>, pick a Focus (e.g. Do Not Disturb or Work).</li>
          <li>At the bottom, tap <strong>Focus Filters › Add Filter › Taped In</strong>.</li>
          <li>Turn on <strong>Start session automatically</strong> and choose a length.</li>`, es: html`
          <li>En <strong>Configuración › Enfoque</strong>, elige un Enfoque (p. ej., No molestar o Trabajo).</li>
          <li>Al final, toca <strong>Filtros de Enfoque › Agregar filtro › Taped In</strong>.</li>
          <li>Activa <strong>Iniciar sesión de concentración automáticamente</strong> y elige la duración.</li>`, tr: html`
          <li><strong>Ayarlar › Odak</strong> bölümünde bir Odak seç (ör. Rahatsız Etme ya da İş).</li>
          <li>En altta <strong>Odak Filtreleri › Filtre Ekle › Moda Gir</strong>'e dokun.</li>
          <li><strong>Oturumu otomatik başlat</strong>'ı aç ve süreyi seç.</li>` })}
        </ol>
        <p class="hint">${t("Odak açıldıktan sonraki 15 dakika içinde Moda Gir'i açarsan oturum kendiliğinden başlar.")}</p>
        <a class="setup-link" href="#/hatirlatici">${t("Kilit ekranından ya da “Hey Siri, Moda Gir” ile başlat ›")}</a>
        <p class="status-line ${filter?.autoStart ? "ok" : ""}">${filter?.changedAt
          ? `${t("Son Odak değişikliği: {date}", { date: dateFormat.format(filter.changedAt) })} · ${filter.autoStart ? t("{n} dk oturum", { n: filter.minutes }) : t("otomatik başlatma kapalı")}`
          : t("Odak Filtresi henüz kullanılmadı.")}</p>` : html`
        <p>${t("Odak Filtreleri iOS 16 ve sonrasında kullanılabilir.")}</p>`}
    </section>`;
}

function webSection() {
  return html`
    <section class="group">
      <p>${t("Rahatsız Etme'yi otomatik açma özelliği Moda Gir'in iPhone uygulamasında çalışır. Tarayıcıda oturum başlarken telefonundan elle açmanı hatırlatırız.")}</p>
    </section>`;
}

export function silenceSetupView() {
  return {
    tab: "stratejiler",
    html: html`
      ${detailBar({ fallback: "/", title: t("Rahatsız Etme"), always: true })}
      <div class="screen setup" data-scroll>
        <h1 tabindex="-1" data-autofocus>${t("Odaklanırken sessiz kal.")}</h1>
        <div data-content><p class="hint">${t("Yükleniyor…")}</p></div>
      </div>`,

    mount(root, app) {
      let active = true;
      getSilenceStatus().then(status => {
        if (!active) return;
        const content = root.querySelector("[data-content]");
        const body = platform === "ios" ? iosSections(status) : webSection();
        content.innerHTML = body.toString();

        content.querySelector("[data-installed]")?.addEventListener("change", event => {
          setShortcutInstalled(event.target.checked);
        });
        content.querySelector("[data-test]")?.addEventListener("click", () => {
          testShortcut().catch(() => {
            content.querySelector("[data-test-status]").textContent = t("Kestirmeler uygulaması açılamadı.");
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
