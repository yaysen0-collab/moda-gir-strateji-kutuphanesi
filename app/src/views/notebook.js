import { html } from "../html.js";
import { byId, reflectAction } from "../content.js";
import { getState } from "../store.js";
import { focusedToday } from "../timer.js";
import { strategyCard } from "./library.js";

const dateFormat = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export function notebookView() {
  const state = getState();
  const favorites = state.favorites.map(id => byId.get(id)).filter(Boolean);
  const notes = Object.entries(state.notes).map(([id, answers]) => [byId.get(id), answers]).filter(([item]) => item);
  const tried = Object.entries(state.progress).filter(([id, p]) => p.done && byId.has(id)).length;
  const sessions = state.history.slice(0, 10);

  return {
    tab: "notlar",
    html: html`
      <div class="screen" data-scroll>
        <section class="intro">
          <h1 tabindex="-1" data-autofocus>Notlarım</h1>
        </section>

        <section class="stat-grid" aria-label="Özet">
          <p><strong>${focusedToday(state.history)}</strong><span>dk odak bugün</span></p>
          <p><strong>${state.history.length}</strong><span>oturum</span></p>
          <p><strong>${tried}</strong><span>denenen strateji</span></p>
        </section>

        <section class="group">
          <h2>Kaydettiklerin</h2>
          ${favorites.length
            ? html`<ul class="card-list">${favorites.map(item => strategyCard(item, state))}</ul>`
            : html`<p class="empty">Bir stratejide ☆ simgesine dokunarak buraya ekleyebilirsin.</p>`}
        </section>

        <section class="group">
          <h2>Çalışma kartların</h2>
          ${notes.length ? notes.map(([item, answers]) => html`
            <a class="note" href="#/strateji/${item.slug}/kart">
              <strong>${item.title}</strong>
              ${(reflectAction(item)?.prompts ?? Object.keys(answers)).filter(p => answers[p]).map(p => html`
                <span class="note-q">${p}</span><span class="note-a">${answers[p]}</span>`)}
            </a>`) : html`<p class="empty">Dene adımındaki çalışma kartına yazdıkların burada görünür.</p>`}
        </section>

        <section class="group">
          <h2>Son oturumlar</h2>
          ${sessions.length ? html`<ul class="sessions">${sessions.map(entry => html`
            <li>
              <span>${entry.strategyId && byId.get(entry.strategyId)?.title || "Serbest odak"}</span>
              <span class="muted">${dateFormat.format(entry.endedAt)} · ${entry.focusedMinutes}/${entry.minutes} dk${entry.completed ? " ✓" : ""}</span>
            </li>`)}</ul>` : html`<p class="empty">Henüz bir odak oturumu yok.</p>`}
        </section>
      </div>`,
  };
}
