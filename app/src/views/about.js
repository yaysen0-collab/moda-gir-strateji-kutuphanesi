// "Hakkında & Destek": feedback entry, support contact, the full privacy policy and the version.
// Reached from the small icon at the top right of the home screen and from its footer.
import { html } from "../html.js";
import { APP_VERSION, PRIVACY_POLICY, PRIVACY_URL, SUPPORT_EMAIL, TAGLINE, TERMS_URL } from "../app-info.js";
import { icon } from "../art.js";

export function aboutView() {
  return {
    tab: "ana",
    html: html`
      <header class="topbar">
        <a class="icon-button" href="#/" data-back aria-label="Geri dön">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
        </a>
        <p class="topbar-title">Hakkında & Destek</p>
        <span class="icon-button" aria-hidden="true"></span>
      </header>
      <div class="screen setup about" data-scroll>
        <header class="about-head">
          <span class="brand"><span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>MODA GİR</span>
          <h1 tabindex="-1" data-autofocus>${TAGLINE}</h1>
        </header>

        <a class="about-feedback" href="#/geri-bildirim">
          <span class="about-feedback-icon">${icon("hikaye")}</span>
          <span><strong>Geri Bildirim & İstek Gönder</strong><small>Hata bildir, strateji öner ya da görüşünü yaz.</small></span>
          ${icon("arrow", "dnd-arrow")}
        </a>

        <section class="group">
          <h2>Destek & İletişim</h2>
          <p>Bir sorunla mı karşılaştın ya da merak ettiğin bir şey mi var? Yaz, en kısa sürede dönelim.</p>
          <a class="button ghost about-mail" href="mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("[Moda Gir] Destek")}">${SUPPORT_EMAIL}</a>
        </section>

        <section class="group" id="gizlilik">
          <h2>Gizlilik Politikası</h2>
          ${PRIVACY_POLICY.map(([title, body]) => html`<div class="policy-item"><h3>${title}</h3><p>${body}</p></div>`)}
        </section>

        <section class="group">
          <h2>Yasal metinler</h2>
          <p>Gizlilik politikası, KVKK aydınlatma metni ve kullanım koşullarının güncel tam metinleri web sitemizde.</p>
          <a class="button ghost" href="${PRIVACY_URL}" target="_blank" rel="noopener">Gizlilik Politikası ve KVKK ↗</a>
          <a class="button ghost" href="${TERMS_URL}" target="_blank" rel="noopener">Kullanım Koşulları ↗</a>
        </section>

        <p class="about-version">Moda Gir · Sürüm ${APP_VERSION}</p>
      </div>`,

    mount(root, app) {
      root.querySelector("[data-back]").addEventListener("click", event => {
        event.preventDefault();
        if (history.length > 1) history.back();
        else app.navigate("/");
      });
    },
  };
}
