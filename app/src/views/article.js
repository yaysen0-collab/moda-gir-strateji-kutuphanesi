// Reading screen for one original article. Same calm reading layout as a strategy;
// an optional "try" block ends it with a lime "Dene" card that starts a focus session
// or the tapping exercise (views/beat.js),
// otherwise a linked strategy's fixed bottom button leads straight to "04 Dene".
import { html, raw } from "../html.js";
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
import { pauseReading, readAloud, resumeReading, stopReading } from "../read-aloud.js";
import { notFoundView } from "./not-found.js";
import { detailBar } from "../navbar.js";

// A paragraph that opens with a quotation mark is someone's own words: shown as a pull-quote.
const QUOTE = /^\s*[“"‘«]/;

/** What is read aloud, in order; each one is an element marked data-part on the page. */
const spokenParts = item => [
  [item.title, item.person].filter(Boolean).join(". "),
  item.summary,
  ...item.sections.flatMap(section => [section.heading, ...paragraphs(section.body)]),
  ...(item.try ? [item.try.title, ...paragraphs(item.try.body)] : []),
].filter(Boolean);

const PAUSE = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13M16 5.5v13"/></svg>');
const PLAY = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>');
const CLOSE = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>');

/** The "Listen" button and the player over the bottom button. Returns a cleanup function. */
function connectListen(root, item) {
  const open = root.querySelector("[data-listen]");
  const bar = root.querySelector("[data-listen-bar]");
  if (!open || !bar) return null;
  const toggle = bar.querySelector("[data-listen-toggle]");
  const place = bar.querySelector("[data-listen-place]");
  const parts = spokenParts(item);
  const marks = [...root.querySelectorAll("[data-part]")];
  const scroller = root.querySelector("[data-scroll]");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let state = "off";
  let shown = -1;
  let touchedAt = 0; // the page follows the voice, unless the reader has just scrolled by hand
  const touched = () => { touchedAt = Date.now(); };
  scroller.addEventListener("touchmove", touched, { passive: true });
  scroller.addEventListener("wheel", touched, { passive: true });

  const show = now => {
    state = now.state;
    bar.hidden = state === "off";
    open.setAttribute("aria-pressed", String(state !== "off"));
    toggle.innerHTML = String(state === "playing" ? PAUSE : PLAY);
    toggle.setAttribute("aria-label", state === "playing" ? t("Pause") : t("Resume"));
    place.textContent = state === "paused" ? t("Paused") : `${now.part + 1} / ${parts.length}`;
    const current = state === "off" ? -1 : now.part;
    if (current === shown) return;
    shown = current;
    marks.forEach((el, i) => el.classList.toggle("is-spoken", i === current));
    if (current > 1 && Date.now() - touchedAt > 6000) marks[current]?.scrollIntoView({ block: "center", behavior: reduce.matches ? "auto" : "smooth" });
  };
  const start = async () => {
    haptic();
    if (!await readAloud({ title: item.title, parts, onChange: show })) {
      bar.hidden = false;
      place.textContent = t("Couldn't read it aloud on this phone.");
    }
  };
  const flip = () => (state === "playing" ? pauseReading() : state === "paused" ? resumeReading() : start());
  open.addEventListener("click", flip);
  toggle.addEventListener("click", flip);
  bar.querySelector("[data-listen-stop]").addEventListener("click", () => { bar.hidden = true; stopReading(); });
  return stopReading;
}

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
                ${webShowcase ? "" : html`<button type="button" class="listen-button" data-listen aria-pressed="false">${icon("listen", "read-badge-icon")}${t("Listen")}</button>`}
              </p>
              <h1 tabindex="-1" data-autofocus data-part>${item.title}</h1>
              <p class="summary" data-part>${item.summary}</p>
              ${item.person ? html`
                <p class="read-person on-dark"><b>${item.person}</b>${item.role ? html`<small>${item.role}</small>` : ""}</p>` : ""}
            </div>
          </header>

          <article class="article-body paper-sheet" style="${accentStyle(item)}">
            ${item.sections.map((section, i) => html`
              <section class="article-section">
                <p class="section-no" aria-hidden="true">${String(i + 1).padStart(2, "0")}</p>
                <h2 data-part>${section.heading}</h2>
                <div class="prose">${paragraphs(section.body).map(p => QUOTE.test(p)
                  ? html`<blockquote class="pull-quote" data-part><p>${p}</p></blockquote>`
                  : html`<p data-part>${p}</p>`)}</div>
              </section>`)}
            ${action ? html`
              <section class="flow-card flow-try" id="dene">
                <p class="flow-label">${t("Try")}</p>
                <h2 data-part>${tryStep.title}</h2>
                <div class="prose">${paragraphs(tryStep.body).map(p => html`<p data-part>${p}</p>`)}</div>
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

        ${webShowcase ? "" : html`
          <div class="listen-bar" role="group" aria-label="${t("Listen")}" data-listen-bar hidden>
            <button type="button" data-listen-toggle aria-label="${t("Pause")}">${PAUSE}</button>
            <p><b>${item.title}</b><small data-listen-place role="status"></small></p>
            <button type="button" data-listen-stop aria-label="${t("Stop listening")}">${CLOSE}</button>
          </div>`}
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
      const stopListening = connectListen(root, item);
      if (!action || webShowcase) return stopListening;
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
      return stopListening;
    },
  };
}
