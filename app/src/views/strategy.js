import { html } from "../html.js";
import { saveButton } from "../saved.js";
import { endRunningSession } from "../ask.js";
import { BRAND, LOCALE, t } from "../i18n.js";
import { CATEGORIES, STEPS, bySlug, paragraphs, sourceLinkLabel, strategies } from "../content.js";
import { accentStyle, cover, icon, safeLink, themeOf } from "../art.js";
import { categoryBadge } from "../cards.js";
import { clearAnswers, getState, markDone, setAnswer, visit } from "../store.js";
import { formatElapsed, startSession } from "../timer.js";
import { CalendarCancelled, googleCalendarUrl, haptic, isNative, saveCalendarEvent } from "../device.js";
import { deck, deckState, isAmbience, toggleAmbience } from "../cassette.js";
import { SHORTCUT_NAME, quickSilence, quickSilenceState, silencesSessions } from "../silence.js";
import { closeGaze, openGaze } from "../gaze.js";
import { SQUAT_FIGURE, moveMeta } from "../move.js";
import {
  AMBIENT_SOUNDS, ambientVolume, holdAmbient, isAmbientPaused, isPlaying, onAmbientChange, pauseAmbient,
  releaseAmbient, resumeAmbient, setAmbientVolume, startAmbient, stopAmbient,
} from "../ambient.js";
import { playScene, sceneVideo } from "../scenes.js";
import { AWAY_MS, closeAwayCard, closeShield, openShield, shieldOpen, showAwayCard, watchAway } from "../focus-shield.js";
import { appCtaBar, appTryCard, webShowcase } from "../web-funnel.js";
import { notFoundView } from "./not-found.js";
import { detailBar } from "../navbar.js";

