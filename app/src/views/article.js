// Reading screen for one original article. Same calm reading layout as a strategy;
// an optional "try" block ends it with a lime "Dene" card that starts a focus session
// or the tapping exercise (views/beat.js),
// otherwise a linked strategy's fixed bottom button leads straight to "04 Dene".
import { html } from "../html.js";
import { saveButton } from "../saved.js";
import { endRunningSession } from "../ask.js";
import { t } from "../i18n.js";
import { articleBySlug, bySlug, paragraphs } from "../content.js";
import { accentStyle, coverMedia, icon, safeLink } from "../art.js";
import { getState } from "../store.js";
import { startSession } from "../timer.js";
import { hasPlaces } from "../places.js";
import { haptic, platform } from "../device.js";
import { prepareAudio } from "../tactile-beat.js";
import { appCtaBar, appTryCard, webShowcase } from "../web-funnel.js";
import { notFoundView } from "./not-found.js";
import { detailBar } from "../navbar.js";

// A paragraph that opens with a quotation mark is someone's own words: shown as a pull-quote.
const QUOTE = /^\s*[“"‘«]/;

/** Same wording as a strategy's focus button: whether the phone will also be silenced. */
function focusMeta(action) {
  const silences = action.silence && platform === "ios" && getState().settings.iosShortcut;
  return silences ? t("{n} min · turns on Do Not Disturb", { n: action.minutes }) : t("{n}-minute focus", { n: action.minutes });
}

export function articleView(slug) {
  const item = articleBySlug.get(slug);
  if (!item) return notFoundView();
  const tryStep = item.try ?? null;
  const focus = tryStep?.actions.find(a => a.type === "focus") ?? null;
  const beat = tryStep?.actions.find(a => a.type === "tactile-beat") ?? null;
  const action = focus ?? beat;
  // Card button, then the fixed bottom button.
  const start = focus ? { label: t("Start focusing"), meta: focusMeta(focus), shortMeta: focusMeta(focus) }
    : beat ? { label: t("Start the rhythm exercise"), meta: t("45 sec · full screen · sound on or headphones"), shortMeta: t("45 sec · sound on") }
    : null;
  const related = !action && item.relatedStrategy ? bySlug.get(item.relatedStrategy) : null;

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="reader reader-article">
        ${detailBar({ fallback: "/icerikler", title: item.title, dark: true, overlay: true, side: saveButton("article", item.id) })}

        <div class="reader-scroll" data-scroll>
          <header class="reader-hero article-hero story-hero${item.coverUrl ? " has-photo" : ""}" style="${accentStyle(item)}">
            ${coverMedia(item, "hero")}
            <div class="story-hero-text">
              <p class="hero-badges">
                <span class="read-badge">${icon("clock", "read-badge-icon")}${t("{n} min read", { n: item.minutes })}</span>
              </p>
              <h1 tabindex="-1" data-autofocus>${item.title}</h1>
              <p class="summary">${item.summary}</p>
              ${item.person ? html`
                <p class="read-person on-dark"><b>${item.person}</b>${item.role ? html`<small>${item.role}</small>` : ""}</p>` : ""}
            </div>
          </header>

          <article class="article-body paper-sheet" style="${accentStyle(item)}">
            ${item.sections.map((section, i) => html`
              <section class="article-section">
                <p class="section-no" aria-hidden="true">${String(i + 1).padStart(2, "0")}</p>
                <h2>${section.heading}</h2>
                <div class="prose">${paragraphs(section.body).map(p => QUOTE.test(p)
                  ? html`<blockquote class="pull-quote"><p>${p}</p></blockquote>`
                  : html`<p>${p}</p>`)}</div>
              </section>`)}
            ${action ? html`
              <section class="flow-card flow-try" id="dene">
                <p class="flow-label">${t("Try")}</p>
                <h2>${tryStep.title}</h2>
                <div class="prose">${paragraphs(tryStep.body).map(p => html`<p>${p}</p>`)}</div>
                ${webShowcase ? appTryCard({ title: t("Try This Ritual in the Taped In App") }) : html`
                  <button type="button" class="try-option try-focus${beat ? " try-beat" : ""}" data-try-start>
                    <span class="try-focus-play" aria-hidden="true">▶</span>
                    <span><strong>${action.label}</strong><small>${start.meta}</small></span>
                  </button>`}
              </section>` : ""}
          </article>

          ${item.source ? html`
            <aside class="source">
              <p class="label">${t("Source")}</p>
              ${item.source.note ? html`<p>${item.source.note}</p>` : ""}
              ${safeLink(item.source.url) ? html`<a href="${safeLink(item.source.url)}" target="_blank" rel="noopener">${t("Open the Source ↗")}</a>` : ""}
            </aside>` : ""}
        </div>

        ${action && webShowcase ? appCtaBar(t("Start this ritual in the Taped In iOS app")) : ""}
        ${action && !webShowcase ? html`
          <footer class="cta-bar">
            <button type="button" class="cta" data-try-start>
              <span class="tape-play" aria-hidden="true">▶</span>
              <span class="cta-text"><strong><span class="cta-step">${t("Try —")}</span> ${start.label}</strong><small>${start.shortMeta}</small></span>
            </button>
          </footer>` : ""}
        ${related ? html`
          <footer class="cta-bar">
            <a class="cta" href="#/strateji/${related.slug}">
              <span class="tape-play" aria-hidden="true">▶</span>
              <span class="cta-text"><strong><span class="cta-step">${t("Try —")}</span> ${related.title}</strong><small>${t("Related strategy · put it to work in 4 steps")}</small></span>
            </a>
          </footer>` : ""}
      </div>`,

    mount(root, app) {
      if (!action || webShowcase) return;
      // The sound is unlocked by this very tap.
      const startBeat = () => { haptic(); prepareAudio(); app.navigate(`/ritim/${item.slug}`); };
      const startFocus = async () => {
        if (hasPlaces(item)) { haptic(); app.navigate(`/kose/${item.slug}`); return; } // pick a place first (corner.js)
        if (!await endRunningSession()) return;
        startSession({ minutes: focus.minutes, articleSlug: item.slug, silence: focus.silence, keepAwake: focus.keepAwake });
        haptic();
        app.navigate("/odak");
      };
      root.querySelectorAll("[data-try-start]").forEach(button => button.addEventListener("click", focus ? startFocus : startBeat));
    },
  };
}
