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
const newsletterForm = document.querySelector("[data-newsletter-form]");
if (newsletterForm) {
  const { buttondownUsername, issue } = window.modaGirBulten || {};
  if (typeof buttondownUsername === "string" && /^[a-z0-9][a-z0-9_-]*$/i.test(buttondownUsername)) {
    newsletterForm.action = "https://buttondown.com/api/emails/embed-subscribe/" + encodeURIComponent(buttondownUsername);
    newsletterForm.hidden = false;
    document.querySelector("[data-newsletter-status]").hidden = true;
  }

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

const tapeHome = document.querySelector("[data-tape-home]");
const tapeIntro = document.querySelector("[data-tape-intro]");
if (tapeHome || tapeIntro) {
  const modeClass = tapeHome ? "home-strategy-mode" : "strategy-mode";
  const invitation = tapeHome ? "Okuma modunu aç" : "Strateji moduna gir";
  const tape = document.createElement("button");
  tape.type = "button";
  tape.className = tapeHome ? "strategy-tape hero-tape" : "strategy-tape";
  tape.setAttribute("aria-pressed", "false");
  tape.innerHTML = `
    <span class="tape-photo" aria-hidden="true">
      <span class="tape-cartridge">
        <span class="tape-face"></span>
        <span class="tape-edge tape-edge--front"></span>
        <span class="tape-edge tape-edge--right"></span>
      </span>
      <span class="tape-deck-trim"></span>
      <span class="tape-lid"></span>
      <span class="tape-indicator"></span>
    </span>
    <span class="tape-copy">
      <span class="tape-kicker">Moda Gir</span>
      <strong>Kaseti tak</strong>
      <small>${invitation}</small>
      <span class="tape-play" aria-hidden="true">▶</span>
    </span>
  `;
  const title = tape.querySelector("strong");
  const description = tape.querySelector("small");
  const play = tape.querySelector(".tape-play");
  const themeSound = new Audio(new URL("../audio/moda-gir-kaset.wav", document.currentScript.src).href);
  themeSound.preload = "none";
  tape.addEventListener("click", () => {
    const active = document.body.classList.toggle(modeClass);
    tape.setAttribute("aria-pressed", String(active));
    title.textContent = active ? "Kaseti çıkar" : "Kaseti tak";
    description.textContent = active ? "Standart görünüme dön" : invitation;
    play.textContent = active ? "⏏" : "▶";

    // The opening silence matches the lid animation. Skip it when motion is reduced.
    if (active) {
      themeSound.currentTime = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1.51 : 0;
      themeSound.play().catch(() => {});
    } else {
      themeSound.pause();
    }
  });
  if (tapeHome) {
    tapeHome.append(tape);
    tapeHome.hidden = false;
  } else {
    tapeIntro.before(tape);
  }
}
