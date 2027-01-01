// "About & Support": feedback entry, support contact, the full privacy policy and the version.
// Reached from the small icon at the top right of the home screen and from its footer.
import { html } from "../html.js";
import { detailBar } from "../navbar.js";
import { BRAND, BRAND_MARK, LANGS, lang, setLang, t } from "../i18n.js";
import { APP_VERSION, PRIVACY_POLICY, PRIVACY_URL, SUPPORT_EMAIL, TAGLINE, TERMS_URL } from "../app-info.js";
import { icon } from "../art.js";
import { webShowcase } from "../web-funnel.js";

// Each language is named in itself, so it can be found whatever the current language is.
const LANGUAGES = [["tr", "Türkçe"], ["en", "English"], ["es", "Español"]].filter(([code]) => LANGS.includes(code));

export function aboutView() {
  return {
    tab: "ana",
    html: html`
      ${detailBar({ fallback: "/", title: t("About & Support"), always: true })}
      <div class="screen setup about" data-scroll>
        <header class="about-head">
          <span class="brand"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>${BRAND_MARK}</span>
          <h1 tabindex="-1" data-autofocus>${TAGLINE}</h1>
        </header>

        <a class="about-feedback" href="#/geri-bildirim">
          <span class="about-feedback-icon">${icon("hikaye")}</span>
          <span><strong>${t("Send Feedback & Requests")}</strong><small>${t("Report a bug, suggest a strategy or share your thoughts.")}</small></span>
          ${icon("arrow", "dnd-arrow")}
        </a>

        <section class="group">
          <h2>${t("Support & Contact")}</h2>
          <p>${t("Ran into a problem or curious about something? Write to us and we'll get back to you as soon as we can.")}</p>
          <a class="button ghost about-mail" href="mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t("[Taped In] Support"))}">${SUPPORT_EMAIL}</a>
        </section>

        ${webShowcase ? "" : html`
          <nav class="inset-list">
            <a class="inset-row" href="#/hatirlatici">
              <span class="inset-icon">${icon("bell")}</span><span class="inset-label">${t("Reminder & Shortcuts")}</span>${icon("arrow", "inset-chevron")}
            </a>
          </nav>`}

        <section class="group" id="dil">
          <h2>${t("Language")}</h2>
          <p>${t("The app's language. Changing it restarts the app; your notes and progress stay as they are.")}</p>
          <div class="chips lang-chips" role="group" aria-label="${t("Language")}">
            ${LANGUAGES.map(([code, name]) => html`
              <button type="button" class="chip" lang="${code}" data-lang="${code}" aria-pressed="${String(code === lang)}">${name}</button>`)}
          </div>
        </section>

        <section class="group" id="gizlilik">
          <h2>${t("Privacy Policy")}</h2>
          ${PRIVACY_POLICY.map(([title, body]) => html`<div class="policy-item"><h3>${title}</h3><p>${body}</p></div>`)}
        </section>

        <section class="group">
          <h2>${t("Legal")}</h2>
          <p>${t("The full, current versions of our privacy policy, KVKK notice and terms of use are on our website.")}</p>
          <a class="button ghost" href="${PRIVACY_URL}" target="_blank" rel="noopener">${t("Privacy Policy & KVKK ↗")}</a>
          <a class="button ghost" href="${TERMS_URL}" target="_blank" rel="noopener">${t("Terms of Use ↗")}</a>
        </section>

        <p class="about-version">${BRAND} · ${t("Version {v}", { v: APP_VERSION })}</p>
      </div>`,

    mount(root, app) {
      root.querySelectorAll("[data-lang]").forEach(button => button.addEventListener("click", () => setLang(button.dataset.lang)));
    },
  };
}
