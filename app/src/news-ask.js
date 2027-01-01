// The one-time question "shall we tell you when … arrives?" on the Strategies and Magazine tabs (news.js).
import { html } from "./html.js";
import { t } from "./i18n.js";
import { icon } from "./art.js";
import { haptic } from "./device.js";
import { dontAskNews, NEWS_TEXT, shouldAskNews, turnNewsOn } from "./news.js";

/** `kind`: "news" (strategies) | "issues" (the magazine). Empty once answered. */
export const newsAsk = kind => (shouldAskNews(kind) ? html`
  <aside class="news-ask" data-news-ask="${kind}">
    ${icon("bell", "news-ask-icon")}
    <p data-news-text role="status">${NEWS_TEXT[kind].ask}</p>
    <button type="button" class="button primary" data-news-yes>${t("Notify me")}</button>
    <button type="button" class="news-ask-x" data-news-no aria-label="${t("Don't show again")}">×</button>
  </aside>` : "");

export function connectNewsAsk(root) {
  const card = root.querySelector("[data-news-ask]");
  if (!card) return;
  const kind = card.dataset.newsAsk;
  card.querySelector("[data-news-no]").addEventListener("click", () => { dontAskNews(kind); card.remove(); });
  card.querySelector("[data-news-yes]").addEventListener("click", async event => {
    event.target.disabled = true;
    const result = await turnNewsOn(kind);
    dontAskNews(kind);
    card.querySelector("[data-news-yes]").remove();
    card.querySelector("[data-news-text]").textContent = NEWS_TEXT[kind][result] ?? NEWS_TEXT[kind].error;
    if (result === "on") haptic("success");
  });
}
