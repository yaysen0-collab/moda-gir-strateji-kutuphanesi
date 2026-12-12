// Reading screen for one original article. Same calm reading layout as a strategy;
// an optional "try" block ends it with a lime "Dene" card that starts a focus session
// or the tapping exercise (views/beat.js),
// otherwise a linked strategy's fixed bottom button leads straight to "04 Dene".
import { html } from "../html.js";
import { ask } from "../ask.js";
import { t } from "../i18n.js";
import { articleBySlug, bySlug, paragraphs } from "../content.js";
import { accentStyle, coverMedia, icon, safeLink } from "../art.js";
import { getState } from "../store.js";
import { currentSession, finishSession, startSession } from "../timer.js";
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
  return silences ? t("{n} dk · Rahatsız Etme açılır", { n: action.minutes }) : t("{n} dakikalık odak", { n: action.minutes });
}

export function articleView(slug) {
  const item = articleBySlug.get(slug);
  if (!item) return notFoundView();
  const tryStep = item.try ?? null;
  const focus = tryStep?.actions.find(a => a.type === "focus") ?? null;
  const beat = tryStep?.actions.find(a => a.type === "tactile-beat") ?? null;
  const action = focus ?? beat;
  // Card button, then the fixed bottom button.
  const start = focus ? { label: t("Odaklanmaya başla"), meta: focusMeta(focus), shortMeta: focusMeta(focus) }
    : beat ? { label: t("Ritim egzersizini başlat"), meta: t("45 sn · tam ekran · sesini aç ya da kulaklık tak"), shortMeta: t("45 sn · sesini aç") }
    : null;
  const related = !action && item.relatedStrategy ? bySlug.get(item.relatedStrategy) : null;

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="reader reader-article">
        ${detailBar({ fallback: "/icerikler", title: item.title, dark: true, overlay: true })}

        <div class="reader-scroll" data-scroll>
          <header class="reader-hero article-hero story-hero${item.coverUrl ? " has-photo" : ""}" style="${accentStyle(item)}">
            ${coverMedia(item, "hero")}
            <div class="story-hero-text">
              <p class="hero-badges">
                <span class="read-badge">${icon("clock", "read-badge-icon")}${t("{n} dk okuma", { n: item.minutes })}</span>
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
                <p class="flow-label">${t("Dene")}</p>
                <h2>${tryStep.title}</h2>
                <div class="prose">${paragraphs(tryStep.body).map(p => html`<p>${p}</p>`)}</div>
                ${webShowcase ? appTryCard({ title: t("Bu Ritüeli Moda Gir Uygulamasında Dene") }) : html`
                  <button type="button" class="try-option try-focus${beat ? " try-beat" : ""}" data-try-start>
                    <span class="try-focus-play" aria-hidden="true">▶</span>
                    <span><strong>${action.label}</strong><small>${start.meta}</small></span>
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

        ${action && webShowcase ? appCtaBar(t("Bu ritüeli Moda Gir iOS uygulamasında başlat")) : ""}
        ${action && !webShowcase ? html`
          <footer class="cta-bar">
            <button type="button" class="cta" data-try-start>
              <span class="tape-play" aria-hidden="true">▶</span>
              <span class="cta-text"><strong><span class="cta-step">${t("Dene —")}</span> ${start.label}</strong><small>${start.shortMeta}</small></span>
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
      if (!action || webShowcase) return;
      // The sound is unlocked by this very tap.
      const startBeat = () => { haptic(); prepareAudio(); app.navigate(`/ritim/${item.slug}`); };
      const startFocus = async () => {
        if (currentSession()) {
          const replace = await ask({
            title: t("Süren bir odak oturumu var. Onu bitirip yenisini başlatmak ister misin?"),
            yes: t("Bitir ve yenisini başlat"),
            no: t("Vazgeç"),
          });
          if (!replace) return;
          finishSession(false);
        }
        startSession({ minutes: focus.minutes, articleSlug: item.slug, silence: focus.silence, keepAwake: focus.keepAwake });
        haptic();
        app.navigate("/odak");
      };
      root.querySelectorAll("[data-try-start]").forEach(button => button.addEventListener("click", focus ? startFocus : startBeat));
    },
  };
}
