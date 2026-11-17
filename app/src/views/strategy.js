import { html } from "../html.js";
import { CATEGORIES, STEPS, bySlug, paragraphs } from "../content.js";
import { getState, markDone, toggleFavorite, visit } from "../store.js";
import { currentSession, finishSession, startSession } from "../timer.js";
import { haptic, saveCalendarEvent } from "../device.js";
import { notFoundView } from "./not-found.js";

const stepHref = (slug, number) => `#/strateji/${slug}/${number}`;

function defaultStart(action) {
  const date = new Date();
  date.setDate(date.getDate() + action.dayOffset);
  const [hours, minutes] = action.time.split(":").map(Number);
  date.setHours(hours, minutes, 0, 0);
  const pad = value => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(hours)}:${pad(minutes)}`;
}

function actionCard(item, action, index, state) {
  if (action.type === "focus") {
    const hints = [action.keepAwake && "Ekran açık kalır", action.silence && "Bildirimleri sessize almanı hatırlatır"];
    return html`
      <button type="button" class="action-card action-focus" data-focus="${index}">
        <span class="action-icon" aria-hidden="true">▶</span>
        <span><strong>${action.label}</strong><small>${hints.filter(Boolean).join(" · ")}</small></span>
      </button>`;
  }
  if (action.type === "calendar") {
    return html`
      <form class="action-card action-calendar" data-calendar="${index}">
        <strong>${action.label}</strong>
        <small>${action.minutes} dakikalık “${action.title}” etkinliği</small>
        <label class="field">Ne zaman?
          <input type="datetime-local" name="start" value="${defaultStart(action)}" required>
        </label>
        <button class="button primary" type="submit">Takvim dosyasını oluştur</button>
      </form>`;
  }
  const answered = action.prompts.filter(prompt => state.notes[item.id]?.[prompt]).length;
  return html`
    <a class="action-card action-reflect" href="#/strateji/${item.slug}/kart">
      <span class="action-icon" aria-hidden="true">✎</span>
      <span><strong>${action.label}</strong><small>${answered} / ${action.prompts.length} soru yanıtlandı</small></span>
    </a>`;
}

export function strategyView(slug, number) {
  const item = bySlug.get(slug);
  if (!item) return notFoundView();
  visit(item.id, number);

  const state = getState();
  const progress = state.progress[item.id];
  const step = STEPS[number - 1];
  const content = item.steps[step.key];
  const favorite = state.favorites.includes(item.id);
  const previous = STEPS[number - 2];
  const next = STEPS[number];

  return {
    immersive: true,
    html: html`
      <header class="topbar">
        <a class="icon-button" href="#/" aria-label="Kütüphaneye dön">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
        </a>
        <p class="topbar-title">${item.title}</p>
        <button type="button" class="icon-button" data-favorite aria-pressed="${favorite}"
          aria-label="${favorite ? "Kaydedilenlerden çıkar" : "Kaydet"}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>
        </button>
      </header>

      <nav class="stepper" aria-label="Strateji adımları">
        <ol>
          ${STEPS.map((s, i) => html`
            <li>
              <a href="${stepHref(slug, i + 1)}" data-replace class="${i < progress.step ? "visited" : ""}"
                ${i + 1 === number ? html`aria-current="step"` : ""}>
                <span class="num">${s.num}</span><span class="name">${s.name}</span>
              </a>
            </li>`)}
        </ol>
      </nav>

      <article class="step-pane" data-scroll data-swipe>
        ${number === 1 ? html`
          <header class="strategy-head">
            ${item.coverUrl ? html`<img class="strategy-cover" src="${item.coverUrl}" alt="${item.cover.alt}">` : ""}
            <p class="label">${CATEGORIES[item.category]} · ${item.minutes} dk okuma</p>
            <h1 tabindex="-1" data-autofocus>${item.title}</h1>
            <p class="summary">${item.summary}</p>
            ${item.person ? html`<p class="person">Kaynak kişi · ${item.person}</p>` : ""}
          </header>` : ""}

        <p class="step-eyebrow" data-step="${step.key}">${step.num} · ${step.name}</p>
        <h2 tabindex="-1" ${number === 1 ? "" : html`data-autofocus`}>${content.title}</h2>
        <div class="prose">${paragraphs(content.body).map(p => html`<p>${p}</p>`)}</div>

        ${step.key === "try" && content.actions.length ? html`
          <div class="try-actions">${content.actions.map((a, i) => actionCard(item, a, i, state))}</div>` : ""}

        ${step.key === "try" && item.source ? html`
          <aside class="source">
            <p class="label">Kaynak</p>
            ${item.source.note ? html`<p>${item.source.note}</p>` : ""}
            ${item.source.url ? html`<a href="${item.source.url}" target="_blank" rel="noopener">Kaynağı aç ↗</a>` : ""}
          </aside>` : ""}
        ${item.sample ? html`<p class="sample-note">Örnek içerik</p>` : ""}
      </article>

      <footer class="stepbar">
        ${previous
          ? html`<a class="button ghost" href="${stepHref(slug, number - 1)}" data-replace><span aria-hidden="true">←</span> ${previous.short ?? previous.name}</a>`
          : html`<span></span>`}
        ${next
          ? html`<a class="button primary" href="${stepHref(slug, number + 1)}" data-replace>${next.short ?? next.name} <span aria-hidden="true">→</span></a>`
          : html`<button type="button" class="button primary" data-done aria-pressed="${Boolean(progress.done)}">
              ${progress.done ? "Denendi ✓" : "Denedim"}</button>`}
      </footer>`,

    mount(root, app) {
      const actions = item.steps.try.actions;

      root.querySelector("[data-favorite]").addEventListener("click", () => {
        toggleFavorite(item.id);
        haptic();
        app.render({ keepScroll: true });
      });

      root.querySelector("[data-done]")?.addEventListener("click", () => {
        markDone(item.id, !progress.done);
        if (!progress.done) haptic("success");
        app.render({ keepScroll: true });
      });

      root.querySelectorAll("[data-focus]").forEach(button => button.addEventListener("click", () => {
        const action = actions[Number(button.dataset.focus)];
        if (currentSession()) {
          if (!confirm("Süren bir odak oturumu var. Onu bitirip yenisini başlatmak ister misin?")) return;
          finishSession(false);
        }
        startSession({ minutes: action.minutes, strategyId: item.id, silence: action.silence, keepAwake: action.keepAwake });
        haptic();
        app.navigate("/odak");
      }));

      root.querySelectorAll("[data-calendar]").forEach(form => form.addEventListener("submit", event => {
        event.preventDefault();
        const action = actions[Number(form.dataset.calendar)];
        const start = new Date(form.elements.start.value);
        if (Number.isNaN(start.getTime())) return;
        saveCalendarEvent({ title: action.title, description: `Moda Gir · ${item.title}`, start, minutes: action.minutes })
          .then(() => haptic("success"))
          .catch(() => {}); // Share sheet dismissed: nothing to do.
      }));

      // Horizontal swipe moves between steps, like paging through cards.
      const pane = root.querySelector("[data-swipe]");
      let start = null;
      pane.addEventListener("touchstart", event => {
        start = event.target.closest("input, textarea, form, a, button") ? null
          : { x: event.touches[0].clientX, y: event.touches[0].clientY };
      }, { passive: true });
      pane.addEventListener("touchend", event => {
        if (!start) return;
        const dx = event.changedTouches[0].clientX - start.x;
        const dy = event.changedTouches[0].clientY - start.y;
        start = null;
        if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
        const target = number + (dx < 0 ? 1 : -1);
        if (target >= 1 && target <= 4) app.navigate(`/strateji/${slug}/${target}`, { replace: true });
      }, { passive: true });
    },
  };
}
