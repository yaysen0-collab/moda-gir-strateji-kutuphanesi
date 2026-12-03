// "Geri Bildirim & İstek Gönder": type, message (required), optional e-mail.
// No server of our own: with FEEDBACK_ENDPOINT set, the message is POSTed there; otherwise the
// mail app opens with the message ready (mailto) and it is also copied to the clipboard, so it
// can be pasted anywhere if no mail app is set up. The confirmation says exactly what happened.
import { html } from "../html.js";
import { BRAND, t } from "../i18n.js";
import { APP_VERSION, FEEDBACK_ENDPOINT, SUPPORT_EMAIL } from "../app-info.js";
import { haptic, platform } from "../device.js";

const TYPES = [
  { id: "hata", label: t("Hata Bildir") },
  { id: "oneri", label: t("Strateji / İçerik Öner") },
  { id: "gorus", label: t("Görüş & Şikayet") },
];
const MAILTO_BODY_LIMIT = 1800; // long mailto links fail in some mail apps; the clipboard has it all

// Kept while the app runs (not saved), so a half-written message survives leaving the screen.
const draft = { type: "hata", message: "", email: "" };

const deviceLine = () =>
  `${BRAND} ${APP_VERSION} · ${platform} · ${Math.round(innerWidth)}×${Math.round(innerHeight)} · ${navigator.userAgent}`;

function compose({ type, message, email }) {
  const label = TYPES.find(t => t.id === type)?.label ?? type;
  return [
    t("Tür: {label}", { label }),
    "",
    message.trim(),
    "",
    email.trim() ? t("Dönüş için e-posta: {email}", { email: email.trim() }) : t("Dönüş için e-posta: (yazılmadı)"),
    t("Cihaz: {device}", { device: deviceLine() }),
  ].join("\n");
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older WebKit: a hidden text box and the legacy copy command.
    const box = Object.assign(document.createElement("textarea"), { value: text, readOnly: true });
    box.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.body.append(box);
    box.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    box.remove();
    return ok;
  }
}

