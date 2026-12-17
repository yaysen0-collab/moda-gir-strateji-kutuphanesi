// "Send Feedback & Requests": type, message (required), optional e-mail.
// No server of our own: with FEEDBACK_ENDPOINT set, the message is POSTed there; otherwise the
// mail app opens with the message ready (mailto) and it is also copied to the clipboard, so it
// can be pasted anywhere if no mail app is set up. The confirmation says exactly what happened.
import { html } from "../html.js";
import { detailBar } from "../navbar.js";
import { BRAND, t } from "../i18n.js";
import { APP_VERSION, FEEDBACK_ENDPOINT, SUPPORT_EMAIL } from "../app-info.js";
import { haptic, platform } from "../device.js";

const TYPES = [
  { id: "hata", label: t("Report a Bug") },
  { id: "oneri", label: t("Suggest a Strategy / Story") },
  { id: "gorus", label: t("Thoughts & Complaints") },
];
const MAILTO_BODY_LIMIT = 1800; // long mailto links fail in some mail apps; the clipboard has it all

// Kept while the app runs (not saved), so a half-written message survives leaving the screen.
const draft = { type: "hata", message: "", email: "" };

const deviceLine = () =>
  `${BRAND} ${APP_VERSION} · ${platform} · ${Math.round(innerWidth)}×${Math.round(innerHeight)} · ${navigator.userAgent}`;

function compose({ type, message, email }) {
  const label = TYPES.find(t => t.id === type)?.label ?? type;
  return [
    t("Type: {label}", { label }),
    "",
    message.trim(),
    "",
    email.trim() ? t("Reply-to email: {email}", { email: email.trim() }) : t("Reply-to email: (not provided)"),
    t("Device: {device}", { device: deviceLine() }),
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
  const short = body.length > MAILTO_BODY_LIMIT ? `${body.slice(0, MAILTO_BODY_LIMIT)}\n${t("…(the rest is on your clipboard)")}` : body;
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(short)}`;
}

export function feedbackView() {
  return {
    tab: "ana",
    html: html`
      ${detailBar({ fallback: "/hakkinda", title: t("Feedback (title)"), always: true })}
      <div class="screen setup feedback" data-scroll>
        <h1 tabindex="-1" data-autofocus>${t("Send Feedback & Requests")}</h1>
        <p class="hint">${t("As one of our first users, everything you tell us shapes the app directly.")}</p>

        <form class="fb-form" data-form novalidate>
          <fieldset class="fb-types">
            <legend>${t("What would you like to send?")}</legend>
            ${TYPES.map(type => html`
              <label class="fb-type">
                <input type="radio" name="type" value="${type.id}" ${draft.type === type.id ? html`checked` : ""}>
                <span>${type.label}</span>
              </label>`)}
          </fieldset>

          <label class="field">${t("Your message")} <span class="fb-req">${t("(required)")}</span>
            <textarea name="message" rows="6" maxlength="3000" required
              placeholder="${t("What happened, what do you suggest, or what should we change?")}">${draft.message}</textarea>
          </label>
          <label class="field">${t("Email")} <span class="fb-opt">${t("(optional · if you'd like a reply)")}</span>
            <input type="email" name="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false"
              placeholder="${t("you@example.com")}" value="${draft.email}">
          </label>
          <p class="fb-error" role="alert" data-error></p>
          <button class="button primary big" type="submit" data-submit>${t("Send")}</button>
          <p class="hint fb-how">${FEEDBACK_ENDPOINT
            ? t("Your message comes straight to us.")
            : html`${t("When you tap Send, your mail app opens with your message ready, and it's also copied to your clipboard. Our address:")} <strong>${SUPPORT_EMAIL}</strong>`}</p>
        </form>

        <section class="fb-done" data-done hidden>
          <p class="fb-done-mark" aria-hidden="true">✓</p>
          <h2 tabindex="-1" data-done-title>${t("Thank you!")}</h2>
          <p data-done-text></p>
          <div class="fb-done-actions">
            <a class="button primary" data-reopen hidden>${t("Reopen Mail App")}</a>
            <button type="button" class="button ghost" data-copy>${t("Copy Message")}</button>
            <a class="button ghost" href="#/">${t("Back to Home")}</a>
          </div>
          <p class="hint" role="status" data-copy-status></p>
        </section>
      </div>`,

    mount(root, app) {
      const form = root.querySelector("[data-form]");
      const error = root.querySelector("[data-error]");
      const done = root.querySelector("[data-done]");
      let sentText = "";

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
          error.textContent = t("Please write a message, even a short one.");
          form.elements.message.focus();
          return;
        }
        if (email && !form.elements.email.checkValidity()) {
          error.textContent = t("That email address doesn't look right. You can also leave it blank.");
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
            showDone(t("Feedback received, thank you!"), t("Your message reached us. If you left an email, we'll get back to you soon."));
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
          t("Thanks, your message is ready!"),
          `${t("Your mail app opened with your message. Just tap Send.")} ${copied ? t("It's also on your clipboard; if your mail app didn't open, paste it into an email to {email}.", { email: SUPPORT_EMAIL }) : t("If your mail app didn't open, you can send your message to {email}.", { email: SUPPORT_EMAIL })}`,
          mailto,
        );
      });

      root.querySelector("[data-copy]").addEventListener("click", async () => {
        const ok = await copyText(sentText);
        root.querySelector("[data-copy-status]").textContent = ok ? t("Copied to clipboard.") : t("Couldn't copy. You can select the text and copy it by hand.");
        haptic();
      });
    },
  };
}
