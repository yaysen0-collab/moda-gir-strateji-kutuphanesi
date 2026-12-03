// Reading screen for one original article. Same calm reading layout as a strategy;
// an optional "try" block ends it with a lime "Dene" card that starts a focus session,
// otherwise a linked strategy's fixed bottom button leads straight to "04 Dene".
import { html } from "../html.js";
import { t } from "../i18n.js";
import { ARTICLE_KINDS, articleBySlug, bySlug, paragraphs } from "../content.js";
import { accentStyle, icon, safeLink } from "../art.js";
import { getState } from "../store.js";
import { currentSession, finishSession, startSession } from "../timer.js";
import { haptic, platform } from "../device.js";
import { appCtaBar, appTryCard, webShowcase } from "../web-funnel.js";
import { notFoundView } from "./not-found.js";

/** Same wording as a strategy's focus button: whether the phone will also be silenced. */
function focusMeta(action) {
  const silences = action.silence && platform === "ios" && getState().settings.iosShortcut;
  return silences ? t("{n} dk · Rahatsız Etme açılır", { n: action.minutes }) : t("{n} dakikalık odak", { n: action.minutes });
}

export function articleView(slug) {
  const item = articleBySlug.get(slug);
  if (!item) return notFoundView();
  const tryStep = item.try ?? null;
  const focus = tryStep?.actions.find(a => a.type === "focus") ?? null;
  const related = !focus && item.relatedStrategy ? bySlug.get(item.relatedStrategy) : null;

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="reader" data-kind="${item.kind}">
        <header class="topbar reader-bar">
          <a class="icon-button" href="#/" data-replace aria-label="${t("Ana sayfaya dön")}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
          </a>
          <p class="topbar-title">${ARTICLE_KINDS[item.kind]}</p>
          <span class="icon-button" aria-hidden="true"></span>
        </header>

        <div class="reader-scroll" data-scroll>
          <header class="reader-hero article-hero ${item.accentColor ? "accent-cover" : ""}" style="${item.accentColor ? accentStyle(item) : ""}">
            <span class="hero-icon">${icon(item.kind)}</span>
            <p class="issue">${ARTICLE_KINDS[item.kind]} · ${t("{n} dk okuma", { n: item.minutes })}</p>
            <h1 tabindex="-1" data-autofocus>${item.title}</h1>
            <p class="summary">${item.summary}</p>
            ${item.person ? html`<p class="person">${item.person}</p>` : ""}
          </header>

          <article class="article-body">
            ${item.sections.map((section, i) => html`
              <section class="article-section">
                <h2>${section.heading}</h2>
                <div class="prose">${paragraphs(section.body).map(p => html`<p>${p}</p>`)}</div>
              </section>`)}
            ${focus ? html`
              <section class="flow-card flow-try" id="dene">
                <p class="flow-label">${t("Dene")}</p>
                <h2>${tryStep.title}</h2>
                <div class="prose">${paragraphs(tryStep.body).map(p => html`<p>${p}</p>`)}</div>
                ${webShowcase ? appTryCard({ title: t("Bu Ritüeli Moda Gir Uygulamasında Dene") }) : html`
                  <button type="button" class="try-option try-focus" data-focus-start>
                    <span class="try-focus-play" aria-hidden="true">▶</span>
                    <span><strong>${focus.label}</strong><small>${focusMeta(focus)}</small></span>
                  </button>`}
              </section>` : ""}
          </article>

          ${item.source ? html`
            <aside class="source">
              <p class="label">${t("Kaynak")}</p>
              ${item.source.note ? html`<p>${item.source.note}</p>` : ""}
              ${safeLink(item.source.url) ? html`<a href="${safeLink(item.source.url)}" target="_blank" rel="noopener">${t("Kaynağı aç ↗")}</a>` : ""}
            </aside>` : ""}
        </div>

        ${focus && webShowcase ? appCtaBar(t("Bu ritüeli Moda Gir iOS uygulamasında başlat")) : ""}
        ${focus && !webShowcase ? html`
          <footer class="cta-bar">
            <button type="button" class="cta" data-focus-start>
              <span class="tape-play" aria-hidden="true">▶</span>
              <span class="cta-text"><strong><span class="cta-step">${t("Dene —")}</span> ${t("Odaklanmaya başla")}</strong><small>${focusMeta(focus)}</small></span>
            </button>
          </footer>` : ""}
        ${related ? html`
          <footer class="cta-bar">
            <a class="cta" href="#/strateji/${related.slug}">
              <span class="tape-play" aria-hidden="true">▶</span>
              <span class="cta-text"><strong><span class="cta-step">${t("Dene —")}</span> ${related.title}</strong><small>${t("İlgili strateji · 4 adımda uygula")}</small></span>
            </a>
          </footer>` : ""}
      </div>`,

    mount(root, app) {
      if (!focus || webShowcase) return;
      const startFocus = () => {
        if (currentSession()) {
          if (!confirm(t("Süren bir odak oturumu var. Onu bitirip yenisini başlatmak ister misin?"))) return;
          finishSession(false);
        }
        startSession({ minutes: focus.minutes, articleSlug: item.slug, silence: focus.silence, keepAwake: focus.keepAwake });
        haptic();
        app.navigate("/odak");
      };
      root.querySelectorAll("[data-focus-start]").forEach(button => button.addEventListener("click", startFocus));
    },
  };
}
