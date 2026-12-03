// One-step guide for switching on Do Not Disturb by hand (iPhone and web, where an app may not
// toggle it): a compact bottom card with a small drawing of the gesture, then "Açtım, Hazırım".
// The answer is kept on the device (settings.focusReady → localStorage on the web, Preferences in
// the app) so it is never asked again; the home badge then reads "✓ Odak modu hazır".
import { html, raw } from "./html.js";
import { t } from "./i18n.js";
import { getState, setSetting } from "./store.js";
import { haptic, platform } from "./device.js";
import { acknowledgeSilenceForGood } from "./silence.js";

// iPhone: Control Center comes down from the top-right corner.
const STEPS = { one: t("Sağ üst köşeden aşağı kaydır: <strong>Denetim Merkezi</strong>"), two: t("<strong>Odak › Rahatsız Etme</strong>'yi aç") };

// Phone outline; a lime finger trail from the top-right corner down to the Focus tile.
const GESTURE = raw(`
<svg class="guide-art" viewBox="0 0 220 132" aria-hidden="true" focusable="false">
  <rect class="guide-phone" x="58" y="6" width="104" height="122" rx="18"/>
  <rect class="guide-notch" x="92" y="12" width="36" height="8" rx="4"/>
  <circle class="guide-touch" cx="146" cy="18" r="6"/>
  <path class="guide-trail" d="M146 26 V58"/>
  <path class="guide-head" d="M140 52 l6 8 6 -8"/>
  <rect class="guide-tile" x="74" y="72" width="72" height="36" rx="12"/>
  <path class="guide-moon" d="M96 84a8 8 0 1 0 9 10 6.5 6.5 0 0 1-9-10z"/>
  <text class="guide-label" x="111" y="95">${t("Odak")}</text>
</svg>`);

let open = null; // { layer, onKey, returnFocus }

export const focusReady = () => Boolean(getState().settings.focusReady);

/** Opens the guide. `onReady` runs after "Açtım, Hazırım" (the choice is already saved). */
export function openFocusGuide({ onReady } = {}) {
  if (open) return;
  const ready = focusReady();
  const layer = document.createElement("div");
  layer.className = "guide";
  layer.innerHTML = String(html`
    <div class="guide-backdrop" data-guide-close></div>
    <section class="guide-card" role="dialog" aria-modal="true" aria-labelledby="guide-title">
      <button type="button" class="guide-x" data-guide-close aria-label="${t("Kapat")}">×</button>
      <h2 id="guide-title" tabindex="-1">${t("Rahatsız Etme'yi aç")}</h2>
      ${GESTURE}
      <ol class="guide-steps">
        <li><span>1</span><p>${raw(STEPS.one)}</p></li>
        <li><span>2</span><p>${raw(STEPS.two)}</p></li>
      </ol>
      <button type="button" class="button big guide-ok" data-guide-ok>${ready ? t("Tamam") : t("Açtım, Hazırım")}</button>
      ${platform === "ios" ? html`<a class="guide-more" href="#/odak/sessiz" data-guide-link>${t("Her oturumda otomatik açılsın: kestirmeyi kur ›")}</a>` : ""}
    </section>`);

  const close = () => closeFocusGuide();
  const onKey = event => { if (event.key === "Escape") close(); };
  open = { layer, onKey, returnFocus: document.activeElement };
  document.body.append(layer);
  document.querySelector(".app")?.setAttribute("inert", "");
  layer.querySelectorAll("[data-guide-close]").forEach(el => el.addEventListener("click", close));
  layer.querySelector("[data-guide-link]")?.addEventListener("click", close);
  layer.querySelector("[data-guide-ok]").addEventListener("click", () => {
    setSetting("focusReady", true);
    acknowledgeSilenceForGood(); // the focus screen won't ask either
    haptic("success");
    close();
    onReady?.();
  });
  document.addEventListener("keydown", onKey);
  haptic();
  layer.querySelector("#guide-title").focus({ preventScroll: true });
}

export function closeFocusGuide() {
  if (!open) return;
  const { layer, onKey, returnFocus } = open;
  open = null;
  document.removeEventListener("keydown", onKey);
  layer.remove();
  document.querySelector(".app")?.removeAttribute("inert");
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
}
