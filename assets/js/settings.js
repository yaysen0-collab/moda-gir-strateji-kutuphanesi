// Moda Gir website settings. After a change run `npm run build` and `npm run deploy`.
// Addresses left empty fall back safely (see the notes below).
window.MODA_GIR_SETTINGS = {
  // Newsletter sign-up: Google Apps Script (saved to Google Sheets). The sign-up is sent without leaving the
  // page as { email, source } JSON. When empty, the request opens ready in the mail app.
  NEWSLETTER_FORM_URL: "https://script.google.com/macros/s/AKfycbzwCLit8BtAgXM4fPh2DdbN7yaVuxswba1ThZE2FSmhWXPyQPJh5tmFXRv2qWPNof2Y3Q/exec",

  // Outreach totals on the home page: the Apps Script of the tracking sheet (tools/outreach-totals.gs), which returns
  // { sent, yes, no } and nothing else. When empty or unreachable, the numbers written in the page stay.
  // Visitors' browsers ask Google for the totals: the privacy text says so (build-web-pages.py); change both together.
  OUTREACH_URL: "https://script.google.com/macros/s/AKfycby6kFs7oLtJ0JhM1ATV3h3Bw_xbNjm8vrrfqxKxvy9Hoa7umUlBsxxhOSvlh2m9mJWW/exec",

  // Contact form: a form service that accepts JSON (e.g. https://formspree.io/f/xxxx).
  // When empty, the message opens ready in the mail app. If you fill it in, update the privacy text too.
  CONTACT_FORM_URL: "",

  CONTACT_EMAIL: "iletisim@modagir.app",

  // Official accounts (https://…). A link left empty is not shown on the page.
  INSTAGRAM_URL: "https://www.instagram.com/modagir1/",
  YOUTUBE_URL: "https://www.youtube.com/@ModaGir-1",
  TIKTOK_URL: "https://www.tiktok.com/@modagir1",

  // Umami Analytics (cookieless, anonymous visit statistics). Until the visitor taps "Kabul Et" in the cookie
  // notice, the script is not loaded and no request is sent. With no site id it never loads.
  umamiWebsiteId: "e35174c3-2ccf-427a-94dc-caccb22bd011",
  umamiScriptUrl: "https://cloud.umami.is/script.js",
};
