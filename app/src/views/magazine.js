// The Moda Gir magazine: the list of issues (#/dergi) and the page reader (#/dergi/<issue>/<page>).
// Issues come from magazine.js (content/magazine.json, refreshed from the site); their pages load
// from modagir.app unless the issue is downloaded (downloads.js), so the reader says so when there is no connection instead of showing empty frames.
import { html, raw } from "../html.js";
import { t } from "../i18n.js";
import { issueById, issues } from "../magazine.js";
import { back } from "../nav.js";
import { ask } from "../ask.js";
import { downloadIssue, downloadState, onDownload, pagesFetched, pageUrl, removeIssue } from "../downloads.js";
import { connectNewsAsk, newsAsk } from "../news-ask.js";
import { webShowcase } from "../web-funnel.js";
import { hush, pointSaveButton, saveButton, tell } from "../saved.js";
import { haptic } from "../device.js";
import { icon } from "../art.js";
import { largeTitle, tabBar } from "../navbar.js";
import { pageTurner } from "../page-turn.js";
import { pageZoom } from "../page-zoom.js";
import { getState, setSetting } from "../store.js";
import { notFoundView } from "./not-found.js";
import sunsetUrl from "../assets/dergi-gun-batimi.webp";

const CLOSE = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>');
const MAGAZINE_NAME = t("Taped In Magazine");
const MAGAZINE_LINE = t("Grab a coffee, turn the page"); // the headline on the home screen, a line under the name on the magazine tab

