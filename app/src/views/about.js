// "Hakkında & Destek": feedback entry, support contact, the full privacy policy and the version.
// Reached from the small icon at the top right of the home screen and from its footer.
import { html } from "../html.js";
import { BRAND, BRAND_MARK, lang, setLang, t } from "../i18n.js";
import { APP_VERSION, PRIVACY_POLICY, PRIVACY_URL, SUPPORT_EMAIL, TAGLINE, TERMS_URL } from "../app-info.js";
import { icon } from "../art.js";

// Each language is named in itself, so it can be found whatever the current language is.
const LANGUAGES = [["tr", "Türkçe"], ["en", "English"]];

export function aboutView() {
  return {
    tab: "ana",
    html: html`
      <header class="topbar">
        <a class="icon-button" href="#/" data-back aria-label="${t("Geri dön")}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
        </a>
        <p class="topbar-title">${t("Hakkında & Destek")}</p>
        <span class="icon-button" aria-hidden="true"></span>
      </header>
      <div class="screen setup about" data-scroll>
        <header class="about-head">
          <span class="brand"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>${BRAND_MARK}</span>
          <h1 tabindex="-1" data-autofocus>${TAGLINE}</h1>
        </header>

        <a class="about-feedback" href="#/geri-bildirim">
          <span class="about-feedback-icon">${icon("hikaye")}</span>
          <span><strong>${t("Geri Bildirim & İstek Gönder")}</strong><small>${t("Hata bildir, strateji öner ya da görüşünü yaz.")}</small></span>
          ${icon("arrow", "dnd-arrow")}
        </a>

        <section class="group">
          <h2>${t("Destek & İletişim")}</h2>
          <p>${t("Bir sorunla mı karşılaştın ya da merak ettiğin bir şey mi var? Yaz, en kısa sürede dönelim.")}</p>
          <a class="button ghost about-mail" href="mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t("[Moda Gir] Destek"))}">${SUPPORT_EMAIL}</a>
        </section>

        <section class="group" id="dil">
          <h2>${t("Dil")}</h2>
          <p>${t("Uygulamanın dili. Değiştirince uygulama yeniden açılır; notların ve ilerlemen olduğu gibi kalır.")}</p>
          <div class="chips lang-chips" role="group" aria-label="${t("Dil")}">
            ${LANGUAGES.map(([code, name]) => html`
              <button type="button" class="chip" lang="${code}" data-lang="${code}" aria-pressed="${String(code === lang)}">${name}</button>`)}
          </div>
        </section>

        <section class="group" id="gizlilik">
          <h2>${t("Gizlilik Politikası")}</h2>
          ${PRIVACY_POLICY.map(([title, body]) => html`<div class="policy-item"><h3>${title}</h3><p>${body}</p></div>`)}
        </section>

        <section class="group">
          <h2>${t("Yasal metinler")}</h2>
          <p>${t("Gizlilik politikası, KVKK aydınlatma metni ve kullanım koşullarının güncel tam metinleri web sitemizde.")}</p>
          <a class="button ghost" href="${PRIVACY_URL}" target="_blank" rel="noopener">${t("Gizlilik Politikası ve KVKK ↗")}</a>
          <a class="button ghost" href="${TERMS_URL}" target="_blank" rel="noopener">${t("Kullanım Koşulları ↗")}</a>
        </section>

        <p class="about-version">${BRAND} · ${t("Sürüm {v}", { v: APP_VERSION })}</p>
      </div>`,

    mount(root, app) {
      root.querySelectorAll("[data-lang]").forEach(button => button.addEventListener("click", () => setLang(button.dataset.lang)));
      root.querySelector("[data-back]").addEventListener("click", event => {
        event.preventDefault();
        if (history.length > 1) history.back();
        else app.navigate("/");
      });
    },
  };
}
