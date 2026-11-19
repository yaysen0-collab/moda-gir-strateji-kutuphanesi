import { html } from "../html.js";
import { CATEGORIES, STEPS, bySlug, paragraphs, strategies } from "../content.js";
import { accentStyle, cover, icon, themeOf } from "../art.js";
import { strategyNumber } from "../cards.js";
import { clearAnswers, getState, markDone, setAnswer, visit } from "../store.js";
import { currentSession, finishSession, startSession } from "../timer.js";
import { haptic, platform, saveCalendarEvent } from "../device.js";
import { deck, isAmbience, toggleAmbience } from "../cassette.js";
import { notFoundView } from "./not-found.js";

function defaultStart(action) {
  const date = new Date();
  date.setDate(date.getDate() + action.dayOffset);
  const [hours, minutes] = action.time.split(":").map(Number);
  date.setHours(hours, minutes, 0, 0);
  const pad = value => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(hours)}:${pad(minutes)}`;
}

/** Whether starting a session will try to silence the phone on this device. */
function silencesPhone(action) {
  if (!action.silence) return false;
  return platform === "android" || (platform === "ios" && getState().settings.iosShortcut);
}

/** The single primary action at the bottom of the screen ("04 Dene" in one tap). */
function primaryAction(item, state) {
  const actions = item.steps.try.actions;
  const focus = actions.find(a => a.type === "focus");
  if (focus) {
    const meta = silencesPhone(focus) ? `${focus.minutes} dk · Rahatsız Etme açılır` : `${focus.minutes} dakikalık odak`;
    return { kind: "focus", action: focus, label: "Odaklanmaya başla", meta };
  }
  if (actions.some(a => a.type === "calendar")) return { kind: "calendar", label: "Takvime ekle", meta: "Hatırlatıcı planla" };
  const done = state.progress[item.id]?.done;
  return { kind: "done", label: done ? "Denendi ✓" : "Denedim", meta: "Bugünkü adımını işaretle" };
}

function secondaryActions(item, state, primaryKind) {
  const actions = item.steps.try.actions;
  const firstCalendar = actions.findIndex(a => a.type === "calendar");
  return actions.map((action, index) => {
    if (action.type === "focus") return "";
    if (action.type === "calendar") {
      // The bottom "04 Dene" button scrolls to the first calendar form.
      return html`
        <form class="try-option try-calendar" data-calendar="${index}" ${primaryKind === "calendar" && index === firstCalendar ? html`id="dene-takvim"` : ""}>
          <strong>${action.label}</strong>
          <small>${action.minutes} dakikalık “${action.title}” etkinliği</small>
          <label class="field">Ne zaman?
            <input type="datetime-local" name="start" value="${defaultStart(action)}" required>
          </label>
          <button class="button dark" type="submit">Takvim dosyasını oluştur</button>
        </form>`;
    }
    // Writing is optional: one swipeable card per prompt, each note saved on the device per strategy.
    const answers = state.answers[item.slug] ?? [];
    const total = action.prompts.length;
    return html`
      <div class="try-option try-reflect" data-worksheet>
        <strong>Kendine sor</strong>
        <ol class="ws-deck" aria-label="Çalışma kartları">${action.prompts.map((prompt, i) => html`
          <li class="ws-card" aria-label="Kart ${i + 1} / ${total}">
            <span class="ws-count">${i + 1} / ${total}</span>
            <label for="cevap-${index}-${i}">${prompt}</label>
            <textarea id="cevap-${index}-${i}" class="note" rows="3" data-answer="${i}"
              placeholder="Buraya not alabilir veya kendi defterine yazabilirsin...">${answers[i] ?? ""}</textarea>
          </li>`)}</ol>
        <button type="button" class="worksheet-clear" data-worksheet-clear ${answers.some(Boolean) ? "" : "disabled"}>Temizle · yeni oturum</button>
      </div>`;
  });
}

export function strategyView(slug, startStep = 1) {
  const item = bySlug.get(slug);
  if (!item) return notFoundView();
  visit(item.id, 1);

  const state = getState();
  const progress = state.progress[item.id];
  const inserted = isAmbience();
  const primary = primaryAction(item, state);
  const tryStep = item.steps.try;
  const theme = themeOf(item);
  const next = strategies[(strategies.indexOf(item) + 1) % strategies.length]; // the last one leads back to the first

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="reader" data-reader>
        <header class="topbar reader-bar">
          <a class="icon-button" href="#/stratejiler" data-back aria-label="Geri dön">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
          </a>
          <div class="read-progress" aria-hidden="true">
            ${STEPS.map((s, i) => html`<i class="${i < progress.step || progress.done ? "on" : ""}" data-progress="${i + 1}"></i>`)}
          </div>
          <span class="icon-button" aria-hidden="true"></span>
        </header>

        <div class="reader-scroll" data-scroll>
          <header class="reader-hero">
            ${item.coverUrl ? html`<img class="reader-cover" src="${item.coverUrl}" alt="${item.cover.alt}">` : html`
              <div class="hero-label accent-cover" style="${accentStyle(item)}" aria-hidden="true">
                ${cover(theme, "cover-art", "xMaxYMid meet")}
                <span class="cover-cat">A · ${CATEGORIES[item.category]}</span>
                <span class="cover-no">${strategyNumber(item)}</span>
                ${item.person ? html`<span class="cover-person">${item.person}</span>` : ""}
              </div>`}
            <p class="issue">${CATEGORIES[item.category]} · ${item.minutes} dk okuma</p>
            <h1 tabindex="-1" data-autofocus>${item.title}</h1>
            <p class="summary">${item.summary}</p>
            ${item.person ? html`<p class="person">Kaynak kişi · ${item.person}</p>` : ""}
            <button type="button" class="deck-button reader-deck" data-ambience-deck data-tape-toggle
              aria-pressed="${inserted}" aria-label="Kaseti tak ya da çıkar: Moda Gir ambiyansı">
              ${deck({ state: inserted ? "playing" : "open", label: "Kaset çalar" })}
              <span class="deck-hint" data-ambience-label data-on="Kaseti çıkar" data-off="Kaseti tak">${inserted ? "Kaseti çıkar" : "Kaseti tak"}</span>
            </button>
          </header>

          <ol class="flow">
            ${STEPS.slice(0, 3).map((step, i) => html`
              <li class="flow-card" data-step="${i + 1}">
                <p class="flow-label"><span>${step.num}</span>${step.name}</p>
                <h2>${item.steps[step.key].title}</h2>
                <div class="prose">${paragraphs(item.steps[step.key].body).map(p => html`<p>${p}</p>`)}</div>
              </li>`)}
            <li class="flow-card flow-try" data-step="4" id="dene">
              <p class="flow-label"><span>04</span>Dene</p>
              <h2>${tryStep.title}</h2>
              <div class="prose">${paragraphs(tryStep.body).map(p => html`<p>${p}</p>`)}</div>
              ${secondaryActions(item, state, primary.kind)}
              ${primary.kind === "done" ? "" : html`
                <button type="button" class="done-toggle" data-done aria-pressed="${Boolean(progress.done)}">
                  ${progress.done ? "✓ Denendi" : "Denedim olarak işaretle"}
                </button>`}
            </li>
          </ol>

          ${item.source ? html`
            <aside class="source">
              <p class="label">Kaynak</p>
              ${item.source.note ? html`<p>${item.source.note}</p>` : ""}
              ${item.source.url ? html`<a href="${item.source.url}" target="_blank" rel="noopener">Kaynağı aç ↗</a>` : ""}
            </aside>` : ""}
          ${next !== item ? html`
            <a class="next-card" href="#/strateji/${next.slug}" style="${accentStyle(next)}">
              <span class="next-art accent-cover">
                ${cover(themeOf(next), "cover-art", "xMaxYMid slice")}
                <span class="cover-no">${strategyNumber(next)}</span>
              </span>
              <span class="next-body">
                <small>Sıradaki strateji</small>
                <strong>${next.title}</strong>
                <span>${CATEGORIES[next.category]} · ${next.minutes} dk okuma</span>
              </span>
              ${icon("arrow", "next-arrow")}
            </a>` : ""}
          ${item.sample ? html`<p class="sample-note">Örnek içerik</p>` : ""}
        </div>

        <footer class="cta-bar">
          <button type="button" class="cta" data-primary>
            <span class="tape-play" aria-hidden="true">▶</span>
            <span class="cta-text"><strong><span class="cta-step">04 Dene —</span> ${primary.label}</strong><small>${primary.meta}</small></span>
          </button>
        </footer>
      </div>`,

    mount(root, app) {
      const scroller = root.querySelector("[data-scroll]");
      const actions = tryStep.actions;

      // Reading progress fills in as each section comes into view; no buttons needed.
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const step = Number(entry.target.dataset.step);
          observer.unobserve(entry.target); // each section only needs to be seen once
          visit(item.id, step);
          root.querySelectorAll("[data-progress]").forEach(bar => {
            if (Number(bar.dataset.progress) <= step) bar.classList.add("on");
          });
        }
      }, { root: scroller, threshold: 0.45 });
      root.querySelectorAll(".flow-card").forEach(card => observer.observe(card));

      // Deep links (#/strateji/<slug>/4) land on that section once; the address is then
      // normalised (without a hashchange) so later in-place re-renders keep the scroll position.
      if (startStep > 1) {
        requestAnimationFrame(() => root.querySelector(`[data-step="${startStep}"]`)?.scrollIntoView({ block: "start" }));
        history.replaceState(null, "", `#/strateji/${item.slug}`);
      }

      const tapeButton = root.querySelector("[data-tape-toggle]");
      tapeButton.addEventListener("click", () => {
        toggleAmbience();
        tapeButton.setAttribute("aria-pressed", String(isAmbience()));
      });

      root.querySelector("[data-back]").addEventListener("click", event => {
        event.preventDefault();
        if (history.length > 1) history.back();
        else app.navigate("/stratejiler");
      });

      const toggleDone = () => {
        const nowDone = !getState().progress[item.id]?.done;
        markDone(item.id, nowDone);
        if (nowDone) haptic("success");
        app.render({ keepScroll: true });
      };
      root.querySelector("[data-done]")?.addEventListener("click", toggleDone);

      root.querySelector("[data-primary]").addEventListener("click", () => {
        if (primary.kind === "focus") {
          if (currentSession()) {
            if (!confirm("Süren bir odak oturumu var. Onu bitirip yenisini başlatmak ister misin?")) return;
            finishSession(false);
          }
          const { action } = primary;
          startSession({ minutes: action.minutes, strategyId: item.id, silence: action.silence, keepAwake: action.keepAwake });
          haptic();
          app.navigate("/odak");
        } else if (primary.kind === "calendar") {
          const form = root.querySelector("#dene-takvim");
          form.scrollIntoView({ block: "center", behavior: "smooth" });
          form.querySelector("input").focus({ preventScroll: true });
        } else {
          toggleDone();
        }
      });

      // Several calendar events form one plan (e.g. 90 min focus, then a 20 min break):
      // moving an earlier event moves the later ones by the same amount, keeping their gaps.
      const calendarForms = [...root.querySelectorAll("[data-calendar]")];
      const toInput = date => {
        const pad = value => String(value).padStart(2, "0");
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
      };
      calendarForms.forEach((form, position) => form.elements.start.addEventListener("change", () => {
        const start = new Date(form.elements.start.value);
        if (Number.isNaN(start.getTime())) return;
        const base = new Date(defaultStart(actions[Number(form.dataset.calendar)]));
        for (const later of calendarForms.slice(position + 1)) {
          const gap = new Date(defaultStart(actions[Number(later.dataset.calendar)])) - base;
          later.elements.start.value = toInput(new Date(start.getTime() + gap));
        }
      }));

      calendarForms.forEach(form => form.addEventListener("submit", event => {
        event.preventDefault();
        const action = actions[Number(form.dataset.calendar)];
        const start = new Date(form.elements.start.value);
        if (Number.isNaN(start.getTime())) return;
        saveCalendarEvent({ title: action.title, description: `Moda Gir · ${item.title}`, start, minutes: action.minutes })
          .then(() => haptic("success"))
          .catch(() => {}); // Share sheet dismissed: nothing to do.
      }));

      // Worksheet notes: saved as the user types, grown to fit, cleared in one tap.
      const notes = [...root.querySelectorAll("[data-answer]")];
      const clearButton = root.querySelector("[data-worksheet-clear]");
      const fit = note => {
        note.style.height = "auto";
        note.style.height = `${note.scrollHeight + 2}px`;
      };
      notes.forEach(note => {
        fit(note);
        note.addEventListener("input", () => {
          setAnswer(item.slug, Number(note.dataset.answer), note.value);
          clearButton.disabled = !notes.some(n => n.value);
          fit(note);
        });
      });
      clearButton?.addEventListener("click", () => {
        clearAnswers(item.slug);
        notes.forEach(note => { note.value = ""; fit(note); });
        root.querySelector(".ws-deck")?.scrollTo({ left: 0, behavior: "smooth" }); // a new session starts at card 1
        clearButton.disabled = true;
        haptic();
      });

      return () => observer.disconnect();
    },
  };
}
