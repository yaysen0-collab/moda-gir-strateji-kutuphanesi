// "Hatırlatıcı & Kestirmeler" (#/hatirlatici), for people who can't start without picking up the
// phone first: the phone comes to them at a set time, or one tap / one sentence to Siri starts it.
//   1. Günlük Odak Hatırlatıcısı — a local notification at the chosen time; tapping it opens
//      today's strategy at its Dene step (#/gunun-stratejisi). Nothing leaves the device.
//   2. Kilit Ekranından / Siri ile Başlat — a two-step guide for a "Moda Gir" shortcut that sets
//      Do Not Disturb and opens modagir://basla (handled in silence.js).
// Reached from "Hakkında & Destek" and from the Do Not Disturb setup screen. iPhone only.
import { html } from "../html.js";
import { detailBar } from "../navbar.js";
import { pick, t } from "../i18n.js";
import { getState, setSetting } from "../store.js";
import { cancelDailyReminder, haptic, scheduleDailyReminder } from "../device.js";
import { lang } from "../i18n.js";
import { newsOn, turnNewsOff, turnNewsOn } from "../news.js";

export const SIRI_URL = "modagir://basla";

const STATUS = {
  scheduled: time => t("✓ Hatırlatıcı açık · her gün saat {time}", { time }),
  denied: () => t("Bildirim izni kapalı. Ayarlar › Moda Gir › Bildirimler'den açabilirsin."),
  error: () => t("Hatırlatıcı kurulamadı. Birazdan yeniden dene."),
  web: () => t("Hatırlatıcı Moda Gir'in iPhone uygulamasında çalışır."),
  off: () => t("Kapalı. Açınca seçtiğin saatte tek bir bildirim gelir."),
};

const NEWS_STATUS = {
  on: () => t("✓ Açık · yeni bir strateji eklenince haber vereceğiz."),
  off: () => t("Kapalı. Açınca yalnızca yeni strateji eklendiğinde bildirim gelir."),
  denied: STATUS.denied,
  error: () => t("Şu an açılamadı. İnternet bağlantını kontrol edip yeniden dene."),
  web: STATUS.web,
};

