import { html } from "../html.js";
import { detailBar } from "../navbar.js";
import { LOCALE, pick, t } from "../i18n.js";
import { getState } from "../store.js";
import { openAlarmSettings, platform } from "../device.js";
import {
  SHORTCUT_NAME, askSilencePermission, getSilenceStatus, setShortcutInstalled, testShortcut, userShortcutName,
} from "../silence.js";

const dateFormat = new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

function iosSections(status) {
  const installed = getState().settings.iosShortcut;
  const filter = status.filter;
  return html`
    <section class="group">
      <h2>${t("1. One-tap Do Not Disturb")}</h2>
      <p>${t("iPhone doesn't let apps turn on a Focus directly. Instead, a shortcut you set up once turns on Do Not Disturb for the length of each session and brings you back to Taped In.")}</p>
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
      <p class="hint">${t("Action names may differ slightly between iOS versions. The shortcut input is the session length in minutes.")}</p>
      ${installed && userShortcutName() !== SHORTCUT_NAME ? html`<p class="hint">${t("The “{name}” shortcut you already set up keeps working; you don't need a new one.", { name: userShortcutName() })}</p>` : ""}
      <div class="row-actions">
        <button type="button" class="button ghost" data-test>${t("Try (1 min)")}</button>
      </div>
      <label class="check">
        <input type="checkbox" data-installed ${installed ? html`checked` : ""}>
        <span>${t("I've set up the shortcut. Run it when a focus session starts.")}</span>
      </label>
      <p class="save-status" data-test-status role="status"></p>
    </section>

    <section class="group">
      <h2>${t("2. Start a session when a Focus turns on")}</h2>
      ${status.focusFilter ? html`
        <p>${t("When you turn on Do Not Disturb or another Focus yourself, a session is ready to go when you open Taped In.")}</p>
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
        <p class="hint">${t("Open Taped In within 15 minutes of the Focus turning on and the session starts by itself.")}</p>
        <a class="setup-link" href="#/hatirlatici">${t("Start from the Lock Screen or with “Hey Siri, Taped In” ›")}</a>
        <p class="status-line ${filter?.autoStart ? "ok" : ""}">${filter?.changedAt
          ? `${t("Last Focus change: {date}", { date: dateFormat.format(filter.changedAt) })} · ${filter.autoStart ? t("{n}-min session", { n: filter.minutes }) : t("auto-start off")}`
          : t("The Focus filter hasn't been used yet.")}</p>` : html`
        <p>${t("Focus filters are available on iOS 16 and later.")}</p>`}
    </section>`;
}

// Android has no shortcut to build: two permissions, each given once on a system screen.
function androidSections({ permission, exact }) {
  const allowed = permission === "granted";
  return html`
    <section class="group">
      <h2>${t("1. Do Not Disturb during a session")}</h2>
      <p>${t("Allow it once: Do Not Disturb turns on when a focus session starts and off again when it ends. Alarms and the people you marked as priority still get through.")}</p>
      <p class="status-line ${allowed ? "ok" : ""}">${allowed ? t("✓ Allowed · it turns on with every session.") : t("Not allowed yet.")}</p>
      ${allowed ? "" : html`<p class="hint">${t("On the screen that opens, find Taped In and turn the switch on, then come back.")}</p>`}
      <div class="row-actions">
        <button type="button" class="button ${allowed ? "ghost" : "primary"}" data-allow>${allowed ? t("Change the permission") : t("Allow Do Not Disturb")}</button>
      </div>
      <p class="save-status" data-allow-status role="status"></p>
    </section>

    <section class="group">
      <h2>${t("2. End on the minute")}</h2>
      <p>${t("To save battery, Android may end a session in the background a few minutes late: the notification arrives late and Do Not Disturb stays on a little longer. Allow alarms and both happen on the minute.")}</p>
      <p class="status-line ${exact ? "ok" : ""}">${exact ? t("✓ Allowed · your session ends on the minute.") : t("Not allowed yet.")}</p>
      ${exact ? "" : html`<div class="row-actions"><button type="button" class="button ghost" data-allow-alarms>${t("Allow Alarms")}</button></div>`}
      <a class="setup-link" href="#/hatirlatici">${t("Daily reminder and home screen widget ›")}</a>
    </section>`;
}

function webSection() {
  return html`
    <section class="group">
      <p>${t("Turning on Do Not Disturb automatically works in the Taped In iPhone app. In a browser, we'll remind you to turn it on by hand when a session starts.")}</p>
    </section>`;
}

export function silenceSetupView() {
  return {
    tab: "stratejiler",
    html: html`
      ${detailBar({ fallback: "/", title: t("Do Not Disturb"), always: true })}
      <div class="screen setup" data-scroll>
        <h1 tabindex="-1" data-autofocus>${t("Stay quiet while you focus.")}</h1>
        <div data-content><p class="hint">${t("Loading…")}</p></div>
      </div>`,

    mount(root, app) {
      let active = true;
      getSilenceStatus().then(status => {
        if (!active) return;
        const content = root.querySelector("[data-content]");
        const body = platform === "ios" ? iosSections(status) : platform === "android" ? androidSections(status) : webSection();
        content.innerHTML = body.toString();

        content.querySelector("[data-allow]")?.addEventListener("click", async () => {
          if (await askSilencePermission()) return;
          content.querySelector("[data-allow-status]").textContent = t("Couldn't open the settings. Look for “Do Not Disturb access” in your phone's settings.");
        });
        content.querySelector("[data-allow-alarms]")?.addEventListener("click", openAlarmSettings);
        content.querySelector("[data-installed]")?.addEventListener("change", event => {
          setShortcutInstalled(event.target.checked);
        });
        content.querySelector("[data-test]")?.addEventListener("click", () => {
          testShortcut().catch(() => {
            content.querySelector("[data-test-status]").textContent = t("Couldn't open the Shortcuts app.");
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
