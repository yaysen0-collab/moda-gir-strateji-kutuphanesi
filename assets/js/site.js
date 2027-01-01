function normalizeSearch(value) {
  return value.toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ı", "i");
}

const controls = document.querySelector("[data-library-controls]");
if (controls) {
  const search = controls.querySelector("#arama");
  const buttons = [...controls.querySelectorAll("[data-filter]")];
  const prompts = [...controls.querySelectorAll("[data-prompt]")];
  const cards = [...controls.querySelectorAll("[data-category]")].map(element => ({
    element,
    category: element.dataset.category,
    text: normalizeSearch(element.dataset.search),
    intents: (element.dataset.intents || "").split(",").map(normalizeSearch)
  }));
  const status = controls.querySelector("[data-results]");
  const empty = controls.querySelector("[data-empty-results]");
  const filler = new Set(["bir", "icin", "daha", "nasil", "ne", "istiyorum", "bana", "miyim", "mi", "ama"]);
  let category = "";

  function renderResults() {
    const query = normalizeSearch(search.value.trim());
    const terms = query.match(/[a-z0-9]+/g) || [];
    const intentTerms = terms.filter(term => !filler.has(term));
    let count = 0;

    for (const card of cards) {
      const matchesCategory = !category || card.category === category;
      const searchable = [card.text, ...card.intents].join(" ");
      const matchesText = intentTerms.every(term => searchable.includes(term));
      const matchesIntent = intentTerms.length > 0 && card.intents.some(intent =>
        intentTerms.every(term => intent.includes(term))
      );
      card.element.hidden = !(matchesCategory && (matchesText || matchesIntent));
      if (!card.element.hidden) count++;
    }

    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button.dataset.filter === category));
    }
    for (const prompt of prompts) {
      prompt.classList.toggle("is-current", query === normalizeSearch(prompt.dataset.prompt));
    }

    status.textContent = count ? `${count} strateji` : "Sonuç bulunamadı";
    empty.hidden = count > 0;
  }

  function readCategory() {
    const requested = new URL(location.href).searchParams.get("kategori") || "";
    category = buttons.some(button => button.dataset.filter === requested) ? requested : "";
  }

  function selectCategory(value) {
    category = value;
    const url = new URL(location.href);
    if (value) url.searchParams.set("kategori", value);
    else url.searchParams.delete("kategori");
    if (location.protocol !== "file:" && url.href !== location.href) {
      history.pushState(null, "", url);
    }
    renderResults();
  }

  readCategory();
  controls.querySelector("[data-search-tools]").hidden = false;
  controls.querySelector("[data-category-tools]").hidden = false;
  status.hidden = false;
  renderResults();
  search.addEventListener("input", renderResults);
  window.addEventListener("popstate", () => {
    readCategory();
    renderResults();
  });

  for (const button of buttons) {
    button.addEventListener("click", () => selectCategory(button.dataset.filter));
  }
  for (const prompt of prompts) {
    prompt.addEventListener("click", () => {
      search.value = prompt.dataset.prompt;
      selectCategory("");
    });
  }
  controls.querySelector("[data-reset-search]").addEventListener("click", () => {
    search.value = "";
    selectCategory("");
    search.focus();
  });
}

const printButton = document.querySelector("[data-print]");
if (printButton) {
  printButton.hidden = false;
  printButton.addEventListener("click", () => window.print());
}