export function remindersView() {
  const { reminder } = getState().settings;
  return {
    tab: "ana",
    html: html`
      ${detailBar({ fallback: "/", title: t("Hatırlatıcı & Kestirmeler"), always: true })}
      <div class="screen setup" data-scroll>
        <h1 tabindex="-1" data-autofocus>${t("Başlamak için telefonu eline alman gerekmesin.")}</h1>

        <section class="group">
          <h2>${t("Günlük Odak Hatırlatıcısı")}</h2>
          <p>${pick({
            en: html`You'll get a single notification at the time you choose. Tap it and today's strategy opens straight at the <strong>Try</strong> step, so you're back at your desk without browsing the app.`,
            es: html`Recibirás una sola notificación a la hora que elijas. Tócala y la estrategia del día se abrirá directo en el paso <strong>Prueba</strong>: vuelves a tu mesa sin recorrer la app.`,
            tr: html`Seçtiğin saatte tek bir bildirim gelir. Dokununca günün stratejisi doğrudan <strong>Dene</strong> adımında açılır;
            uygulamada gezinmeden masaya dönersin.`,
          })}</p>
          <label class="check">
            <input type="checkbox" data-reminder-on ${reminder.on ? html`checked` : ""}>
            <span>${t("Her gün hatırlat")}</span>
          </label>
          <label class="field reminder-time">${t("Saat")}
            <input type="time" value="${reminder.time}" data-reminder-time required>
          </label>
          <p class="save-status" role="status" data-reminder-status>${reminder.on ? STATUS.scheduled(reminder.time) : STATUS.off()}</p>
        </section>

        <section class="group">
          <h2>${t("Yeni strateji gelince haber ver")}</h2>
          <p>${t("Yeni bir strateji eklendiğinde tek bir bildirim gelir; dokununca o strateji açılır. Hesap gerekmez.")}</p>
          <label class="check">
            <input type="checkbox" data-news-on ${newsOn() ? html`checked` : ""}>
            <span>${t("Yeni stratejileri bildir")}</span>
          </label>
          <p class="save-status" role="status" data-news-status>${NEWS_STATUS[newsOn() ? "on" : "off"]()}</p>
        </section>

        <section class="group siri-card">
          <h2>${t("Kilit Ekranından / Siri ile Başlat")}</h2>
          <p>${t("Uygulamayı aramadan başla: tek dokunuş ya da tek cümle; telefon susar, günün stratejisi açılır.")}</p>
          <ol class="setup-steps">${pick({ en: html`
            <li>In <strong>Shortcuts</strong>, create a new shortcut, name it <strong>“Taped In”</strong> and add two actions:
              <strong>Set Focus</strong> (Do Not Disturb › On) and <strong>Open URLs</strong> → <code>${SIRI_URL}</code></li>
            <li>Say <em>“Hey Siri, Taped In”</em>. Or add the shortcut to a Lock Screen widget, Control Center or the Action button:
              it starts with a single tap.</li>`, es: html`
            <li>En <strong>Atajos</strong>, crea un atajo nuevo, llámalo <strong>“Taped In”</strong> y añade dos acciones:
              <strong>Establecer Enfoque</strong> (No molestar › Activar) y <strong>Abrir URL</strong> → <code>${SIRI_URL}</code></li>
            <li>Di <em>“Oye Siri, Taped In”</em>. O añade el atajo a un widget de la pantalla bloqueada, al Centro de control o al botón de acción:
              empieza con un solo toque.</li>`, tr: html`
            <li><strong>Kestirmeler</strong>'de yeni bir kestirme oluştur, adını <strong>“Moda Gir”</strong> koy ve iki eylem ekle:
              <strong>Odağı Ayarla</strong> (Rahatsız Etme › Aç) ve <strong>URL'yi Aç</strong> → <code>${SIRI_URL}</code></li>
            <li><em>“Hey Siri, Moda Gir”</em> de. Ya da kestirmeyi kilit ekranı widget'ına, Denetim Merkezi'ne veya Eylem Düğmesi'ne ekle:
              tek dokunuşta başlar.</li>` })}
          </ol>
          <div class="row-actions">
            <button type="button" class="button ghost" data-copy-url>${t("Bağlantıyı kopyala")}</button>
          </div>
          <p class="save-status" role="status" data-copy-status></p>
          <a class="setup-link" href="#/odak/sessiz">${t("Her odak oturumunda Rahatsız Etme otomatik açılsın ›")}</a>
        </section>
      </div>`,

    mount(root, app) {

      const onBox = root.querySelector("[data-reminder-on]");
      const timeBox = root.querySelector("[data-reminder-time]");
      const status = root.querySelector("[data-reminder-status]");
      let version = 0; // a slower, older request never overwrites a newer choice

      const apply = async () => {
        const time = /^\d{2}:\d{2}$/.test(timeBox.value) ? timeBox.value : getState().settings.reminder.time;
        const mine = ++version;
        if (!onBox.checked) {
          setSetting("reminder", { on: false, time });
          await cancelDailyReminder();
          if (mine === version) status.textContent = STATUS.off();
          return;
        }
        status.textContent = t("Kuruluyor…");
        const result = await scheduleDailyReminder(time);
        if (mine !== version) return;
        const on = result === "scheduled";
        setSetting("reminder", { on, time });
        if (on) setSetting("reminderLang", lang);
        onBox.checked = on;
        status.textContent = STATUS[result](time);
        if (on) haptic("success");
      };
      onBox.addEventListener("change", apply);
      timeBox.addEventListener("change", () => { if (onBox.checked) apply(); else setSetting("reminder", { on: false, time: timeBox.value || "09:00" }); });

      const newsBox = root.querySelector("[data-news-on]");
      const newsStatus = root.querySelector("[data-news-status]");
      newsBox.addEventListener("change", async () => {
        newsBox.disabled = true;
        newsStatus.textContent = t("Kuruluyor…");
        let result = "off";
        if (newsBox.checked) result = await turnNewsOn(); else await turnNewsOff();
        newsBox.disabled = false;
        newsBox.checked = result === "on";
        newsStatus.textContent = NEWS_STATUS[result]();
        if (result === "on") haptic("success");
      });

      root.querySelector("[data-copy-url]").addEventListener("click", async () => {
        const copyStatus = root.querySelector("[data-copy-status]");
        try {
          await navigator.clipboard.writeText(SIRI_URL);
          copyStatus.textContent = t("✓ {url} kopyalandı. Kestirmede “URL'yi Aç” eylemine yapıştır.", { url: SIRI_URL });
          haptic();
        } catch {
          copyStatus.textContent = t("Kopyalanamadı. Elle yaz: {url}", { url: SIRI_URL });
        }
      });
    },
  };
}
