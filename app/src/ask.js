// A yes / no question in the app's own card. Used instead of confirm(): some browsers never show that
// dialog (or let people switch it off) and answer "no" silently, which makes the button look dead.
import { html } from "./html.js";
import { t } from "./i18n.js";
import { currentSession, finishSession } from "./timer.js";

let open = null; // { settle }

/** Resolves to true for `yes`; false for `no`, a tap outside, Escape or leaving the screen. */
export function ask({ title, yes, no }) {
  closeAsk();
  const returnFocus = document.activeElement;
  const app = document.querySelector(".app");
  const layer = document.createElement("div");
  layer.className = "guide ask";
  layer.innerHTML = String(html`
    <div class="guide-backdrop" data-ask-no></div>
    <section class="guide-card" role="alertdialog" aria-modal="true" aria-labelledby="ask-title">
      <h2 id="ask-title" tabindex="-1">${title}</h2>
      <button type="button" class="button primary big" data-ask-yes>${yes}</button>
      <button type="button" class="button ghost" data-ask-no>${no}</button>
    </section>`);
  return new Promise(resolve => {
    const settle = answer => {
      if (open?.settle !== settle) return;
      open = null;
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("hashchange", onLeave);
      layer.remove();
      app?.removeAttribute("inert");
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
      resolve(answer);
    };
    const onKey = event => { if (event.key === "Escape") settle(false); };
    const onLeave = () => settle(false);
    open = { settle };
    layer.querySelector("[data-ask-yes]").addEventListener("click", () => settle(true));
    layer.querySelectorAll("[data-ask-no]").forEach(el => el.addEventListener("click", () => settle(false)));
    document.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", onLeave);
    document.body.append(layer);
    app?.setAttribute("inert", "");
    layer.querySelector("h2").focus({ preventScroll: true });
  });
}

export function closeAsk() { open?.settle(false); }

/** Before a new focus session: asks about one that is still running. False: the user keeps it. */
export async function endRunningSession() {
  if (!currentSession()) return true;
  const replace = await ask({
    title: t("Süren bir odak oturumu var. Onu bitirip yenisini başlatmak ister misin?"),
    yes: t("Bitir ve yenisini başlat"),
    no: t("Vazgeç"),
  });
  if (replace) finishSession(false);
  return replace;
}
