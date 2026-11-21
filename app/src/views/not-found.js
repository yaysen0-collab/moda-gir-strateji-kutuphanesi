import { html } from "../html.js";

export function notFoundView() {
  return {
    tab: "stratejiler",
    html: html`
      <div class="screen" data-scroll>
        <section class="intro">
          <h1 tabindex="-1" data-autofocus>Bu sayfa bulunamadı.</h1>
          <p>Aradığın sayfa kaldırılmış ya da adresi değişmiş olabilir.</p>
        </section>
        <a class="button primary" href="#/">Kütüphaneye dön</a>
        <a class="button ghost" href="#/hakkinda">Hakkında & Destek</a>
      </div>`,
  };
}
