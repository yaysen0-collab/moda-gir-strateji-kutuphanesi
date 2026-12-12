// Yeni strateji bildirimi: uygulamada "Yeni stratejileri bildir"i açan herkese, kendi dilinde tek bir bildirim.
//   node bildirim-gonder.mjs <slug>             yalnızca gösterir, göndermez
//   node bildirim-gonder.mjs <slug> --gonder    gönderir
//   node bildirim-gonder.mjs --yeni <commit>    o commit'ten bu yana eklenen strateji(ler) (.github/workflows/bildirim.yml)
// Anahtar repoda durmaz: FIREBASE_SERVICE_ACCOUNT (hizmet hesabı JSON'ı, GitHub secret).
// Strateji sitede yayında değilse gönderilmez; uygulama onu dokununca siteden indirir.
import { execFileSync } from "node:child_process";
import { createSign } from "node:crypto";
import fs from "node:fs";

const args = process.argv.slice(2);
const send = args.includes("--gonder");
const since = args.includes("--yeni") ? args[args.indexOf("--yeni") + 1] : null;
const read = file => JSON.parse(fs.readFileSync(new URL(`content/${file}`, import.meta.url), "utf8"));
const base = read("strategies.json").strategies;
const texts = { tr: {}, en: read("en/strategies.json").strategies, es: read("es/strategies.json").strategies };
const fail = message => { console.error(message); process.exit(1); };

let picked;
if (since) {
  if (!/^[0-9a-f]{7,40}$/.test(since) || /^0+$/.test(since)) { console.log("Önceki sürüm bilinmiyor, bildirim gönderilmiyor."); process.exit(0); }
  const before = JSON.parse(execFileSync("git", ["show", `${since}:content/strategies.json`], { encoding: "utf8", maxBuffer: 64e6 }));
  const old = new Set(before.strategies.map(s => s.id));
  picked = base.filter(s => !old.has(s.id));
  if (!picked.length) { console.log("Yeni strateji yok, bildirim gönderilmiyor."); process.exit(0); }
} else {
  const slug = args.find(a => !a.startsWith("--"));
  picked = base.filter(s => s.slug === slug);
  if (!picked.length) fail(`Strateji bulunamadı: ${slug ?? "(slug yazılmadı)"}`);
}

const HEAD = { tr: "Yeni strateji", en: "New strategy", es: "Nueva estrategia" };
const MANY = { tr: n => `${n} yeni strateji eklendi`, en: n => `${n} new strategies added`, es: n => `${n} estrategias nuevas` };
const item = (s, lang) => ({ ...s, ...texts[lang][s.id] });
const messages = ["tr", "en", "es"].map(lang => {
  const list = picked.map(s => item(s, lang));
  return {
    topic: `yeni-${lang}`,
    notification: list.length === 1 ? { title: `${HEAD[lang]}: ${list[0].title}`, body: list[0].summary }
      : { title: MANY[lang](list.length), body: list.map(s => s.title).join(" · ") },
    data: { route: list.length === 1 ? `/strateji/${list[0].slug}` : "/stratejiler" },
    // One notification per strategy, however often it is sent; dropped if the phone is off for over two days.
    apns: {
      headers: { "apns-collapse-id": picked[0].id.slice(0, 60), "apns-expiration": String(Math.floor(Date.now() / 1000) + 2 * 86_400) },
      payload: { aps: { sound: "default" } },
    },
  };
});
for (const m of messages) console.log(`${m.topic}\n  ${m.notification.title}\n  ${m.notification.body}\n  → ${m.data.route}`);
if (!send) { console.log("\nDeneme: hiçbir şey gönderilmedi. Göndermek için --gonder ekle."); process.exit(0); }

// On the site in every language? After a push the deploy may still be on its way: wait up to 40 minutes.
const live = async () => {
  const pages = await Promise.all(["tr", "en", "es"].map(lang => fetch(`https://modagir.app/content/${lang}/strategies.json`, { cache: "no-store" }).then(r => r.text(), () => "")));
  return picked.every(s => pages.every(text => text.includes(`"${s.id}"`)));
};
for (let left = since ? 40 : 1; !(await live()); left--) {
  if (left <= 1) fail("Strateji henüz modagir.app'te yok: önce npm run deploy. Bildirim gönderilmedi.");
  console.log("Siteye çıkması bekleniyor…");
  await new Promise(done => setTimeout(done, 60_000));
}

if (!process.env.FIREBASE_SERVICE_ACCOUNT) fail("FIREBASE_SERVICE_ACCOUNT yok. Bildirim gönderilmedi.");
const account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
const part = value => Buffer.from(JSON.stringify(value)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const claim = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: account.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 600 })}`;
const assertion = `${claim}.${createSign("RSA-SHA256").update(claim).sign(account.private_key, "base64url")}`;
const { access_token: token } = await (await fetch("https://oauth2.googleapis.com/token", {
  method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
})).json();
if (!token) fail("Google anahtarı kabul etmedi. Bildirim gönderilmedi.");

let failed = 0;
for (const message of messages) {
  const answer = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ message }),
  });
  if (!answer.ok) failed++;
  console.log(message.topic, answer.ok ? "gönderildi" : `HATA ${answer.status}: ${(await answer.json()).error?.message}`);
}
process.exit(failed ? 1 : 0);
