// New strategy / new magazine issue notification: one notification, in their own language, to everyone who turned that kind on in the app.
//   node send-notification.mjs <slug>            only shows it, sends nothing (a strategy's slug or an issue's id, e.g. sayi-1)
//   node send-notification.mjs <slug> --send     sends it
//   node send-notification.mjs --new <commit>    the strategies and issues added since that commit (.github/workflows/new-strategy-notification.yml)
// The key never lives in the repo: FIREBASE_SERVICE_ACCOUNT (service account JSON, a GitHub secret).
// Nothing is sent until it is live on the site; a tap makes the app download it from there.
import { execFileSync } from "node:child_process";
import { createSign } from "node:crypto";
import fs from "node:fs";

const args = process.argv.slice(2);
const send = args.includes("--send");
const since = args.includes("--new") ? args[args.indexOf("--new") + 1] : null;
const read = file => JSON.parse(fs.readFileSync(new URL(`content/${file}`, import.meta.url), "utf8"));
const base = read("strategies.json").strategies;
const texts = { tr: {}, en: read("en/strategies.json").strategies, es: read("es/strategies.json").strategies };
const fail = message => { console.error(message); process.exit(1); };

const visibleIssues = doc => doc.issues.filter(issue => !issue.hidden);
const issuesNow = visibleIssues(read("magazine.json"));

let picked; // strategies
let issues; // magazine issues
if (since) {
  if (!/^[0-9a-f]{7,40}$/.test(since) || /^0+$/.test(since)) { console.log("Previous version unknown, no notification sent."); process.exit(0); }
  const before = file => JSON.parse(execFileSync("git", ["show", `${since}:content/${file}`], { encoding: "utf8", maxBuffer: 64e6, stdio: ["ignore", "pipe", "ignore"] }));
  const old = new Set(before("strategies.json").strategies.map(s => s.id));
  picked = base.filter(s => !old.has(s.id));
  try {
    const oldIssues = new Set(visibleIssues(before("magazine.json")).map(issue => issue.id));
    issues = issuesNow.filter(issue => !oldIssues.has(issue.id));
  } catch { issues = []; } // there was no magazine file yet
  if (!picked.length && !issues.length) { console.log("No new strategy or issue, no notification sent."); process.exit(0); }
} else {
  const slug = args.find(a => !a.startsWith("--"));
  picked = base.filter(s => s.slug === slug);
  issues = picked.length ? [] : issuesNow.filter(issue => issue.id === slug);
  if (!picked.length && !issues.length) fail(`No strategy or magazine issue called: ${slug ?? "(no slug given)"}`);
}

const LANGS = ["tr", "en", "es"];
const HEAD = { tr: "Yeni strateji", en: "New strategy", es: "Nueva estrategia" };
const MANY = { tr: n => `${n} yeni strateji eklendi`, en: n => `${n} new strategies added`, es: n => `${n} estrategias nuevas` };
const item = (s, lang) => ({ ...s, ...texts[lang][s.id] });
// One notification per strategy or issue, however often it is sent; dropped if the phone is off for over two days.
const message = (topic, notification, route, id) => ({
  topic, notification, data: { route },
  apns: {
    headers: { "apns-collapse-id": id.slice(0, 60), "apns-expiration": String(Math.floor(Date.now() / 1000) + 2 * 86_400) },
    payload: { aps: { sound: "default" } },
  },
  android: { collapse_key: id.slice(0, 60), ttl: `${2 * 86_400}s`, notification: { tag: id.slice(0, 60) } },
});
const messages = [];
if (picked.length) for (const lang of LANGS) {
  const list = picked.map(s => item(s, lang));
  messages.push(message(`yeni-${lang}`, list.length === 1 ? { title: `${HEAD[lang]}: ${list[0].title}`, body: list[0].summary }
    : { title: MANY[lang](list.length), body: list.map(s => s.title).join(" · ") },
  list.length === 1 ? `/strateji/${list[0].slug}` : "/stratejiler", picked[0].id));
}
if (issues.length) {
  // Several at once: the newest speaks for them. Spanish readers get the English issue, as in the app.
  const issue = issues.reduce((a, b) => ((b.number ?? -1) > (a.number ?? -1) ? b : a));
  const OUT = {
    tr: part => `Moda Gir Dergi · ${part.label} çıktı`,
    en: part => `Taped In Magazine · ${part.label} is out`,
    es: part => `Revista Taped In · Ya está aquí: ${part.label}`,
  };
  for (const lang of LANGS) {
    const part = issue[lang === "tr" ? "tr" : "en"];
    messages.push(message(`dergi-${lang}`, { title: OUT[lang](part), body: `${part.title}. ${part.summary}` }, `/dergi/${issue.id}`, `dergi-${issue.id}`));
  }
}
for (const m of messages) console.log(`${m.topic}\n  ${m.notification.title}\n  ${m.notification.body}\n  → ${m.data.route}`);
if (!send) { console.log("\nDry run: nothing was sent. Add --send to send."); process.exit(0); }

// On the site, in every language? After a push the deploy may still be on its way: wait up to 40 minutes.
const page = path => fetch(`https://modagir.app/content/${path}`, { cache: "no-store" }).then(r => (r.ok ? r.text() : ""), () => "");
const live = async () => {
  const pages = picked.length ? await Promise.all(LANGS.map(lang => page(`${lang}/strategies.json`))) : [];
  const magazine = issues.length ? await page("magazine.json") : "";
  return picked.every(s => pages.every(text => text.includes(`"${s.id}"`))) && issues.every(issue => magazine.includes(`"${issue.id}"`));
};
for (let left = since ? 40 : 1; !(await live()); left--) {
  if (left <= 1) fail("Not on modagir.app yet: run npm run deploy first. No notification sent.");
  console.log("Waiting for it to go live…");
  await new Promise(done => setTimeout(done, 60_000));
}

if (!process.env.FIREBASE_SERVICE_ACCOUNT) fail("FIREBASE_SERVICE_ACCOUNT is missing. No notification sent.");
const account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
const part = value => Buffer.from(JSON.stringify(value)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const claim = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: account.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 600 })}`;
const assertion = `${claim}.${createSign("RSA-SHA256").update(claim).sign(account.private_key, "base64url")}`;
const { access_token: token } = await (await fetch("https://oauth2.googleapis.com/token", {
  method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
})).json();
if (!token) fail("Google rejected the key. No notification sent.");

let failed = 0;
for (const message of messages) {
  const answer = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ message }),
  });
  if (!answer.ok) failed++;
  console.log(message.topic, answer.ok ? "sent" : `ERROR ${answer.status}: ${(await answer.json()).error?.message}`);
}
process.exit(failed ? 1 : 0);
