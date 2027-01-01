// The Moda Gir magazine: the list of issues (#/dergi) and the page reader (#/dergi/<issue>/<page>).
// Issues come from magazine.js (content/magazine.json, refreshed from the site); their pages load
// from modagir.app, so the reader says so when there is no connection instead of showing empty frames.
import { html, raw } from "../html.js";
import { t } from "../i18n.js";
import { issueById, issues } from "../magazine.js";
import { back } from "../nav.js";
import { pointSaveButton, saveButton } from "../saved.js";
import { haptic } from "../device.js";
import { icon } from "../art.js";
import { largeTitle, tabBar } from "../navbar.js";
import { pageTurner } from "../page-turn.js";
import { notFoundView } from "./not-found.js";

const MAGAZINE_NAME = t("Taped In Magazine");
const MAGAZINE_LINE = t("Grab a coffee, turn the page"); // the headline on the home screen and the magazine tab

/** A cover that opens the issue; used on the home screen and in the list. */
export function issueCover(issue, variant = "tile") {
  return html`
    <a class="issue-card issue-card--${variant}" href="#/dergi/${issue.id}">
      <span class="issue-card-cover"><img src="${issue.cover.src}" alt="" loading="lazy" decoding="async" data-issue-img></span>
      <span class="issue-card-text">
        <small>${issue.label}${issue.date ? ` · ${issue.date}` : ""}</small>
        <strong>${issue.title}</strong>
        ${variant === "door" && issue.summary ? html`<span>${issue.summary}</span>` : ""}
        <span class="issue-card-read">${t("Read the issue")} ${icon("arrow", "dnd-arrow")}</span>
      </span>
    </a>`;
}

/** Home screen card: the newest issue, and a link to the others once there are more. */
export function magazineDoor() {
  const [latest] = issues;
  if (!latest) return "";
  return html`
    <section class="station-section">
      <div class="section-head">
        <h2>${MAGAZINE_LINE}</h2>
        ${issues.length > 1 ? html`<a class="see-all" href="#/dergi">${t("All issues")} ${icon("arrow", "see-all-icon")}</a>` : ""}
      </div>
      ${issueCover(latest, "door")}
    </section>`;
}

export function magazineView() {
  return {
    tab: "dergi",
    dark: true,
    html: html`
      <div class="screen home magazine-list" data-scroll>
        ${tabBar({ title: t("Magazine (tab)"), overlay: true })}
        <section class="articles-hero">
          ${largeTitle(MAGAZINE_LINE)}
          <p class="home-lead">${t("The science of focus on pages you can read slowly. Every new issue appears here on its own.")}</p>
        </section>
        <section class="home-section">
          <div class="issue-grid">${issues.map(issue => issueCover(issue, "tile"))}</div>
        </section>
      </div>`,
  };
}

