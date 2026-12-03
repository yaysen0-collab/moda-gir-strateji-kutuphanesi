import { html } from "../html.js";
import { t } from "../i18n.js";

export function notFoundView() {
  return {
    tab: "stratejiler",
    html: html`
      <div class="screen" data-scroll>
        <section class="intro">
          <h1 tabindex="-1" data-autofocus>${t("Bu sayfa bulunamadı.")}</h1>
          <p>${t("Aradığın sayfa kaldırılmış ya da adresi değişmiş olabilir.")}</p>
        </section>
        <a class="button primary" href="#/">${t("Kütüphaneye dön")}</a>
        <a class="button ghost" href="#/hakkinda">${t("Hakkında & Destek")}</a>
      </div>`,
  };
}
