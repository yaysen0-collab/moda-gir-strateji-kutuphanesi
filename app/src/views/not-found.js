import { html } from "../html.js";
import { t } from "../i18n.js";

export function notFoundView() {
  return {
    tab: "stratejiler",
    html: html`
      <div class="screen" data-scroll>
        <section class="intro">
          <h1 tabindex="-1" data-autofocus>${t("Page not found.")}</h1>
          <p>${t("The page you're looking for may have been removed or moved.")}</p>
        </section>
        <a class="button primary" href="#/">${t("Back to Library")}</a>
        <a class="button ghost" href="#/hakkinda">${t("About & Support")}</a>
      </div>`,
  };
}
