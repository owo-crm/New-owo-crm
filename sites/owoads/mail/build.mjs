// Szablon zwykłego listu OWO Ads (nie automaty z CRM): nagłówek, tekst, podpis.
// Uruchom: node sites/owoads/mail/build.mjs [--img]   (--img rysuje też nagłówek i sygnet, wymaga Playwrighta)
// Style tylko inline i tabele: klienci poczty wycinają <style>. Logo jest wtopione w obrazek z tłem,
// więc nie znika w ciemnym motywie. Obrazki muszą być publiczne: /ads/mail/ (kopiuje je build:ads).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DIR = fileURLToPath(new URL(".", import.meta.url));
const LOGO = fileURLToPath(new URL("../../../docs/brand/logo/", import.meta.url));
const IMG = process.env.MAIL_IMG ?? "https://owocrm.com/ads/mail";
const FONT = "font-family:'General Sans','Helvetica Neue',Helvetica,Arial,sans-serif";

// Dane w nawiasach uzupełnia właściciel skrzynki.
const PEOPLE = [
  { id: "nikon", name: "Nikon [Nazwisko]", role: "[Stanowisko]" },
  { id: "ivan", name: "Ivan Tarasiuk", role: "Founder &amp; CEO" },
  { id: "artem", name: "Artem [Nazwisko]", role: "[Stanowisko]" },
];

const link = "color:#2B2BFF;text-decoration:none";
const sign = (p) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;${FONT};color:#121217">
<tr>
<td valign="top" style="padding:0 18px 0 0"><img src="${IMG}/sygnet.png" width="64" height="64" alt="OWO Ads" style="display:block;border:0;width:64px;height:64px"></td>
<td valign="top" style="font-size:15px;line-height:23px">
<div style="font-size:17px;line-height:22px;font-weight:bold">${p.name}</div>
<div style="color:#4A4A55">${p.role}, OWO Ads</div>
<div style="padding-top:10px">+48 [000 000 000]</div>
<div><a href="mailto:${p.id}@owoads.com" style="${link}">${p.id}@owoads.com</a></div>
<div style="padding-top:12px;font-size:12px;line-height:16px;font-weight:bold;letter-spacing:.065em;color:#4A4A55">GŁOŚNIEJ NIŻ RESZTA.</div>
</td>
</tr>
</table>`;

const P = "margin:0 0 18px";
const letter = (p) => `<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;width:100%;max-width:600px;${FONT};color:#121217">
<tr><td bgcolor="#04040C" style="background:#04040C"><img src="${IMG}/naglowek.jpg" width="600" alt="OWO ADS" style="display:block;border:0;width:100%;height:auto;color:#EDEDE8;font-size:22px;font-weight:bold"></td></tr>
<tr><td style="padding:36px 4px 0;font-size:16px;line-height:26px">
<p style="${P}">Dzień dobry,</p>
<p style="${P}">dziękuję za rozmowę. Najważniejsze ustalenia: [jedno lub dwa zdania].</p>
<p style="margin:0 0 6px;font-weight:bold">Co dalej</p>
<ol style="margin:0 0 18px;padding:0 0 0 22px">
<li style="padding:0 0 4px 4px">Do [data] wysyłamy [co].</li>
<li style="padding:0 0 4px 4px">Potrzebujemy od Państwa [czego].</li>
</ol>
<p style="${P}">Jeśli coś wymaga zmiany, wystarczy odpisać na tę wiadomość.</p>
<p style="margin:0 0 28px">Pozdrawiam</p>
</td></tr>
<tr><td style="padding:24px 4px 8px;border-top:1px solid #C4C4CC">
${sign(p)}
</td></tr>
</table>`;

const page = (title, body) => `<!DOCTYPE html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title></head>
<body style="margin:16px">
${body}
</body></html>
`;

if (process.argv.includes("--img")) {
  const { chromium } = await import("playwright");
  const uri = (f, fill) => `data:image/svg+xml;base64,${Buffer.from(fill(readFileSync(LOGO + f, "utf8"))).toString("base64")}`;
  const bone = (s) => s.replace(/#fff(fff)?\b|\bwhite\b/gi, "#EDEDE8");
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const pg = await b.newPage({ viewport: { width: 600, height: 160 }, deviceScaleFactor: 2 });
  await pg.setContent(`<body style="margin:0;width:600px;height:160px;position:relative;overflow:hidden;background:#04040C">
<div style="position:absolute;left:300px;top:-120px;width:420px;height:400px;background:#17176a;filter:blur(50px)"></div>
<div style="position:absolute;left:432px;top:-120px;width:84px;height:400px;background:#5a6cff;filter:blur(34px)"></div>
<svg style="position:absolute;inset:0;mix-blend-mode:overlay;opacity:.8" width="600" height="160"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix type="saturate" values="0"/></filter><rect width="600" height="160" filter="url(#g)"/></svg>
<img src="${uri("owo_logo_white.svg", bone)}" style="position:absolute;left:34px;top:41px;width:208px"></body>`);
  await pg.waitForTimeout(300);
  await pg.screenshot({ path: `${DIR}img/naglowek.jpg`, type: "jpeg", quality: 84 });
  const t = await b.newPage({ viewport: { width: 64, height: 64 }, deviceScaleFactor: 3 });
  await t.setContent(`<body style="margin:0"><div style="width:64px;height:64px;border-radius:15px;background:#2B2BFF;display:grid;place-items:center"><img src="${uri("owo_mascot_white.svg", bone)}" style="height:38px"></div>`);
  await t.waitForTimeout(300);
  await t.screenshot({ path: `${DIR}img/sygnet.png`, omitBackground: true });
  await b.close();
}

mkdirSync(`${DIR}gotowe`, { recursive: true });
for (const p of PEOPLE) {
  writeFileSync(`${DIR}gotowe/list-${p.id}.html`, page("List OWO Ads", letter(p)));
  writeFileSync(`${DIR}gotowe/podpis-${p.id}.html`, page("Podpis OWO Ads", sign(p)));
}
console.log("Szablony → sites/owoads/mail/gotowe");