const calendar = document.querySelector("[data-calendar]");
if (calendar) {
  const startInput = calendar.elements.baslangic;
  const stamp = date => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const floating = date => {
    const pad = value => String(value).padStart(2, "0");
    return date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate())
      + "T" + pad(date.getHours()) + pad(date.getMinutes()) + "00";
  };
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(18, 0, 0, 0);
  const initial = floating(tomorrow);
  startInput.value = `${initial.slice(0, 4)}-${initial.slice(4, 6)}-${initial.slice(6, 8)}T${initial.slice(9, 11)}:${initial.slice(11, 13)}`;
  calendar.hidden = false;
  calendar.addEventListener("submit", event => {
    event.preventDefault();
    const start = new Date(startInput.value);
    if (Number.isNaN(start.getTime())) return;
    const end = new Date(start.getTime() + 15 * 60 * 1000);
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Moda Gir//Strateji Kutuphanesi//TR",
      "BEGIN:VEVENT",
      `UID:${Date.now()}-${Math.random().toString(36).slice(2)}@modagir.local`,
      `DTSTAMP:${stamp(new Date())}`,
      `DTSTART:${floating(start)}`,
      `DTEND:${floating(end)}`,
      "SUMMARY:Zaman kaydını gözden geçir",
      "DESCRIPTION:Zaman kaydına bak ve bir öncelik belirle.",
      "END:VEVENT",
      "END:VCALENDAR",
      ""
    ];
    const file = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const href = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = href;
    link.download = "zaman-gozden-gecirme.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  });
}
// ---------------------------------------------------------------- settings (assets/js/settings.js)
const siteSettings = window.MODA_GIR_SETTINGS || {};
const contactEmail = siteSettings.CONTACT_EMAIL || "iletisim@modagir.app";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** An https:// address from the settings, or "" (anything else is ignored). */
const httpsSetting = value => {
  try {
    return typeof value === "string" && new URL(value).protocol === "https:" ? value : "";
  } catch {
    return "";
  }
};
const mailto = (subject, body) =>
  `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

// ---------------------------------------------------------------- newsletter
const newsletterForm = document.querySelector("[data-newsletter-form]");
if (newsletterForm) {
  const { buttondownUsername, issue } = window.modaGirNewsletter || {};
  const buttondown = typeof buttondownUsername === "string" && /^[a-z0-9][a-z0-9_-]*$/i.test(buttondownUsername)
    ? "https://buttondown.com/api/emails/embed-subscribe/" + encodeURIComponent(buttondownUsername) : "";
  const endpoint = httpsSetting(siteSettings.NEWSLETTER_FORM_URL) || buttondown;
  const status = document.querySelector("[data-newsletter-status]");
  const input = newsletterForm.querySelector("input[type=email]");
  const submit = newsletterForm.querySelector("[type=submit]");
  const text = newsletterForm.dataset;
  if (endpoint) newsletterForm.action = endpoint;
  newsletterForm.hidden = false;

  const say = (message, kind) => {
    status.textContent = message;
    status.classList.toggle("is-success", kind === "success");
    status.classList.toggle("is-error", kind === "error");
    status.hidden = !message;
  };
  const done = message => {
    newsletterForm.hidden = true;
    say(message, "success");
    status.focus({ preventScroll: true });
  };
  input.addEventListener("input", () => {
    if (input.getAttribute("aria-invalid") === "true" && EMAIL_PATTERN.test(input.value.trim())) {
      input.removeAttribute("aria-invalid");
      say("", null);
    }
  });
  newsletterForm.addEventListener("submit", event => {
    event.preventDefault();
    const email = input.value.trim();
    if (!EMAIL_PATTERN.test(email)) {
      input.setAttribute("aria-invalid", "true");
      say(text.msgInvalid, "error");
      input.focus();
      return;
    }
    input.removeAttribute("aria-invalid");
    const consent = newsletterForm.querySelector("input[name=consent]");
    if (consent && !consent.checked) {
      consent.setAttribute("aria-invalid", "true");
      say(text.msgConsent, "error");
      consent.focus();
      return;
    }
    consent?.removeAttribute("aria-invalid");
    if (!endpoint) {
      // No subscription service configured yet: the request goes out by e-mail.
      location.href = mailto(text.mailSubject, `${text.mailBody}\n\n${email}`);
      done(text.msgMail);
      return;
    }
    submit.disabled = true;
    // Google Apps Script (Google Sheets): { email, source } JSON. Other services (Buttondown)
    // get the form fields. Neither sends CORS headers: "no-cors" still delivers the request and
    // only a network failure rejects.
    const toSheets = new URL(endpoint).hostname === "script.google.com";
    const body = toSheets
      ? JSON.stringify({ email, source: document.documentElement.lang + " / " + location.pathname })
      : new FormData(newsletterForm);
    fetch(endpoint, { method: "POST", mode: "no-cors", body })
      .then(() => done(text.msgOk))
      .catch(() => say(text.msgError, "error"))
      .finally(() => { submit.disabled = false; });
  });

  const issueCard = document.querySelector("[data-newsletter-issue]");
  if (issueCard && issue?.person && issue.message && typeof issue.link === "string") {
    let issueUrl;
    try {
      issueUrl = new URL(issue.link, location.href);
    } catch {
      // Keep the existing card when the configured URL is invalid.
    }
    const isRelative = !/^[a-z][a-z\d+.-]*:|^[\\/]{2}/i.test(issue.link.trim());
    if (issueUrl && (issueUrl.protocol === "https:" || (isRelative && issueUrl.protocol === location.protocol))) {
      issueCard.querySelector("[data-issue-label]").textContent = issue.label || "Haftanın kişisi";
      issueCard.querySelector("[data-issue-person]").textContent = issue.person;
      issueCard.querySelector("[data-issue-message]").textContent = issue.message;
      issueCard.querySelector("[data-issue-link]").href = issueUrl.href;
    }
  }
}

// ---------------------------------------------------------------- outreach totals (home page)
// The page carries the last known numbers; the live ones come from the tracking sheet when the block gets near.
const outreach = document.querySelector("[data-outreach]");
if (outreach) {
  const figures = [...outreach.querySelectorAll("[data-total]")];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const totals = Object.fromEntries(figures.map((figure) => [figure.dataset.total, Number(figure.textContent)]));
  const count = (figure, from) => {
    const to = totals[figure.dataset.total], begin = performance.now();
    const run = figure.run = {};
    const step = (now) => {
      if (figure.run !== run) return; // newer numbers took over
      const part = still ? 1 : Math.min(1, Math.max(0, now - begin) / 1100);
      figure.textContent = Math.round(from + (to - from) * (1 - (1 - part) ** 3)).toLocaleString(document.documentElement.lang);
      if (part < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  let seen = false;
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    const url = window.MODA_GIR_SETTINGS?.OUTREACH_URL;
    if (!url) return;
    fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" }).then((answer) => answer.json()).then((live) => {
      if (!figures.every(({ dataset }) => Number.isInteger(live[dataset.total]) && live[dataset.total] >= 0)) return;
      for (const figure of figures) {
        const before = totals[figure.dataset.total];
        totals[figure.dataset.total] = live[figure.dataset.total];
        if (seen && before !== live[figure.dataset.total]) count(figure, before);
        else if (!seen) figure.textContent = live[figure.dataset.total].toLocaleString(document.documentElement.lang);
      }
    }).catch(() => {}); // the numbers in the page stay
  }, { rootMargin: "800px" });
  near.observe(outreach);
  const shown = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    shown.disconnect();
    seen = true;
    if (!still) figures.forEach((figure) => count(figure, 0));
  }, { threshold: .5 });
  shown.observe(outreach);
}

// ---------------------------------------------------------------- contact form (/iletisim, /en/contact)
const contactForm = document.querySelector("[data-contact-form]");
if (contactForm) {
  const text = contactForm.dataset;
  const success = document.querySelector("[data-contact-success]");
  const status = contactForm.querySelector("[data-form-status]");
  const submit = contactForm.querySelector("[type=submit]");
  const endpoint = httpsSetting(siteSettings.CONTACT_FORM_URL);
  const field = name => contactForm.elements[name];
  const checks = {
    name: value => value.trim().length >= 2,
    email: value => EMAIL_PATTERN.test(value.trim()),
    topic: value => Boolean(value),
    message: value => value.trim().length >= 10,
  };
  const showError = (name, invalid) => {
    const input = field(name);
    const error = contactForm.querySelector(`[data-error-for="${name}"]`);
    if (invalid) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
    error.textContent = invalid ? text[`err${name[0].toUpperCase()}${name.slice(1)}`] : "";
  };
  Object.keys(checks).forEach(name => {
    const input = field(name);
    const recheck = () => { if (input.getAttribute("aria-invalid") === "true") showError(name, !checks[name](input.value)); };
    input.addEventListener("input", recheck);
    input.addEventListener("change", recheck);
  });

  const finish = message => {
    contactForm.hidden = true;
    success.querySelector("[data-success-text]").textContent = message;
    success.hidden = false;
    success.focus({ preventScroll: true });
    success.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  success.querySelector("[data-contact-again]").addEventListener("click", () => {
    contactForm.reset();
    status.textContent = "";
    success.hidden = true;
    contactForm.hidden = false;
    field("name").focus();
  });

  contactForm.addEventListener("submit", event => {
    event.preventDefault();
    status.textContent = "";
    const invalid = Object.keys(checks).filter(name => !checks[name](field(name).value));
    Object.keys(checks).forEach(name => showError(name, invalid.includes(name)));
    if (invalid.length) {
      field(invalid[0]).focus();
      return;
    }
    const data = Object.fromEntries(Object.keys(checks).map(name => [name, field(name).value.trim()]));
    const topic = field("topic").selectedOptions[0].textContent.trim();
    if (!endpoint) {
      location.href = mailto(`[Moda Gir] ${topic}`, `${data.message}\n\n— ${data.name} <${data.email}>`);
      finish(text.msgMail);
      return;
    }
    submit.disabled = true;
    // A plain form post (no JSON body, no custom content type) needs no CORS preflight, so form
    // services such as Formspree accept it directly; "Accept: application/json" asks for a JSON reply.
    const body = new FormData();
    Object.entries({ ...data, topic, _subject: `[Moda Gir] ${topic}`, _replyto: data.email })
      .forEach(([key, value]) => body.append(key, value));
    fetch(endpoint, { method: "POST", headers: { Accept: "application/json" }, body })
      .then(response => { if (!response.ok) throw new Error(String(response.status)); finish(text.msgSent); })
      .catch(() => { status.textContent = text.msgError; })
      .finally(() => { submit.disabled = false; });
  });
}

// Copy buttons ("Kopyala" / "Copy"): the clipboard API, or a hidden text field where it is missing.
document.querySelectorAll("[data-copy]").forEach(button => {
  const label = button.textContent;
  button.addEventListener("click", async () => {
    const value = button.dataset.copy;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const area = Object.assign(document.createElement("textarea"), { value });
      area.setAttribute("readonly", "");
      area.style.cssText = "position:fixed;opacity:0";
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    button.textContent = button.dataset.copied;
    button.classList.add("is-copied");
    setTimeout(() => { button.textContent = label; button.classList.remove("is-copied"); }, 2200);
  });
});

// Official social accounts from the settings; an account without an address stays hidden.
const socialLinks = document.querySelectorAll("[data-social]");
if (socialLinks.length) {
  const accounts = { instagram: siteSettings.INSTAGRAM_URL, youtube: siteSettings.YOUTUBE_URL, tiktok: siteSettings.TIKTOK_URL };
  let shown = 0;
  socialLinks.forEach(link => {
    const url = httpsSetting(accounts[link.dataset.social]);
    if (!url) return;
    link.href = url;
    link.hidden = false;
    shown += 1;
  });
  document.querySelectorAll("[data-social-list]").forEach(list => { list.hidden = !shown; });
}

const tapeHome = document.querySelector("[data-tape-home]");
const tapeIntro = document.querySelector("[data-tape-intro]");
// Story pages: the same deck at the bottom of the reading column (its own invitation text).
const tapeStory = document.querySelector("[data-tape-story]");
if (tapeHome || tapeIntro || tapeStory) {
  const english = document.documentElement.lang === "en";
  const words = english
    ? { insert: "Insert the tape", eject: "Eject the tape", back: "Back to the standard view", home: "Play the reading music", strategy: "Enter strategy mode", deck: "Tape deck",
        keys: { back: "Rewind", stop: "Stop", play: "Play", forward: "Fast forward", pause: "Pause", left: "Left volume", right: "Right volume", mute: "Mute", unmute: "Unmute" } }
    : { insert: "Kaseti tak", eject: "Kaseti çıkar", back: "Standart görünüme dön", home: "Okuma müziğini aç", strategy: "Strateji moduna gir", deck: "Kaset çalar",
        keys: { back: "Başa sar", stop: "Durdur", play: "Çal", forward: "İleri sar", pause: "Duraklat", left: "Sol ses seviyesi", right: "Sağ ses seviyesi", mute: "Sesi kapat", unmute: "Sesi aç" } };
  const modeClass = tapeHome ? "home-strategy-mode" : "strategy-mode";
  const invitation = tapeHome ? words.home : tapeStory?.dataset.invitation || words.strategy;
  const tape = document.createElement("div");
  tape.className = tapeHome ? "strategy-tape hero-tape" : "strategy-tape";
  tape.innerHTML = `
    <div class="tape-photo" data-deck data-state="open" role="group" aria-label="${words.deck}">
      <span class="tape-cartridge">
        <span class="tape-face"></span>
        <span class="reel reel-left"></span>
        <span class="reel reel-right"></span>
        <span class="tape-edge tape-edge--front"></span>
        <span class="tape-edge tape-edge--right"></span>
      </span>
      <span class="tape-deck-trim"></span>
      <span class="tape-lid"></span>
      <span class="tape-indicator"></span>
    </div>
    <button type="button" class="tape-copy" aria-pressed="false">
      <span class="tape-kicker">${english ? "Taped In" : "Moda Gir"}</span>
      <strong>${words.insert}</strong>
      <small>${invitation}</small>
      <span class="tape-play" aria-hidden="true">▶</span>
    </button>
  `;
  const title = tape.querySelector("strong");
  const description = tape.querySelector("small");
  const play = tape.querySelector(".tape-play");
  const photo = tape.querySelector(".tape-photo");
  const scriptUrl = document.currentScript.src;
  const themeSound = new Audio(new URL("../audio/theme.wav", scriptUrl).href);
  themeSound.preload = "none";

  // The two knobs are the left and right volume. The sound goes through them from the first play on.
  let sound = null; // { ctx, gains }
  let levels = [0.5, 0.5];
  const applyLevels = () => sound?.gains.forEach((gain, i) => { gain.gain.value = Math.min(1.8, (levels[i] * 2) ** 1.6); });
  const openSound = () => {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!sound && Context) {
      const ctx = new Context();
      const source = ctx.createMediaElementSource(themeSound), merger = ctx.createChannelMerger(2);
      const gains = [0, 1].map(side => {
        const gain = ctx.createGain();
        gain.channelCount = 1;
        gain.channelCountMode = "explicit";
        source.connect(gain).connect(merger, 0, side);
        return gain;
      });
      merger.connect(ctx.destination);
      sound = { ctx, gains };
      applyLevels();
    }
    if (sound && sound.ctx.state !== "running") sound.ctx.resume().catch(() => {});
    return sound?.ctx;
  };
  // The speaker button silences everything on the deck; the choice is remembered in this browser.
  const MUTE_KEY = "modagir:ses-kapali";
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch { /* private mode */ }
  let music = null; // focus/tape-music.js, once loaded
  const playMusic = delay => { if (!muted && photo.dataset.state === "playing") music?.play(delay); };
  const THEME_START = 1.51; // before it: silence, as long as the lid takes to close
  const THEME_END = 3.7;
  const playTheme = from => {
    if (muted) return;
    openSound();
    themeSound.currentTime = from;
    themeSound.play().catch(() => {});
    playMusic(THEME_END - from);
  };

  const toggleTape = () => {
    const active = document.body.classList.toggle(modeClass);
    tape.classList.toggle("is-in", active);
    photo.dataset.state = active ? "playing" : "open";
    tape.querySelector(".tape-copy").setAttribute("aria-pressed", String(active));
    title.textContent = active ? words.eject : words.insert;
    description.textContent = active ? words.back : invitation;
    play.textContent = active ? "⏏" : "▶";

    // The opening silence matches the lid animation. Skip it when motion is reduced.
    if (active) {
      playTheme(matchMedia("(prefers-reduced-motion: reduce)").matches ? THEME_START : 0);
    } else {
      themeSound.pause();
      music?.stop();
    }
  };
  tape.addEventListener("click", toggleTape);

  // Keys, knobs and needles (shared with the app). Until they load the deck still works as one big button.
  const styles = Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL("../css/deck-controls.css", scriptUrl).href });
  const styled = new Promise(done => { styles.onload = done; });
  document.head.append(styles);
  Promise.all([import(new URL("focus/deck-controls.js", scriptUrl).href), import(new URL("focus/tape-music.js", scriptUrl).href), styled]).then(([controls, tapeMusic]) => {
    levels = controls.levels;
    music = tapeMusic.createMusic({ url: n => new URL(`../audio/tape-${n}.mp3`, scriptUrl).href, levels });
    photo.insertAdjacentHTML("afterbegin", controls.deckArt());
    photo.insertAdjacentHTML("beforeend", controls.deckHits(words.keys) + controls.muteButton(words.keys, muted));
    controls.wireDecks({
      onInsert: toggleTape,
      onEject: toggleTape,
      onClick: deep => { if (!muted) controls.clickSound(openSound(), deep); },
      onLevel: () => { applyLevels(); music.applyLevels(); },
      onMute: () => {
        muted = !muted;
        try { if (muted) localStorage.setItem(MUTE_KEY, "1"); else localStorage.removeItem(MUTE_KEY); } catch { /* private mode */ }
        controls.showMuted(muted);
        if (muted) { themeSound.pause(); music.pause(); } else playMusic();
      },
      meter: () => music.meter(),
      onTransport: action => {
        if (action === "play") playMusic();
        else if (action === "back") music.back();
        else if (action === "forward") music.next();
        else {
          themeSound.pause();
          if (action === "stop") music.stop(); else music.pause();
        }
      },
    });
  }).catch(() => {});
  if (tapeHome || tapeStory) {
    const slot = tapeHome || tapeStory;
    slot.append(tape);
    slot.hidden = false;
  } else {
    tapeIntro.before(tape);
  }
}

// ---------------------------------------------------------------- cookie consent + Umami Analytics
// KVKK/GDPR: Umami does not load and sends no request until the visitor taps "Kabul Et". The choice is
// stored in this browser; "Çerez Tercihleri" (Cookie Preferences) in the footer opens the notice again.
(() => {
  const KEY = "modagir:cerez-izni"; // "kabul" | "ret"
  const english = document.documentElement.lang === "en";
  const text = english
    ? { label: "Cookie preferences", body: "May we count visits anonymously? We use Umami (servers in the EU). Nothing is measured unless you accept.", accept: "Accept", reject: "Decline", more: "Details", page: "en/privacy.html#website-and-cookies" }
    : { label: "Çerez tercihleri", body: "Ziyaretleri anonim saymamıza izin verir misin? Umami’yi kullanıyoruz (sunucuları Avrupa’da). Kabul etmezsen hiçbir ölçüm yapılmaz.", accept: "Kabul Et", reject: "Reddet", more: "Ayrıntılar", page: "gizlilik.html#web-ve-cerezler" };
  // Site root from this script’s own address, so the policy link works from any folder depth.
  const siteRoot = (document.querySelector('script[src*="assets/js/site.js"]')?.src || location.href).replace(/assets\/js\/site\.js.*$/, "");
  const storage = {
    get: key => { try { return localStorage.getItem(key); } catch { return null; } },
    set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* private mode: this page only */ } },
    remove: key => { try { localStorage.removeItem(key); } catch {} },
  };

  const loadUmami = () => {
    const id = siteSettings.umamiWebsiteId;
    const src = httpsSetting(siteSettings.umamiScriptUrl);
    storage.remove("umami.disabled");
    if (!id || !src || document.querySelector("script[data-umami]")) return;
    const script = document.createElement("script");
    script.defer = true;
    script.src = src;
    script.dataset.websiteId = id;
    script.dataset.umami = "";
    document.head.append(script);
  };
  const stopUmami = () => {
    storage.set("umami.disabled", "1"); // Umami's own opt-out key: even a loaded script stops measuring
    document.querySelector("script[data-umami]")?.remove();
  };

  let banner = null;
  const close = () => { banner?.remove(); banner = null; };
  const choose = choice => {
    storage.set(KEY, choice);
    if (choice === "kabul") loadUmami();
    else stopUmami();
    close();
  };
  const open = ({ focus = false } = {}) => {
    if (banner) return;
    banner = document.createElement("div");
    banner.className = "cookie-banner";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", text.label);
    const current = storage.get(KEY);
    banner.innerHTML = `<p class="cookie-text"><span></span> <a class="cookie-more"></a></p><div class="cookie-actions">
      <button type="button" class="cookie-reject" data-consent="ret"${current === "ret" ? ' aria-pressed="true"' : ""}></button>
      <button type="button" class="cookie-accept" data-consent="kabul"${current === "kabul" ? ' aria-pressed="true"' : ""}></button></div>`;
    banner.querySelector(".cookie-text span").textContent = text.body;
    const more = banner.querySelector(".cookie-more");
    more.textContent = text.more;
    more.href = siteRoot + text.page;
    banner.querySelector(".cookie-reject").textContent = text.reject;
    banner.querySelector(".cookie-accept").textContent = text.accept;
    banner.addEventListener("click", event => {
      const button = event.target.closest("[data-consent]");
      if (button) choose(button.dataset.consent);
    });
    document.body.append(banner);
    if (focus) banner.querySelector(".cookie-accept").focus();
  };

  const saved = storage.get(KEY);
  if (saved === "kabul") loadUmami();
  else if (saved !== "ret") {
    // On a phone the magazine fills the first screen: there the notice waits until the visitor has scrolled past it.
    const magazine = matchMedia("(max-width: 1060px)").matches && document.querySelector("[data-intro]");
    if (!magazine) open();
    else {
      const watcher = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting || entry.boundingClientRect.top > 0) return;
        watcher.disconnect();
        open();
      });
      watcher.observe(magazine);
    }
  }
  document.querySelectorAll("[data-cookie-prefs]").forEach(button =>
    button.addEventListener("click", () => open({ focus: true })));
})();

// Temporary links (data-until="<date>") are in the page hidden; they show only until that moment.
document.querySelectorAll("[data-until]").forEach(link => {
  link.hidden = !(Date.now() < Date.parse(link.dataset.until));
});

// ---------------------------------------------------------------- top menu (nav_html in build-web-pages.py)
// The links are plain links; only the phone menu is a <details>. This adds Esc, outside clicks and hiding on scroll.
(() => {
  const bar = document.querySelector(".nav-bar");
  if (!bar) return;
  const all = [...bar.querySelectorAll("details")];
  const close = () => { for (const item of all) item.open = false; };
  document.addEventListener("keydown", event => {
    const open = event.key === "Escape" && all.find(item => item.open);
    if (open) { close(); open.querySelector("summary").focus(); }
  });
  document.addEventListener("pointerdown", event => { if (!bar.contains(event.target)) close(); });
  bar.addEventListener("click", event => { if (event.target.closest("a")) close(); });
  // Scrolling down puts the menu away, scrolling up brings it back. (On the home page home.js also keeps it away while
  // the magazine is on the screen.)
  let last = scrollY;
  addEventListener("scroll", () => {
    const moved = scrollY - last;
    if (Math.abs(moved) < 6 && scrollY > 80) return;
    last = scrollY;
    bar.parentElement.classList.toggle("is-away", moved > 0 && scrollY > 80 && !all.some(item => item.open));
  }, { passive: true });
})();

// ---------------------------------------------------------------- guests on the home page (home_tales in build-web-pages.py)
// Wide screens: the list of names changes the large photo, by pointer, keyboard, or by itself while nobody touches it.
// On phones the cards are a row to swipe and nothing here matters.
for (const row of document.querySelectorAll("[data-tales]")) {
  const cards = [...row.querySelectorAll(".tales li")], names = [...row.querySelectorAll(".tale-name")];
  const stage = row.querySelector(".tales-stage"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let at = 0, timer = 0, visible = false, touched = still;
  const show = index => {
    at = index;
    cards.forEach((card, i) => card.classList.toggle("is-on", i === index));
    names.forEach((name, i) => name.classList.toggle("is-on", i === index));
    const next = cards[(index + 1) % cards.length].querySelector("img");
    next.loading = "eager";
  };
  const plan = () => {
    clearTimeout(timer);
    const runs = visible && !touched && !document.hidden;
    stage.classList.toggle("is-running", runs);
    if (runs) timer = setTimeout(() => { show((at + 1) % cards.length); plan(); }, 6000);
  };
  names.forEach((name, i) => {
    const pick = () => { touched = true; show(i); plan(); };
    name.addEventListener("pointerenter", pick);
    name.addEventListener("focus", pick);
  });
  stage.addEventListener("pointerenter", event => { if (event.pointerType !== "touch") { touched = true; plan(); } });
  stage.addEventListener("focusin", () => { touched = true; plan(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; plan(); }, { threshold: .4 }).observe(stage);
  document.addEventListener("visibilitychange", plan);
}