export function issueView(id, startPage = 1) {
  const issue = issueById.get(id);
  if (!issue) return notFoundView();
  const total = issue.pages.length;
  const first = Math.min(Math.max(startPage, 1), total);

  return {
    immersive: true,
    dark: true,
    html: html`
      <div class="mag-reader" data-reader>
        <header class="mag-top">
          <button type="button" class="mag-icon" data-close aria-label="${t("Close the magazine")}">${raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>')}</button>
          <p class="mag-title"><small>${MAGAZINE_NAME}</small><strong>${issue.label} · ${issue.title}</strong></p>
          <span class="mag-count" aria-live="polite" data-count>${first} / ${total}</span>
          ${saveButton("page", `${issue.id}/${first}`)}
        </header>
        <div class="mag-track" data-track role="group" aria-label="${t("Pages")}">
          <div class="mag-stage" data-stage>
            ${issue.pages.map((page, i) => html`
              <figure class="mag-page" data-page="${i + 1}">
                <img data-src="${page.src}" alt="${page.alt}" decoding="async" draggable="false">
                <figcaption class="mag-offline">${t("Connect to the internet to see this page.")}</figcaption>
              </figure>`)}
            <div class="mag-flap" data-flap aria-hidden="true" hidden><img alt="" draggable="false"></div>
            <div class="mag-fold" data-fold aria-hidden="true" hidden></div>
          </div>
        </div>
        <nav class="mag-bar" aria-label="${t("Magazine controls")}">
          <button type="button" class="mag-icon" data-step="-1" aria-label="${t("Previous page")}">←</button>
          ${issue.contents.length ? html`<button type="button" class="mag-pill" data-contents aria-expanded="false">${t("In this issue")}</button>` : ""}
          <button type="button" class="mag-pill" data-zoom aria-pressed="false">${t("Zoom in")}</button>
          ${issue.pdf ? html`<a class="mag-pill" href="${issue.pdf}" target="_blank" rel="noopener">PDF</a>` : ""}
          <button type="button" class="mag-icon" data-step="1" aria-label="${t("Next page")}">→</button>
        </nav>
        ${issue.contents.length ? html`
          <div class="mag-sheet" data-sheet hidden>
            <h2>${t("In this issue")}</h2>
            <ol>${issue.contents.map(row => html`
              <li><button type="button" data-go="${row.page}"><b>${row.page}</b><span><strong>${row.title}</strong>${row.about ? html`<small>${row.about}</small>` : ""}</span></button></li>`)}
            </ol>
          </div>` : ""}
      </div>`,

    mount(view) {
      const root = view.querySelector("[data-reader]"); // leaves with the screen, and its listeners with it
      const track = root.querySelector("[data-track]");
      const count = root.querySelector("[data-count]");
      const zoom = root.querySelector("[data-zoom]");
      const sheet = root.querySelector("[data-sheet]");
      const contents = root.querySelector("[data-contents]");
      const pages = [...track.querySelectorAll(".mag-page")];
      let page = first;

      // A page that can't load (offline) shows a short note instead of an empty frame.
      for (const img of track.querySelectorAll(".mag-page img")) {
        img.addEventListener("error", () => img.closest(".mag-page").classList.add("is-offline"));
      }
      // The page in view: counter and address, so Back and a reopened app return to it.
      const turner = pageTurner(track, {
        start: first,
        canDrag: () => !root.classList.contains("is-zoomed"),
        onTurn: n => {
          page = n;
          count.textContent = `${page} / ${total}`;
          pointSaveButton(root.querySelector("[data-save]"), `${issue.id}/${page}`);
          history.replaceState(null, "", `#/dergi/${issue.id}/${page}`);
          haptic("light");
        },
      });
      const show = n => turner.go(n);
      const setZoom = on => {
        root.classList.toggle("is-zoomed", on);
        zoom.setAttribute("aria-pressed", String(on));
        zoom.textContent = on ? t("Zoom out") : t("Zoom in");
        pages.forEach(p => { p.scrollTop = 0; p.scrollLeft = 0; });
        if (on) {
          // Start at the middle of the enlarged page, where the text usually is.
          const current = pages[page - 1];
          requestAnimationFrame(() => { current.scrollLeft = (current.scrollWidth - current.clientWidth) / 2; });
        }
      };
      const toggleSheet = open => {
        if (!sheet) return;
        sheet.hidden = !open;
        contents?.setAttribute("aria-expanded", String(open));
      };

      // The heart is for the page the reader just turned to, even while the sheet is still moving.
      root.querySelector("[data-save]").addEventListener("click", () => turner.hurry());

      root.addEventListener("click", event => {
        const target = event.target.closest("button");
        if (!target) return;
        if (target.matches("[data-close]")) back("/dergi");
        else if (target.matches("[data-step]")) { setZoom(false); turner.step(Number(target.dataset.step)); }
        else if (target.matches("[data-zoom]")) setZoom(!root.classList.contains("is-zoomed"));
        else if (target.matches("[data-contents]")) toggleSheet(sheet.hidden);
        else if (target.matches("[data-go]")) { toggleSheet(false); setZoom(false); show(Number(target.dataset.go)); }
      });
      // Double tap on a page zooms in and out, as in Photos.
      track.addEventListener("dblclick", () => setZoom(!root.classList.contains("is-zoomed")));

      const onKey = event => {
        if (event.key === "ArrowRight") { setZoom(false); turner.step(1); }
        else if (event.key === "ArrowLeft") { setZoom(false); turner.step(-1); }
        else if (event.key === "Escape") { if (sheet && !sheet.hidden) toggleSheet(false); else back("/dergi"); }
      };
      document.addEventListener("keydown", onKey);

      return () => {
        document.removeEventListener("keydown", onKey);
        turner.stop();
      };
    },
  };
}
