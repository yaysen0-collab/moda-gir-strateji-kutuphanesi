// Web showcase: in a browser (not the Capacitor iOS app) the interactive "04 Dene" tools
// (timer, worksheets, calendar, sound players, full-screen focus point, Do Not Disturb) are not
// offered. Their place is taken by a cassette-style card that sends people to the iOS app.
// Native builds never render anything from this file (`webShowcase` is false there).
import { html } from "./html.js";
import { BRAND_MARK, t } from "./i18n.js";
import { isNative } from "./device.js";
import { APP_STORE_URL, APP_WAITLIST_URL, SUPPORT_EMAIL } from "./app-info.js";

export const webShowcase = !isNative;

export const APP_TRY_TITLE = t("Bu Stratejiyi Moda Gir Uygulamasında Dene");
export const APP_TRY_TEXT =
  t("Tek dokunuşla Rahatsız Etme moduna geçmek, çalışma kartlarını kullanmak ve odak ritüelini başlatmak için iOS uygulamasını indir.");

/** Where the button goes and what it says, from app-info.js (store → waiting list → e-mail). */
export function appLink() {
  if (APP_STORE_URL) return { href: APP_STORE_URL, label: t("App Store'da Aç"), meta: t("iOS · ücretsiz indir"), external: true };
  if (APP_WAITLIST_URL) return { href: APP_WAITLIST_URL, label: t("Uygulamada Dene"), meta: t("iOS uygulaması · indirme bağlantısı"), external: true };
  const subject = encodeURIComponent(t("[Moda Gir] iOS uygulaması çıkınca haber ver"));
  return { href: `mailto:${SUPPORT_EMAIL}?subject=${subject}`, label: t("Uygulamada Dene"), meta: t("iOS uygulaması yakında · çıkınca haber al"), external: false };
}

const linkAttrs = link => (link.external ? html`target="_blank" rel="noopener"` : "");

/** The card that replaces the "04 Dene" tools. `title` can be shortened for articles. */
export function appTryCard({ title = APP_TRY_TITLE, text = APP_TRY_TEXT } = {}) {
  const link = appLink();
  return html`
    <div class="app-try" data-app-try>
      <div class="app-try-tape" aria-hidden="true">
        <span class="app-try-label">${BRAND_MARK} · iOS</span>
        <span class="app-try-reels"><i></i><span class="app-try-window"></span><i></i></span>
      </div>
      <h3>${title}</h3>
      <p>${text}</p>
      <ul class="app-try-list">
        <li>${t("Tek dokunuşla Rahatsız Etme")}</li>
        <li>${t("Çalışma kartları & notlar")}</li>
        <li>${t("Kasetli odak ritüeli")}</li>
      </ul>
      <a class="app-try-button" href="${link.href}" ${linkAttrs(link)}>
        <span class="tape-play" aria-hidden="true">▶</span>
        <span><strong>${link.label}</strong><small>${link.meta}</small></span>
      </a>
    </div>`;
}

/** The fixed bottom button of a strategy / article on the web. */
export function appCtaBar(meta = t("Moda Gir iOS uygulamasında")) {
  const link = appLink();
  return html`
    <footer class="cta-bar">
      <a class="cta" href="${link.href}" ${linkAttrs(link)}>
        <span class="tape-play" aria-hidden="true">▶</span>
        <span class="cta-text"><strong><span class="cta-step">${t("Dene —")}</span> ${link.label}</strong><small>${meta}</small></span>
      </a>
    </footer>`;
}

/** One line on the home screen, in place of the Do Not Disturb pill. */
export function appPill() {
  const link = appLink();
  return html`
    <a class="dnd-pill app-pill" href="${link.href}" ${linkAttrs(link)}>
      <span class="dnd-pill-icon" aria-hidden="true">▶</span>
      <span class="dnd-pill-text">${t("Odak ritüeli iOS uygulamasında")}</span>
      <span class="dnd-state">${link.label}</span>
    </a>`;
}

/** A whole screen for app-only routes opened in a browser (#/odak, #/odak/sessiz, #/hareket/…). */
export function appOnlyView({ back = "#/", backLabel = t("Ana sayfaya dön") } = {}) {
  return {
    tab: "ana",
    dark: true,
    html: html`
      <header class="topbar">
        <a class="icon-button" href="${back}" aria-label="${backLabel}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
        </a>
        <p class="topbar-title">${t("Moda Gir uygulaması")}</p>
        <span class="icon-button" aria-hidden="true"></span>
      </header>
      <div class="screen app-only" data-scroll>
        <h1 class="visually-hidden" tabindex="-1" data-autofocus>${t("Bu bölüm Moda Gir uygulamasında")}</h1>
        ${appTryCard({ title: t("Odak Ritüeli Moda Gir Uygulamasında") })}
        <a class="button ghost" href="#/stratejiler">${t("Stratejilere göz at")}</a>
      </div>`,
  };
}
