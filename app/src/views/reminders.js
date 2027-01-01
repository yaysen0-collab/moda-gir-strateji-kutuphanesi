// "Reminders & Shortcuts" (#/hatirlatici), for people who can't start without picking up the
// phone first: the phone comes to them at a set time, or one tap / one sentence to Siri starts it.
//   1. Daily focus reminder — a local notification at the chosen time; tapping it opens
//      today's strategy at its Try step (#/gunun-stratejisi). Nothing leaves the device.
//   2. iPhone: start from the Lock Screen / with Siri — a two-step guide for a "Moda Gir" shortcut that sets
//      Do Not Disturb and opens modagir://basla (handled in silence.js).
//      Android: the home screen widget, added from here.
// Reached from "About & Support" and from the Do Not Disturb setup screen. In the app only.
import { html } from "../html.js";
import { detailBar } from "../navbar.js";
import { pick, t } from "../i18n.js";
import { getState, setSetting } from "../store.js";
import { cancelDailyReminder, haptic, isNative, platform, scheduleDailyReminder } from "../device.js";
import { lang } from "../i18n.js";
import { addWidget, widgetStatus } from "../widget.js";
import { NEWS_TEXT, canPush, newsOn, turnNewsOff, turnNewsOn } from "../news.js";

export const SIRI_URL = "modagir://basla";

const STATUS = {
  scheduled: time => t("✓ Reminder on · every day at {time}", { time }),
  denied: () => t("Notifications are off. You can turn them on in Settings › Taped In › Notifications."),
  error: () => t("Couldn't set the reminder. Try again in a moment."),
  web: () => t("Reminders work in the Taped In iPhone app."),
  off: () => t("Off. Turn it on to get one notification at the time you choose."),
};

/** A switch for one kind of news: "news" (strategies) | "issues" (the magazine). */
const newsGroup = (kind, { title, about, label }) => html`
  <section class="group">
    <h2>${title}</h2>
    <p>${about}</p>
    <label class="check">
      <input type="checkbox" data-news-on="${kind}" ${newsOn(kind) ? html`checked` : ""}>
      <span>${label}</span>
    </label>
    <p class="save-status" role="status" data-news-status>${NEWS_TEXT[kind][newsOn(kind) ? "on" : "off"]}</p>
  </section>`;

const WIDGET_BY_HAND = () => t("Press and hold an empty spot on your home screen, tap Widgets and choose Taped In.");

const androidStart = () => html`
  <section class="group">
    <h2>${t("Start from the Home Screen")}</h2>
    <p>${t("Start without hunting for the app: one tap on the widget and the clock is running. “Random Focus” opens a different strategy each time.")}</p>
    <div class="row-actions"><button type="button" class="button ghost" data-add-widget hidden>${t("Add the Widget")}</button></div>
    <p class="save-status" role="status" data-widget-status></p>
    <a class="setup-link" href="#/odak/sessiz">${t("Turn on Do Not Disturb automatically every session ›")}</a>
  </section>`;

/** Shows the "add" button where the launcher can do it, else how to do it by hand. Runs again on every return to the app. */
function connectWidgetCard(root) {
  const button = root.querySelector("[data-add-widget]");
  const line = root.querySelector("[data-widget-status]");
  const show = async () => {
    if (document.visibilityState !== "visible") return;
    const { can, added } = await widgetStatus();
    button.hidden = added || !can;
    line.textContent = added ? t("✓ The widget is on your home screen.") : can ? "" : WIDGET_BY_HAND();
  };
  button.addEventListener("click", async () => { haptic(); if (!(await addWidget())) line.textContent = WIDGET_BY_HAND(); });
  show();
  document.addEventListener("visibilitychange", show);
  window.addEventListener("focus", show); // the system's card closes without hiding the app
  return () => {
    document.removeEventListener("visibilitychange", show);
    window.removeEventListener("focus", show);
  };
}

export function remindersView() {
  const { reminder } = getState().settings;
  return {
    tab: "ana",
    html: html`
      ${detailBar({ fallback: "/", title: t("Reminder & Shortcuts"), always: true })}
      <div class="screen setup" data-scroll>
        <h1 tabindex="-1" data-autofocus>${t("Start without having to pick up your phone.")}</h1>

        <section class="group">
          <h2>${t("Daily Focus Reminder")}</h2>
          <p>${pick({
            en: html`You'll get a single notification at the time you choose. Tap it and today's strategy opens straight at the <strong>Try</strong> step, so you're back at your desk without browsing the app.`,
            es: html`Recibirás una sola notificación a la hora que elijas. Tócala y la estrategia del día se abrirá directo en el paso <strong>Prueba</strong>: vuelves a tu mesa sin recorrer la app.`,
            tr: html`Seçtiğin saatte tek bir bildirim gelir. Dokununca günün stratejisi doğrudan <strong>Dene</strong> adımında açılır;
            uygulamada gezinmeden masaya dönersin.`,
          })}</p>
          <label class="check">
            <input type="checkbox" data-reminder-on ${reminder.on ? html`checked` : ""}>
            <span>${t("Remind me every day")}</span>
          </label>
          <label class="field reminder-time">${t("Time")}
            <input type="time" value="${reminder.time}" data-reminder-time required>
          </label>
          <p class="save-status" role="status" data-reminder-status>${reminder.on ? STATUS.scheduled(reminder.time) : STATUS.off()}</p>
        </section>

        ${isNative && !canPush ? "" : html`${newsGroup("news", {
          title: t("Tell me about new strategies"),
          about: t("You get a single notification when a new strategy is added; tap it to open that strategy. No account needed."),
          label: t("Notify me about new strategies"),
        })}
        ${newsGroup("issues", {
          title: t("Tell me about new issues"),
          about: t("You get a single notification when a new issue of the magazine is out; tap it to open that issue. No account needed."),
          label: t("Notify me about new issues"),
        })}`}

        ${platform === "android" ? androidStart() : html`<section class="group siri-card">
          <h2>${t("Start from the Lock Screen / with Siri")}</h2>
          <p>${t("Start without hunting for the app: one tap or one sentence, and your phone goes quiet as today's strategy opens.")}</p>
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
            <button type="button" class="button ghost" data-copy-url>${t("Copy Link")}</button>
          </div>
          <p class="save-status" role="status" data-copy-status></p>
          <a class="setup-link" href="#/odak/sessiz">${t("Turn on Do Not Disturb automatically every session ›")}</a>
        </section>`}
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
        status.textContent = t("Setting up…");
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

      for (const box of root.querySelectorAll("[data-news-on]")) {
        const kind = box.dataset.newsOn;
        const newsStatus = box.closest(".group").querySelector("[data-news-status]");
        box.addEventListener("change", async () => {
          box.disabled = true;
          newsStatus.textContent = t("Setting up…");
          let result = "off";
          if (box.checked) result = await turnNewsOn(kind); else await turnNewsOff(kind);
          box.disabled = false;
          box.checked = result === "on";
          newsStatus.textContent = NEWS_TEXT[kind][result];
          if (result === "on") haptic("success");
        });
      }

      if (platform === "android") return connectWidgetCard(root);
      root.querySelector("[data-copy-url]").addEventListener("click", async () => {
        const copyStatus = root.querySelector("[data-copy-status]");
        try {
          await navigator.clipboard.writeText(SIRI_URL);
          copyStatus.textContent = t("✓ {url} copied. Paste it into the “Open URLs” action in your shortcut.", { url: SIRI_URL });
          haptic();
        } catch {
          copyStatus.textContent = t("Couldn't copy. Type it in by hand: {url}", { url: SIRI_URL });
        }
      });
    },
  };
}