// Reading rhythm inside the step cards: a paragraph that opens with a quotation mark becomes a
// pull-quote; one that opens with a short label ("The unprepared-start trap: …") becomes a key point,
// its label on a line of its own and a bar in the strategy's colour on the left.
const QUOTE = /^\s*[“"‘«]/;
const LABEL = /^([^:.!?\n]{3,48}):\s+([\s\S]+)$/;
function proseBlock(text) {
  if (QUOTE.test(text)) return html`<blockquote class="pull-quote"><p>${text}</p></blockquote>`;
  const label = LABEL.exec(text);
  return label ? html`<p class="key-point"><strong>${label[1]}</strong>${label[2]}</p>` : html`<p>${text}</p>`;
}

const BACK_TO_DESK = t("move your phone out of sight and get back to your desk.");

/** The status line under the one-tap Do Not Disturb button ("silence" action); no timer is shown. */
function silenceStatus(state) {
  switch (state) {
    case "shortcut":
    case "on":
      return html`<strong>${t("Do Not Disturb on")}</strong> — ${BACK_TO_DESK}<small>${t("It turns itself off after 3 hours.")}</small>`;
    case "already-on":
      return html`<strong>${t("Do Not Disturb on")}</strong> — ${BACK_TO_DESK}<small>${t("It was already on; we leave it as it is.")}</small>`;
    case "needs-permission":
      return html`${t("To turn it on in one tap, allow Taped In to control Do Not Disturb once.")} <a href="#/odak/sessiz">${t("Allow →")}</a>`;
    case "ios-setup":
      return html`${t("To turn it on in one tap, set up the “{name}” shortcut once.", { name: SHORTCUT_NAME })} <a href="#/odak/sessiz">${t("Set up →")}</a>
        <small>${t("For now, turn on Do Not Disturb from Control Center, then put your phone down.")}</small>`;
    case "shortcut-error":
      return html`${t("The shortcut didn't run. Turn on Do Not Disturb from Control Center, then put your phone down.")} <a href="#/odak/sessiz">${t("Check the shortcut →")}</a>`;
    case "manual":
      return html`${t("Turn on Do Not Disturb in your phone's settings, then")} ${BACK_TO_DESK}`;
    default:
      return "";
  }
}

// The "ambient" action's sound player: the strategy's own sound first, the other one a tap away.
const SOUND_TEXT = {
  rain: { name: t("Rain"), start: t("Start rain sound"), stop: t("Stop rain sound"), volume: t("Rain volume") },
  fire: { name: t("Fire"), start: t("Start fire sound"), stop: t("Stop fire sound"), volume: t("Fire volume") },
};
const SOUND_HINT = {
  rain: t("Wordless rain · masks outside noise"),
  fire: t("Crackling fireplace · calms your nervous system"),
};
// The sound picked per strategy, kept while the app is open (default: the strategy's own).
const pickedSound = new Map();
const soundOf = (item, action) => pickedSound.get(item.slug) ?? action.sound;
// "Start Fire Sound" → "Stop Fire Sound" (same style as the content's label) for the strategy's own sound.
const ambientLabel = (action, playing, sound = action.sound) => {
  if (sound !== action.sound) return playing ? SOUND_TEXT[sound].stop : SOUND_TEXT[sound].start;
  if (!playing) return action.label;
  // Same wording as the content's label: "Start Fire Sound" → "Stop …", and the same for the Turkish "Başlat" → "Durdur".
  if (/Başlat$/.test(action.label)) return action.label.replace(/Başlat$/, "Durdur");
  if (/^Start\b/.test(action.label)) return action.label.replace(/^Start\b/, "Stop");
  return SOUND_TEXT[action.sound].stop;
};
// When the sound started: the lock screen counts up from here.
let soundStartedAt = 0;

function defaultStart(action) {
  const date = new Date();
  date.setDate(date.getDate() + action.dayOffset);
  const [hours, minutes] = action.time.split(":").map(Number);
  date.setHours(hours, minutes, 0, 0);
  const pad = value => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(hours)}:${pad(minutes)}`;
}

/** The event a calendar action creates, starting at `start`. Its notes carry the strategy's
 *  "what to do" line (e.g. the If-Then trigger), so the plan is in the calendar, not only in the app. */
const calendarEvent = (item, action, start) => ({
  title: action.title,
  description: [item.steps.try.body, `${BRAND} · ${item.title}`].filter(Boolean).join("\n\n"),
  start,
  minutes: action.minutes,
});

/** "Cmt 21 Kas · 09:00–10:00": the block as the in-app confirmation shows it. */
function blockText(start, minutes) {
  const end = new Date(start.getTime() + minutes * 60_000);
  const day = start.toLocaleDateString(LOCALE, { weekday: "short", day: "numeric", month: "short" });
  const time = date => date.toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" });
  return `${day} · ${time(start)}–${time(end)}`;
}

// What the user still has to do in each hand-over (see saveCalendarEvent).
const CALENDAR_NEXT = {
  native: t("Saved to your iPhone Calendar; you'll be reminded 10 min before."),
  shared: t("Choose Calendar from the share sheet and add the event."),
  download: t("Open the downloaded calendar file to add the event to your calendar."),
};

/** Whether starting a session will try to silence the phone on this device. */
function silencesPhone(action) {
  return Boolean(action.silence) && silencesSessions();
}

function focusMeta(action) {
  return silencesPhone(action) ? t("{n} min · turns on Do Not Disturb", { n: action.minutes }) : t("{n}-minute focus", { n: action.minutes });
}

/** The single primary action at the bottom of the screen ("04 Dene" in one tap). */
function primaryAction(item, state) {
  const actions = item.steps.try.actions;
  const move = actions.find(a => a.type === "move");
  if (move) return { kind: "move", action: move, label: t("Start the movement tape"), meta: moveMeta(move) };
  const focus = actions.find(a => a.type === "focus");
  if (focus) return { kind: "focus", action: focus, label: t("Start focusing"), meta: focusMeta(focus) };
  if (actions.some(a => a.type === "silence")) return { kind: "silence", label: t("Turn on Do Not Disturb"), meta: t("No timer · put your phone down") };
  if (actions.some(a => a.type === "gaze")) return { kind: "gaze", label: t("Open the focal point"), meta: t("Full screen · 5 minutes") };
  const ambient = actions.find(a => a.type === "ambient");
  if (ambient) {
    const playing = isPlaying(item.slug);
    const text = SOUND_TEXT[soundOf(item, ambient)];
    return { kind: "ambient", action: ambient, label: playing ? text.stop : text.start, meta: t("No time limit · works offline") };
  }
  if (actions.some(a => a.type === "calendar")) return { kind: "calendar", label: t("Add to calendar"), meta: t("Schedule a reminder") };
  const done = state.progress[item.id]?.done;
  return { kind: "done", label: done ? t("Tried ✓") : t("I Tried It"), meta: t("Mark today's step") };
}

function secondaryActions(item, state, primaryKind) {
  const actions = item.steps.try.actions;
  const firstCalendar = actions.findIndex(a => a.type === "calendar");
  return actions.map((action, index) => {
    if (action.type === "focus") {
      // The same session as the bottom "04 Dene" button, offered inside the step itself.
      return html`
        <button type="button" class="try-option try-focus" data-focus-start>
          <span class="try-focus-play" aria-hidden="true">▶</span>
          <span><strong>${action.label}</strong><small>${focusMeta(action)}</small></span>
        </button>`;
    }
    if (action.type === "move") {
      // Opens the full-screen movement tape (views/move.js); a small still figure hints at it.
      return html`
        <button type="button" class="try-option try-focus try-move-open" data-move-open>
          <span class="try-focus-play" aria-hidden="true">▶</span>
          <span><strong>${action.label}</strong><small>${moveMeta(action)}</small></span>
          <span class="try-move-thumb" aria-hidden="true">${SQUAT_FIGURE}</span>
        </button>`;
    }
    if (action.type === "gaze") {
      // Full screen: a quiet lake, a still point and five minutes (gaze.js).
      return html`
        <button type="button" class="try-option try-focus try-gaze" data-gaze-open>
          <span class="try-focus-play" aria-hidden="true">${icon("odaklanma", "try-icon")}</span>
          <span><strong>${action.label}</strong><small>${t("5 minutes · look only at the center point")}</small></span>
        </button>`;
    }
    if (action.type === "silence") {
      // No timer: switch Do Not Disturb on, then the ritual is to put the phone away.
      return html`
        <button type="button" class="try-option try-focus" data-silence-start>
          <span class="try-focus-play" aria-hidden="true">${icon("moon", "try-icon")}</span>
          <span><strong>${action.label}</strong><small>${t("No timer · one tap")}</small></span>
        </button>
        <p class="try-status" role="status" data-silence-status>${silenceStatus(quickSilenceState(item.slug))}</p>`;
    }
    if (action.type === "ambient") {
      // Endless sound looped on the device (ambient.js); stops when the screen is left.
      const playing = isPlaying(item.slug);
      const sound = soundOf(item, action);
      const order = [action.sound, ...AMBIENT_SOUNDS.filter(s => s !== action.sound)];
      return html`
        <div class="try-option try-ambient" data-ambient data-sound="${sound}" data-playing="${String(playing)}">
          <button type="button" class="ambient-scene" data-ambient-lock aria-label="${t("Tape Lock Mode · full screen")}">
            ${sceneVideo(sound, "")}
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-6.5 6.5M10 20H4v-6M4 20l6.5-6.5"/></svg>
          </button>
          <button type="button" class="try-ambient-toggle" data-ambient-toggle aria-pressed="${String(playing)}">
            <span class="try-focus-play" aria-hidden="true" data-ambient-icon>${playing ? "❚❚" : "▶"}</span>
            <span class="try-ambient-text"><strong data-ambient-label>${ambientLabel(action, playing, sound)}</strong><small data-ambient-hint>${SOUND_HINT[sound]}</small></span>
            <span class="ambient-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>
          </button>
          <div class="sound-picker" role="radiogroup" aria-label="${t("Focus sound")}">${order.map(s => html`
            <button type="button" class="sound-chip" role="radio" data-sound-pick="${s}" aria-checked="${String(s === sound)}">${SOUND_TEXT[s].name}</button>`)}
          </div>
          <label class="ambient-volume"><span>${t("Volume")}</span>
            <input type="range" min="0" max="100" step="1" value="${Math.round(ambientVolume() * 100)}" data-ambient-volume aria-label="${SOUND_TEXT[sound].volume}">
          </label>
          <button type="button" class="ambient-lock" data-ambient-lock>
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>
            ${t("Tape Lock Mode · full screen")}
          </button>
        </div>`;
    }
    if (action.type === "calendar") {
      // The bottom "04 Dene" button scrolls to the first calendar form.
      return html`
        <form class="try-option try-calendar" data-calendar="${index}" ${primaryKind === "calendar" && index === firstCalendar ? html`id="dene-takvim"` : ""}>
          <strong>${action.label}</strong>
          <small>${t("{n}-minute “{title}” event", { n: action.minutes, title: action.title })}</small>
          <label class="field">${t("When?")}
            <input type="datetime-local" name="start" value="${defaultStart(action)}" required>
          </label>
          <div class="calendar-actions">
            <button class="button dark" type="submit">${isNative ? t("Add to Calendar") : t("Download for Apple / Outlook (.ics)")}</button>
            <a class="calendar-alt" data-google-calendar target="_blank" rel="noopener"
              href="${googleCalendarUrl(calendarEvent(item, action, new Date(defaultStart(action))))}">${isNative ? t("Google Calendar ↗") : t("Open in Google Calendar ↗")}</a>
          </div>
          <p class="try-status calendar-status" role="status" data-calendar-status></p>
        </form>`;
    }
    // Writing is optional: a stack of cards with one prompt in front; each note is saved on the device per strategy.
    const answers = state.answers[item.slug] ?? [];
    const total = action.prompts.length;
    return html`
      <div class="try-option try-reflect" data-worksheet style="${accentStyle(item)}">
        <strong>${t("Ask yourself")}</strong>
        <ol class="ws-stack" data-stack aria-label="${t("Worksheet cards")}">${action.prompts.map((prompt, i) => html`
          <li class="ws-card${i === 0 ? " is-front" : ""}" style="--offset:${i}" data-offset="${i}" ${i === 0 ? "" : html`inert aria-hidden="true"`}>
            <span class="ws-count">${i + 1} / ${total}</span>
            <label for="cevap-${index}-${i}">${prompt}</label>
            <textarea id="cevap-${index}-${i}" class="note" rows="3" data-answer="${i}"
              placeholder="${t("Jot a note here, or write it in your own notebook...")}">${answers[i] ?? ""}</textarea>
          </li>`)}</ol>
        ${total > 1 ? html`
          <div class="ws-dots" role="group" aria-label="${t("Choose a card")}">${action.prompts.map((_, i) => html`
            <button type="button" class="ws-dot" data-card-go="${i}" aria-label="${t("Card {n} of {total}", { n: i + 1, total })}" aria-current="${String(i === 0)}"><i></i></button>`)}
          </div>
          <p class="ws-hint" aria-hidden="true"><span class="ws-hint-arrow">←</span> ${t("Swipe left")}</p>` : ""}
        <button type="button" class="worksheet-clear" data-worksheet-clear ${answers.some(Boolean) ? "" : "disabled"}>${t("Clear · new session")}</button>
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
  const next = strategies[(strategies.indexOf(item) + 1) % strategies.length]; // the last one leads back to the first

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="reader" data-reader>
        ${detailBar({ fallback: "/", title: item.title, dark: true, side: saveButton("strategy", item.id), extra: html`
          <div class="read-progress" aria-hidden="true">
            ${STEPS.map((s, i) => html`<i class="${i < progress.step || progress.done ? "on" : ""}" data-progress="${i + 1}"></i>`)}
          </div>` })}

        <div class="reader-scroll" data-scroll>
          <header class="reader-hero strategy-hero${item.photoUrl ? " has-photo" : ""}" style="${accentStyle(item)}">
            ${item.photoUrl ? html`<img class="hero-photo" src="${item.photoUrl}" alt="" decoding="async" fetchpriority="high">` : ""}
            <p class="hero-badges">
              ${categoryBadge(item.category)}
              <span class="read-badge">${icon("clock", "read-badge-icon")}${t("{n} min read", { n: item.minutes })}</span>
            </p>
            <h1 tabindex="-1" data-autofocus>${item.title}</h1>
            <p class="summary">${item.summary}</p>
            ${item.person ? html`<p class="person">${t("Featuring")} · ${item.person}</p>` : ""}
            <div class="deck-button reader-deck" data-ambience-deck data-tape-toggle>
              ${deck({ state: inserted ? deckState() : "open", controls: true, label: t("Tape deck") })}
              <button type="button" class="deck-hint" aria-pressed="${String(inserted)}" aria-label="${t("Insert or eject the tape: Taped In ambience")}" data-ambience-label data-on="${t("Eject tape")}" data-off="${t("Insert tape")}">${inserted ? t("Eject tape") : t("Insert tape")}</button>
            </div>
          </header>

          <ol class="flow flow-sheet" style="${accentStyle(item)}">
            ${STEPS.slice(0, 3).map((step, i) => html`
              <li class="flow-card" data-step="${i + 1}">
                <p class="flow-label">${step.name}</p>
                <h2>${item.steps[step.key].title}</h2>
                <div class="prose">${paragraphs(item.steps[step.key].body).map(proseBlock)}</div>
              </li>`)}
            <li class="flow-card flow-try" data-step="4" id="dene">
              <p class="flow-label">${t("Try")}</p>
              <h2>${tryStep.title}</h2>
              <div class="prose">${paragraphs(tryStep.body).map(p => html`<p>${p}</p>`)}</div>
              ${webShowcase ? appTryCard() : secondaryActions(item, state, primary.kind)}
              ${webShowcase || primary.kind === "done" ? "" : html`
                <button type="button" class="done-toggle" data-done aria-pressed="${Boolean(progress.done)}">
                  ${progress.done ? t("✓ Tried") : t("Mark as tried")}
                </button>`}
              ${!webShowcase && progress.done ? html`<a class="done-toggle done-card-link" href="#/tamam/${item.slug}">${t("Share your card")}</a>` : ""}
            </li>
          </ol>

          ${item.source ? html`
            <aside class="source">
              <p class="label">${t("Source")}</p>
              ${item.source.note ? html`<p>${item.source.note}</p>` : ""}
              ${safeLink(item.source.url) ? html`<a class="source-link" href="${safeLink(item.source.url)}" target="_blank" rel="noopener">${sourceLinkLabel(item.source.url)}</a>` : ""}
            </aside>` : ""}
          ${next !== item ? html`
            <a class="next-card" href="#/strateji/${next.slug}" style="${accentStyle(next)}">
              <span class="next-art accent-cover${next.photoUrl ? " has-photo" : ""}">
                ${next.photoUrl ? html`<img class="tile-photo" src="${next.photoUrl}" alt="" loading="lazy" decoding="async">` : cover(themeOf(next), "cover-art", "xMaxYMid slice")}
              </span>
              <span class="next-body">
                <small>${t("Next strategy")}</small>
                <strong>${next.title}</strong>
                <span>${CATEGORIES[next.category]} · ${t("{n} min read", { n: next.minutes })}</span>
              </span>
              ${icon("arrow", "next-arrow")}
            </a>` : ""}
          ${item.sample ? html`<p class="sample-note">${t("Sample content")}</p>` : ""}
        </div>

        ${webShowcase ? appCtaBar(t("Put this strategy to work in the Taped In iOS app")) : html`
          <footer class="cta-bar">
            <button type="button" class="cta" data-primary>
              <span class="tape-play" aria-hidden="true">▶</span>
              <span class="cta-text"><strong><span class="cta-step">${t("Try —")}</span> <span data-cta-label>${primary.label}</span></strong><small>${primary.meta}</small></span>
            </button>
          </footer>`}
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

      root.querySelector("[data-tape-toggle]").addEventListener("click", toggleAmbience);

      // Done: its card, ready to share (views/done.js); back returns here.
      const showCard = () => app.navigate(`/tamam/${item.slug}`);
      const startGaze = () => {
        haptic();
        openGaze({ onDone: () => { markDone(item.id, true); showCard(); } });
      };
      const toggleDone = () => {
        const nowDone = !getState().progress[item.id]?.done;
        markDone(item.id, nowDone);
        if (!nowDone) { app.render({ keepScroll: true }); return; }
        haptic("success");
        // Leaving the screen would stop the sound; the card is then one tap away, beside "Denendi".
        if (isPlaying(item.slug)) app.render({ keepScroll: true }); else showCard();
      };
      root.querySelector("[data-done]")?.addEventListener("click", toggleDone);

      const startFocus = async () => {
        if (!await endRunningSession()) return;
        const { action } = primary;
        startSession({ minutes: action.minutes, strategyId: item.id, silence: action.silence, keepAwake: action.keepAwake });
        haptic();
        app.navigate("/odak");
      };
      root.querySelector("[data-focus-start]")?.addEventListener("click", startFocus);

      // One-tap Do Not Disturb without a timer ("silence").
      const silenceButton = root.querySelector("[data-silence-start]");
      const silenceStatusLine = root.querySelector("[data-silence-status]");
      const runSilence = async () => {
        if (!silenceButton || silenceButton.disabled) return;
        silenceButton.disabled = true;
        silenceStatusLine.textContent = t("Turning on Do Not Disturb…");
        const state = await quickSilence(item.slug);
        silenceStatusLine.innerHTML = String(silenceStatus(state));
        silenceButton.disabled = false;
        haptic(state === "shortcut" || state === "on" ? "success" : "light");
      };
      silenceButton?.addEventListener("click", runSilence);
      root.querySelector("[data-gaze-open]")?.addEventListener("click", startGaze);

      // Sound player ("ambient"): keeps playing across in-place re-renders of this screen.
      holdAmbient(item.slug);
      const ambientBox = root.querySelector("[data-ambient]");
      const ambientAction = actions.find(a => a.type === "ambient");
      const showAmbient = playing => {
        if (!ambientBox) return;
        const sound = soundOf(item, ambientAction);
        playScene(ambientBox.querySelector("[data-scene]"), playing && !isAmbientPaused() && !shieldOpen(), sound);
        ambientBox.dataset.playing = String(playing);
        ambientBox.dataset.sound = sound;
        ambientBox.querySelector("[data-ambient-toggle]").setAttribute("aria-pressed", String(playing));
        ambientBox.querySelector("[data-ambient-icon]").textContent = playing ? "❚❚" : "▶";
        ambientBox.querySelector("[data-ambient-label]").textContent = ambientLabel(ambientAction, playing, sound);
        ambientBox.querySelector("[data-ambient-hint]").textContent = SOUND_HINT[sound];
        ambientBox.querySelector("[data-ambient-volume]").setAttribute("aria-label", SOUND_TEXT[sound].volume);
        ambientBox.querySelectorAll("[data-sound-pick]").forEach(chip => chip.setAttribute("aria-checked", String(chip.dataset.soundPick === sound)));
        const ctaLabel = root.querySelector("[data-cta-label]");
        const text = SOUND_TEXT[sound];
        if (primary.kind === "ambient" && ctaLabel) ctaLabel.textContent = playing ? text.stop : text.start;
      };
      const unsubscribeAmbient = onAmbientChange(playing => showAmbient(playing && isPlaying(item.slug)));
      const playSound = () => {
        const failed = () => ambientBox?.querySelector("[data-ambient-hint]")?.replaceChildren(t("This device can't play the sound."));
        if (startAmbient(item.slug, soundOf(item, ambientAction), failed)) soundStartedAt = Date.now();
        else failed();
      };
      const toggleAmbientSound = () => {
        if (isPlaying(item.slug)) stopAmbient();
        else playSound();
        haptic();
      };
      ambientBox?.querySelector("[data-ambient-toggle]").addEventListener("click", toggleAmbientSound);
      ambientBox?.querySelector("[data-ambient-volume]").addEventListener("input", event => setAmbientVolume(event.target.value / 100));
      // Picking another sound: switches at once if one is playing, otherwise starts it (one tap = sound).
      ambientBox?.querySelectorAll("[data-sound-pick]").forEach(chip => chip.addEventListener("click", () => {
        const sound = chip.dataset.soundPick;
        if (sound === soundOf(item, ambientAction) && isPlaying(item.slug)) return;
        pickedSound.set(item.slug, sound);
        playSound();
        showAmbient(isPlaying(item.slug));
        haptic();
      }));

      // Tape Lock Mode for a sound: full screen, only how long it has played.
      const openSoundLock = () => {
        if (!isPlaying(item.slug)) playSound();
        openShield({
          scene: soundOf(item, ambientAction),
          onClose: () => showAmbient(isPlaying(item.slug)),
          line: () => (isPlaying(item.slug) ? formatElapsed(Date.now() - soundStartedAt) : null),
        });
        showAmbient(isPlaying(item.slug)); // one video at a time: the player's own one rests
      };
      ambientBox?.querySelectorAll("[data-ambient-lock]").forEach(button => button.addEventListener("click", openSoundLock));
      showAmbient(isPlaying(item.slug)); // still playing after an in-place redraw: the scene goes on too
      // Left the app with the sound on: it pauses; coming back after a while asks before continuing.
      const stopAway = ambientBox ? watchAway({
        isActive: () => isPlaying(item.slug) && !isAmbientPaused(),
        onLeave: pauseAmbient,
        onReturn: away => {
          if (!isPlaying(item.slug)) return;
          // A short trip, or the lock is still on screen: nothing to ask.
          if (away < AWAY_MS || shieldOpen()) { resumeAmbient(); return; }
          showAwayCard({
            title: t("Tape paused"),
            text: t("Close the app that pulled you away and pick up where you left off."),
            ok: t("Pick Up Where You Left Off"),
            onOk: resumeAmbient,
            lock: openSoundLock,
          });
        },
      }) : () => {};

      // Movement tape ("move"): its own full-screen cassette scene with the countdown.
      const openMove = () => { haptic(); app.navigate(`/hareket/${item.slug}`); };
      root.querySelector("[data-move-open]")?.addEventListener("click", openMove);

      root.querySelector("[data-primary]")?.addEventListener("click", () => {
        if (primary.kind === "move") {
          openMove();
        } else if (primary.kind === "focus") {
          startFocus();
        } else if (primary.kind === "silence") {
          runSilence();
        } else if (primary.kind === "gaze") {
          startGaze();
        } else if (primary.kind === "ambient") {
          toggleAmbientSound();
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
      // The Google Calendar link follows the chosen time of its own form.
      const syncGoogleLink = form => {
        const start = new Date(form.elements.start.value);
        if (Number.isNaN(start.getTime())) return;
        form.querySelector("[data-google-calendar]").href = googleCalendarUrl(calendarEvent(item, actions[Number(form.dataset.calendar)], start));
      };
      calendarForms.forEach((form, position) => form.elements.start.addEventListener("change", () => {
        const start = new Date(form.elements.start.value);
        syncGoogleLink(form);
        if (Number.isNaN(start.getTime())) return;
        const base = new Date(defaultStart(actions[Number(form.dataset.calendar)]));
        for (const later of calendarForms.slice(position + 1)) {
          const gap = new Date(defaultStart(actions[Number(later.dataset.calendar)])) - base;
          later.elements.start.value = toInput(new Date(start.getTime() + gap));
          syncGoogleLink(later);
        }
      }));

      calendarForms.forEach(form => form.addEventListener("submit", event => {
        event.preventDefault();
        const action = actions[Number(form.dataset.calendar)];
        const start = new Date(form.elements.start.value);
        if (Number.isNaN(start.getTime())) return;
        const status = form.querySelector("[data-calendar-status]");
        const block = blockText(start, action.minutes);
        saveCalendarEvent(calendarEvent(item, action, start))
          .then(mode => {
            haptic("success");
            status.innerHTML = String(html`<strong>✓ ${t("{title} blocked", { title: action.title })} · ${block}</strong><small>${CALENDAR_NEXT[mode]}</small>`);
          })
          .catch(error => {
            status.textContent = error instanceof CalendarCancelled
              ? t("Not added to your calendar; you closed the event screen. Try again whenever you like.")
              : t("Not added to your calendar. Try again, or use Google Calendar.");
          });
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
      // Card stack: the front card follows the finger and slides away; the next one comes forward, looping.
      const stack = root.querySelector("[data-stack]");
      const cards = stack ? [...stack.children] : [];
      const dots = [...root.querySelectorAll("[data-card-go]")];
      const SWIPE = 50; // px a card must travel before it leaves; less and it settles back
      let active = 0;
      let busy = false;
      const layout = () => {
        cards.forEach((card, i) => {
          const offset = (i - active + cards.length) % cards.length;
          card.style.setProperty("--offset", offset);
          card.dataset.offset = offset; // back layers get their own colour (styles/app.css)
          card.classList.toggle("is-front", offset === 0);
          card.classList.toggle("is-far", offset > 2);
          card.inert = offset !== 0;
          card.toggleAttribute("aria-hidden", offset !== 0);
        });
        dots.forEach((dot, i) => dot.setAttribute("aria-current", String(i === active)));
      };
      /** Sends the front card off to the left (dir 1) or right (dir -1) and brings card `target` forward. */
      const turn = (target, dir) => {
        if (busy || cards.length < 2 || target === active) return;
        busy = true;
        const leaving = cards[active];
        const exit = dir > 0 ? "is-leaving-next" : "is-leaving-prev";
        leaving.classList.remove("is-dragging");
        leaving.style.transform = ""; // a dragged card flies out from where the finger let go
        leaving.classList.add(exit);
        active = (target + cards.length) % cards.length;
        layout();
        haptic();
        setTimeout(() => {
          // Drop the card to the back of the stack without animating the jump.
          leaving.classList.add("is-dragging");
          leaving.classList.remove(exit);
          void leaving.offsetWidth;
          leaving.classList.remove("is-dragging");
          busy = false;
        }, 280);
      };
      dots.forEach(dot => dot.addEventListener("click", () => {
        const target = Number(dot.dataset.cardGo);
        turn(target, target > active ? 1 : -1);
      }));

      let drag = null;
      stack?.addEventListener("pointerdown", event => {
        const card = event.target.closest(".ws-card.is-front");
        if (!card || busy || !event.isPrimary) return;
        // While typing, the text box keeps its own gestures (cursor, selection, scrolling).
        if (event.target.closest("textarea") && event.target === document.activeElement) return;
        drag = { card, id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, moving: false };
      });
      stack?.addEventListener("pointermove", event => {
        if (!drag || event.pointerId !== drag.id) return;
        drag.dx = event.clientX - drag.x;
        if (!drag.moving) {
          if (Math.abs(drag.dx) < 8) return;
          if (Math.abs(event.clientY - drag.y) > Math.abs(drag.dx)) { drag = null; return; } // a vertical scroll
          drag.moving = true;
          drag.card.setPointerCapture(drag.id);
          drag.card.classList.add("is-dragging");
        }
        drag.card.style.transform = `translateX(${drag.dx}px) rotate(${drag.dx / 30}deg)`;
      });
      const release = () => {
        if (!drag) return;
        const { card, dx, moving } = drag;
        drag = null;
        if (!moving) return;
        // Swipe left: next card; swipe right: previous card.
        if (Math.abs(dx) >= SWIPE) { turn(active + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); return; }
        card.classList.remove("is-dragging");
        card.style.transform = "";
      };
      stack?.addEventListener("pointerup", release);
      stack?.addEventListener("pointercancel", release);

      clearButton?.addEventListener("click", () => {
        clearAnswers(item.slug);
        notes.forEach(note => { note.value = ""; fit(note); });
        active = 0; // a new session starts at card 1
        layout();
        clearButton.disabled = true;
        haptic();
      });

      return () => {
        observer.disconnect();
        stopAway();
        unsubscribeAmbient();
        releaseAmbient(item.slug); // leaving the screen stops the sound and closes its AudioContext
        closeGaze();
        // Leaving the screen stops the sound (queued just above), so its lock screen and away card
        // go too. An in-place re-render keeps the sound playing, and with it the shield.
        setTimeout(() => { if (!isPlaying()) { closeShield(); closeAwayCard(); } }, 0);
      };
    },
  };
}