function mailtoUrl(subject, body) {
  const short = body.length > MAILTO_BODY_LIMIT ? `${body.slice(0, MAILTO_BODY_LIMIT)}\n${t("…(devamı panoda)")}` : body;
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(short)}`;
}

export function feedbackView() {
  return {
    tab: "ana",
    html: html`
      <header class="topbar">
        <a class="icon-button" href="#/hakkinda" data-back aria-label="${t("Geri dön")}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
        </a>
        <p class="topbar-title">${t("Geri Bildirim")}</p>
        <span class="icon-button" aria-hidden="true"></span>
      </header>
      <div class="screen setup feedback" data-scroll>
        <h1 tabindex="-1" data-autofocus>${t("Geri Bildirim & İstek Gönder")}</h1>
        <p class="hint">${t("İlk kullanıcılarımızdan biri olarak söyleyeceğin her şey uygulamayı doğrudan şekillendirecek.")}</p>

        <form class="fb-form" data-form novalidate>
          <fieldset class="fb-types">
            <legend>${t("Ne göndermek istiyorsun?")}</legend>
            ${TYPES.map(type => html`
              <label class="fb-type">
                <input type="radio" name="type" value="${type.id}" ${draft.type === type.id ? html`checked` : ""}>
                <span>${type.label}</span>
              </label>`)}
          </fieldset>

          <label class="field">${t("Mesajın")} <span class="fb-req">${t("(zorunlu)")}</span>
            <textarea name="message" rows="6" maxlength="3000" required
              placeholder="${t("Ne oldu, ne öneriyorsun ya da neyi değiştirmemizi istersin?")}">${draft.message}</textarea>
          </label>
          <label class="field">${t("E-posta")} <span class="fb-opt">${t("(isteğe bağlı · dönüş istersen)")}</span>
            <input type="email" name="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false"
              placeholder="${t("ornek@posta.com")}" value="${draft.email}">
          </label>
          <p class="fb-error" role="alert" data-error></p>
          <button class="button primary big" type="submit" data-submit>${t("Gönder")}</button>
          <p class="hint fb-how">${FEEDBACK_ENDPOINT
            ? t("Mesajın doğrudan bize iletilir.")
            : html`${t("Gönder'e dokunduğunda e-posta uygulaman mesajınla hazır açılır; mesajın ayrıca panoya kopyalanır. Adresimiz:")} <strong>${SUPPORT_EMAIL}</strong>`}</p>
        </form>

        <section class="fb-done" data-done hidden>
          <p class="fb-done-mark" aria-hidden="true">✓</p>
          <h2 tabindex="-1" data-done-title>${t("Teşekkürler!")}</h2>
          <p data-done-text></p>
          <div class="fb-done-actions">
            <a class="button primary" data-reopen hidden>${t("E-posta uygulamasını yeniden aç")}</a>
            <button type="button" class="button ghost" data-copy>${t("Mesajı panoya kopyala")}</button>
            <a class="button ghost" href="#/">${t("Ana sayfaya dön")}</a>
          </div>
          <p class="hint" role="status" data-copy-status></p>
        </section>
      </div>`,

    mount(root, app) {
      const form = root.querySelector("[data-form]");
      const error = root.querySelector("[data-error]");
      const done = root.querySelector("[data-done]");
      let sentText = "";

      root.querySelector("[data-back]").addEventListener("click", event => {
        event.preventDefault();
        if (history.length > 1) history.back();
        else app.navigate("/hakkinda");
      });
      form.addEventListener("input", () => {
        draft.type = form.elements.type.value || draft.type;
        draft.message = form.elements.message.value;
        draft.email = form.elements.email.value;
        if (error.textContent && draft.message.trim()) error.textContent = "";
      });

      const showDone = (title, text, mailto) => {
        form.hidden = true;
        done.hidden = false;
        root.querySelector("[data-done-title]").textContent = title;
        root.querySelector("[data-done-text]").textContent = text;
        const reopen = root.querySelector("[data-reopen]");
        if (mailto) { reopen.href = mailto; reopen.hidden = false; }
        root.querySelector("[data-done-title]").focus({ preventScroll: true });
        root.querySelector("[data-scroll]").scrollTop = 0;
        haptic("success");
      };

      form.addEventListener("submit", async event => {
        event.preventDefault();
        const message = form.elements.message.value.trim();
        const email = form.elements.email.value.trim();
        if (message.length < 3) {
          error.textContent = t("Lütfen kısa da olsa bir mesaj yaz.");
          form.elements.message.focus();
          return;
        }
        if (email && !form.elements.email.checkValidity()) {
          error.textContent = t("E-posta adresi geçerli görünmüyor; boş da bırakabilirsin.");
          form.elements.email.focus();
          return;
        }
        const type = form.elements.type.value || "hata";
        const label = TYPES.find(t => t.id === type).label;
        sentText = compose({ type, message, email });
        const submit = root.querySelector("[data-submit]");
        submit.disabled = true;

        if (FEEDBACK_ENDPOINT) {
          try {
            const response = await fetch(FEEDBACK_ENDPOINT, {
              method: "POST",
              headers: { "Content-Type": "application/json", Accept: "application/json" },
              body: JSON.stringify({ type: label, message, email, device: deviceLine() }),
            });
            if (!response.ok) throw new Error(String(response.status));
            Object.assign(draft, { message: "", email: "" });
            showDone(t("Geri bildirimin alındı, teşekkürler!"), t("Mesajın bize ulaştı. E-posta bıraktıysan en kısa sürede dönüş yapacağız."));
            return;
          } catch {
            // Offline or the service is down: fall through to the mail app.
          }
        }

        const copied = await copyText(sentText);
        const mailto = mailtoUrl(`[${BRAND}] ${label}`, sentText);
        location.href = mailto; // opens the mail app (the web view hands mailto: to the system)
        Object.assign(draft, { message: "", email: "" });
        showDone(
          t("Teşekkürler, mesajın hazır!"),
          `${t("E-posta uygulaman mesajınla açıldı; göndermek için Gönder'e dokunman yeterli.")} ${copied ? t("Mesajın panoya da kopyalandı; e-posta açılmadıysa {email} adresine yapıştırıp gönderebilirsin.", { email: SUPPORT_EMAIL }) : t("E-posta açılmadıysa mesajını {email} adresine gönderebilirsin.", { email: SUPPORT_EMAIL })}`,
          mailto,
        );
      });

      root.querySelector("[data-copy]").addEventListener("click", async () => {
        const ok = await copyText(sentText);
        root.querySelector("[data-copy-status]").textContent = ok ? t("Panoya kopyalandı.") : t("Kopyalanamadı; metni elle seçip kopyalayabilirsin.");
        haptic();
      });
    },
  };
}
