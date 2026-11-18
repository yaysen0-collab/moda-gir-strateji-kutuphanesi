// Reading screen for one original article. Same calm reading layout as a strategy;
// if it links to a strategy, the fixed bottom button leads straight to "04 Dene".
import { html } from "../html.js";
import { ARTICLE_KINDS, articleBySlug, bySlug, paragraphs } from "../content.js";
import { accentStyle, icon } from "../art.js";
import { notFoundView } from "./not-found.js";

export function articleView(slug) {
  const item = articleBySlug.get(slug);
  if (!item) return notFoundView();
  const related = item.relatedStrategy ? bySlug.get(item.relatedStrategy) : null;

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="reader" data-kind="${item.kind}">
        <header class="topbar reader-bar">
          <a class="icon-button" href="#/icerikler" aria-label="Özgün içeriklere dön">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
          </a>
          <p class="topbar-title">${ARTICLE_KINDS[item.kind]}</p>
          <span class="icon-button" aria-hidden="true"></span>
        </header>

        <div class="reader-scroll" data-scroll>
          <header class="reader-hero article-hero ${item.accentColor ? "accent-cover" : ""}" style="${item.accentColor ? accentStyle(item) : ""}">
            <span class="hero-icon">${icon(item.kind)}</span>
            <p class="issue">${ARTICLE_KINDS[item.kind]} · ${item.minutes} dk okuma</p>
            <h1 tabindex="-1" data-autofocus>${item.title}</h1>
            <p class="summary">${item.summary}</p>
            ${item.person ? html`<p class="person">${item.person}</p>` : ""}
          </header>

          <article class="article-body">
            ${item.sections.map((section, i) => html`
              <section class="article-section">
                <p class="flow-label"><span>${String(i + 1).padStart(2, "0")}</span></p>
                <h2>${section.heading}</h2>
                <div class="prose">${paragraphs(section.body).map(p => html`<p>${p}</p>`)}</div>
              </section>`)}
          </article>

          ${item.source ? html`
            <aside class="source">
              <p class="label">Kaynak</p>
              ${item.source.note ? html`<p>${item.source.note}</p>` : ""}
              ${item.source.url ? html`<a href="${item.source.url}" target="_blank" rel="noopener">Kaynağı aç ↗</a>` : ""}
            </aside>` : ""}
        </div>

        ${related ? html`
          <footer class="cta-bar">
            <a class="cta" href="#/strateji/${related.slug}">
              <span class="tape-play" aria-hidden="true">▶</span>
              <span class="cta-text"><strong><span class="cta-step">Dene —</span> ${related.title}</strong><small>İlgili strateji · 4 adımda uygula</small></span>
            </a>
          </footer>` : ""}
      </div>`,
  };
}