/** A cover that opens the issue; used on the home screen and in the list. */
export function issueCover(issue, variant = "tile") {
  return html`
    <a class="issue-card issue-card--${variant}" href="#/dergi/${issue.id}">
      <span class="issue-card-cover"><img src="${pageUrl(issue.cover.src)}" data-remote="${issue.cover.src}" alt="" loading="lazy" decoding="async" data-issue-img></span>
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

/** Under a cover in the list: download, how far it is, or downloaded (a tap offers to remove it). */
function downloadButton(issue) {
  const state = downloadState(issue);
  const name = `${issue.label} · ${issue.title}`;
  const [text, label] = {
    none: [t("Download"), t("Download {issue} to read it offline", { issue: name })],
    busy: [`${pagesFetched(issue)} / ${issue.pages.length}`, t("Downloading {issue}", { issue: name })],
    done: [t("Downloaded ✓"), t("{issue} is on your phone. Remove it", { issue: name })],
  }[state];
  return html`<button type="button" class="issue-download is-${state}" data-download="${issue.id}" aria-label="${label}" ${state === "busy" ? html`disabled` : ""}>
    ${state === "done" ? "" : icon("download", "issue-download-icon")}${text}</button>`;
}

export function magazineView() {
  const [latest] = issues;
  return {
    tab: "dergi",
    dark: true,
    html: html`
      <div class="screen home magazine-list" data-scroll>
        ${tabBar({ title: t("Magazine (tab)"), overlay: true })}
        <section class="magazine-hero">
          <img src="${sunsetUrl}" alt="" decoding="async">
          ${largeTitle(t("Taped In Magazine (masthead)"))}
          <p class="magazine-hero-line">${MAGAZINE_LINE}.</p>
          <p class="magazine-hero-about">${t("In every issue: a guest, a study and a method you can try that same day.")}</p>
          ${latest ? html`<a class="magazine-hero-read" href="#/dergi/${latest.id}">${t("Read the latest issue")} ${icon("arrow", "dnd-arrow")}</a>` : ""}
        </section>
        <section class="home-section">
          <div class="section-head"><h2>${t("Issues")}</h2></div>
          ${newsAsk("issues")}
          <div class="issue-grid">${issues.map(issue => html`
            <div class="issue-cell">${issueCover(issue, "tile")}${webShowcase ? "" : downloadButton(issue)}</div>`)}</div>
          ${webShowcase ? "" : html`<p class="issue-note" role="status" data-download-note>${t("A downloaded issue opens without internet too.")}</p>`}
        </section>
      </div>`,

    mount(root) {
      connectNewsAsk(root);
      const note = root.querySelector("[data-download-note]");
      if (!note) return;
      const redraw = id => {
        const button = root.querySelector(`[data-download="${id}"]`);
        if (button) button.outerHTML = String(downloadButton(issueById.get(id)));
      };
      root.addEventListener("click", onTap);
      async function onTap(event) {
        const issue = issueById.get(event.target.closest("[data-download]")?.dataset.download);
        if (!issue) return;
        haptic("light");
        if (downloadState(issue) === "done") {
          const yes = await ask({ title: t("Remove this issue from your phone?"), yes: t("Remove"), no: t("Cancel") });
          if (yes) await removeIssue(issue.id);
          return;
        }
        const ok = await downloadIssue(issue);
        note.textContent = ok ? t("Downloaded. You can read it without internet now.") : t("Couldn't download it. Check your connection and try again.");
        haptic(ok ? "success" : "warning");
      }
      const stop = onDownload(redraw);
      return () => { stop(); root.removeEventListener("click", onTap); };
    },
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
          <button type="button" class="mag-icon" data-close aria-label="${t("Close the magazine")}">${CLOSE}</button>
          <p class="mag-title"><small>${MAGAZINE_NAME}</small><strong>${issue.label} · ${issue.title}</strong></p>
          <span class="mag-count" aria-live="polite" data-count>${first} / ${total}</span>
          ${saveButton("page", `${issue.id}/${first}`)}
        </header>
        <div class="mag-track" data-track role="group" aria-label="${t("Pages")}">
          <div class="mag-stage" data-stage>
            ${issue.pages.map((page, i) => html`
              <figure class="mag-page" data-page="${i + 1}">
                <img data-src="${pageUrl(page.src)}" data-remote="${page.src}" alt="${page.alt}" decoding="async" draggable="false">
                <figcaption class="mag-offline">${t("Connect to the internet to see this page.")}</figcaption>
              </figure>`)}
            <div class="mag-flap" data-flap aria-hidden="true" hidden><img alt="" draggable="false"></div>
            <div class="mag-fold" data-fold aria-hidden="true" hidden></div>
          </div>
        </div>
        <nav class="mag-bar" aria-label="${t("Magazine controls")}">
          <button type="button" class="mag-icon" data-step="-1" aria-label="${t("Previous page")}">←</button>
          ${issue.contents.length ? html`<button type="button" class="mag-pill" data-contents aria-expanded="false">${t("In this issue")}</button>` : ""}
          ${issue.pdf ? html`<a class="mag-pill" href="${issue.pdf}" target="_blank" rel="noopener">PDF</a>` : ""}
          <button type="button" class="mag-icon" data-step="1" aria-label="${t("Next page")}">→</button>
        </nav>
        ${issue.contents.length ? html`
          <div class="mag-sheet-back" data-sheet-close hidden></div>
          <div class="mag-sheet" data-sheet hidden>
            <header>
              <h2>${t("In this issue")}</h2>
              <button type="button" class="mag-icon" data-sheet-close aria-label="${t("Close the contents")}">${CLOSE}</button>
            </header>
            <ol>${issue.contents.map(row => html`
              <li><button type="button" data-go="${row.page}"><b>${row.page}</b><span><strong>${row.title}</strong>${row.about ? html`<small>${row.about}</small>` : ""}</span></button></li>`)}
            </ol>
          </div>` : ""}
      </div>`,

    mount(view) {
      const root = view.querySelector("[data-reader]"); // leaves with the screen, and its listeners with it
      const track = root.querySelector("[data-track]");
      const count = root.querySelector("[data-count]");
      const sheet = root.querySelector("[data-sheet]");
      const contents = root.querySelector("[data-contents]");
      let page = first;

      // A page that can't load (offline) shows a short note instead of an empty frame.
      for (const img of track.querySelectorAll(".mag-page img")) {
        img.addEventListener("error", () => img.closest(".mag-page").classList.add("is-offline"));
      }
      // The page in view: counter and address, so Back and a reopened app return to it.
      const turner = pageTurner(track, {
        start: first,
        canDrag: () => !zoom.isZoomed(),
        onTurn: n => {
          page = n;
          count.textContent = `${page} / ${total}`;
          pointSaveButton(root.querySelector("[data-save]"), `${issue.id}/${page}`);
          history.replaceState(null, "", `#/dergi/${issue.id}/${page}`);
          haptic("light");
        },
      });
      const zoom = pageZoom(track, { onPinch: () => turner.cancel() });
      if (!getState().settings.zoomHint) {
        setSetting("zoomHint", true);
        tell(t("Double-tap or spread two fingers to zoom in"), 4500);
      }
      const toggleSheet = open => {
        if (!sheet) return;
        if (open) hush();
        sheet.hidden = !open;
        root.querySelector(".mag-sheet-back").hidden = !open;
        sheet.style.transform = "";
        contents?.setAttribute("aria-expanded", String(open));
      };
      // The list also follows a finger pulling it down, and closes.
      let pull = null;
      sheet?.addEventListener("touchstart", event => { pull = sheet.scrollTop <= 0 ? { y: event.touches[0].clientY, by: 0 } : null; }, { passive: true });
      sheet?.addEventListener("touchmove", event => {
        if (!pull) return;
        pull.by = Math.max(0, event.touches[0].clientY - pull.y);
        if (sheet.scrollTop > 0) pull = null;
        else sheet.style.transform = `translateY(${pull.by}px)`;
      }, { passive: true });
      const letGo = () => {
        if (pull?.by > 70) toggleSheet(false); else if (sheet) sheet.style.transform = "";
        pull = null;
      };
      sheet?.addEventListener("touchend", letGo);
      sheet?.addEventListener("touchcancel", letGo);

      // The heart is for the page the reader just turned to, even while the sheet is still moving.
      root.querySelector("[data-save]").addEventListener("click", () => turner.hurry());

      root.addEventListener("click", event => {
        const target = event.target.closest("button, [data-sheet-close]");
        if (!target) return;
        if (target.matches("[data-sheet-close]")) toggleSheet(false);
        else if (target.matches("[data-close]")) back("/dergi");
        else if (target.matches("[data-step]")) { zoom.reset(); turner.step(Number(target.dataset.step)); }
        else if (target.matches("[data-contents]")) toggleSheet(sheet.hidden);
        else if (target.matches("[data-go]")) { toggleSheet(false); zoom.reset(); turner.go(Number(target.dataset.go)); }
      });

      const onKey = event => {
        if (event.key === "ArrowRight") { zoom.reset(); turner.step(1); }
        else if (event.key === "ArrowLeft") { zoom.reset(); turner.step(-1); }
        else if (event.key === "Escape") { if (sheet && !sheet.hidden) toggleSheet(false); else back("/dergi"); }
      };
      document.addEventListener("keydown", onKey);

      return () => {
        document.removeEventListener("keydown", onKey);
        turner.stop();
        zoom.stop();
      };
    },
  };
}
