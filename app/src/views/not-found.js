import { html } from "../html.js";

export function notFoundView() {
  return {
    tab: "stratejiler",
    html: html`
      <div class="screen" data-scroll>
        <section class="intro">
          <h1 tabindex="-1" data-autofocus>Bu sayfa bulunamadı.</h1>
          <p>Strateji kaldırılmış ya da adresi değişmiş olabilir.</p>
        </section>
        <a class="button primary" href="#/">Kütüphaneye dön</a>
      </div>`,
  };
}
