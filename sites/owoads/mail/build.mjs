// Szablon zwykłego listu OWO Ads (pisanego ręcznie, nie automat z CRM). Ta sama rodzina co raport: docs/brand/mail-d.html.
// Uruchom: node sites/owoads/mail/build.mjs [--img]   (--img rysuje obrazki, wymaga Playwrighta)
// Poczta wycina <style>, pozycjonowanie i fonty, dlatego: tabele, style inline, a baner z Panchang jest obrazkiem.
// Zaokrąglona góra białej kartki, która wjeżdża na baner, też jest na obrazku.
// Obrazki muszą być publiczne: build:ads kopiuje je do /ads/mail/. Nazwa baner.png jest stała: nowa pora roku (SEASON=wiosna … --img)
// zmienia znaczek też w szablonach już zapisanych w Zoho.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DIR = fileURLToPath(new URL(".", import.meta.url));
const BRAND = fileURLToPath(new URL("../../../docs/brand/", import.meta.url));
const IMG = process.env.MAIL_IMG ?? "https://owocrm.com/ads/mail";
const SEASON = process.env.SEASON ?? "zima"; // zima | wiosna | lato | jesien
const FONT = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif";
const C = { mid: "#05051A", blue: "#4B5BFF", line: "#E1E3EE", soft: "#F5F6FA", page: "#DFE2EA", onDark: "#B9BCD8" };

// Dane w nawiasach uzupełnia właściciel skrzynki.
const PEOPLE = [
  { id: "nikon", name: "Nikon [Nazwisko]", role: "[Stanowisko]" },
  { id: "ivan", name: "Ivan Tarasiuk", role: "Founder &amp; CEO" },
  { id: "artem", name: "Artem [Nazwisko]", role: "[Stanowisko]" },
];

const T = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';

// Ciemna wizytówka: zamyka list, a w odpowiedziach służy sama jako podpis.
const card = (p, radius) => `<table ${T} width="100%" bgcolor="${C.mid}" style="width:100%;background:${C.mid};border-radius:${radius};${FONT}">
<tr>
<td valign="top" style="padding:30px 0 30px 28px">
<div style="font-size:22px;line-height:28px;font-weight:bold;letter-spacing:-.01em;color:#FFFFFF">${p.name}</div>
<div style="font-size:14px;line-height:20px;color:${C.onDark}">${p.role}, OWO Ads</div>
<div style="padding-top:16px;font-size:16px;line-height:25px;color:#FFFFFF">+48 [000 000 000]<br><a href="mailto:${p.id}@owoads.com" style="color:#FFFFFF;text-decoration:none">${p.id}@owoads.com</a></div>
</td>
<td width="132" valign="bottom" align="right" style="width:132px;font-size:0;line-height:0"><img src="${IMG}/rog.png" width="132" height="132" alt="" style="display:block;border:0;width:132px;height:132px;border-radius:0 0 22px 0"></td>
</tr>
</table>`;

const step = (what, when, last) => {
  const td = `padding:13px 0;${last ? "" : `border-bottom:1px solid ${C.line};`}font-size:16px;line-height:23px;color:${C.mid}`;
  return `<tr><td style="${td}">${what}</td><td align="right" valign="top" style="${td};padding-left:12px;font-weight:bold;white-space:nowrap">${when}</td></tr>`;
};

const P = `margin:0 0 18px;font-size:16px;line-height:26px;color:${C.mid}`;
const letter = (p) => `<table ${T} width="100%" bgcolor="${C.page}" style="width:100%;background:${C.page};${FONT}">
<tr><td align="center" style="padding:24px 12px">
<table ${T} width="600" bgcolor="#FFFFFF" style="width:100%;max-width:600px;background:#FFFFFF;border-radius:22px;text-align:left">
<tr><td bgcolor="${C.mid}" style="background:${C.mid};border-radius:22px 22px 0 0;font-size:0;line-height:0"><img src="${IMG}/baner.png" width="600" alt="OWO ADS. Głośniej niż reszta." style="display:block;border:0;width:100%;height:auto;border-radius:22px 22px 0 0;color:#FFFFFF;font-size:22px;line-height:60px;font-weight:bold"></td></tr>
<tr><td align="center" style="padding:4px 28px 0">
<div style="font-size:30px;line-height:38px;font-weight:bold;letter-spacing:-.02em;color:${C.mid}">Cześć <span style="color:${C.blue}">[Imię]</span>,</div>
<table ${T} width="100%" bgcolor="${C.soft}" style="width:100%;margin-top:18px;background:${C.soft};border-radius:10px"><tr>
<td style="padding:14px 0 14px 16px;font-size:14px;line-height:20px;font-weight:bold;color:${C.mid}">Temat:</td>
<td align="right" style="padding:14px 16px 14px 12px;font-size:14px;line-height:20px;color:${C.mid}">[czego dotyczy list]</td>
</tr></table>
</td></tr>
<tr><td style="padding:30px 28px 14px">
<p style="${P}">dziękuję za rozmowę. Zapisuję najważniejsze rzeczy, żeby nic nam nie uciekło.</p>
<p style="${P}">[Tu dwa lub trzy zdania o tym, co ustaliliście.]</p>
</td></tr>
<tr><td bgcolor="${C.soft}" style="background:${C.soft};padding:26px 28px 16px">
<div style="font-size:12px;line-height:16px;font-weight:bold;letter-spacing:.14em;color:${C.blue}">CO DALEJ</div>
<table ${T} width="100%" style="width:100%;margin-top:6px">
${step("Wysyłamy [co]", "[data]")}
${step("Czekamy na [co] od Ciebie", "[data]")}
${step("Startujemy", "[data]", true)}
</table>
</td></tr>
<tr><td style="padding:30px 28px 14px">
<p style="${P}">Coś się nie zgadza albo masz pytanie? Odpisz na ten list albo zadzwoń.</p>
<p style="${P}">Pozdrawiam</p>
</td></tr>
<tr><td bgcolor="${C.mid}" style="background:${C.mid};border-radius:0 0 22px 22px">
${card(p, "0 0 22px 22px")}
</td></tr>
</table>
</td></tr>
</table>`;

const signature = (p) => `<table ${T} width="440" style="width:100%;max-width:440px"><tr><td>
${card(p, "22px")}
</td></tr></table>`;

const page = (title, body) => `<!DOCTYPE html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title></head>
<body style="margin:0">
${body}
</body></html>
`;

if (process.argv.includes("--img")) {
  const { chromium } = await import("playwright");
  const uri = (f, type) => `data:${type};base64,${readFileSync(BRAND + f).toString("base64")}`;
  const svg = (f) => uri(f, "image/svg+xml");
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const shot = async (w, h, html, file) => {
    const pg = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await pg.setContent(`<style>@font-face{font-family:Panchang;src:url(${uri("fonts/panchang-800.woff2", "font/woff2")});font-weight:800}@font-face{font-family:Switzer;src:url(${uri("fonts/switzer-500.woff2", "font/woff2")});font-weight:500}*{box-sizing:border-box}body{margin:0;width:${w}px;height:${h}px;position:relative;overflow:hidden;background:${C.mid};color:#fff}body>*{position:absolute}</style>${html}`);
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForTimeout(200);
    await pg.screenshot({ path: `${DIR}img/${file}` });
    await pg.close();
  };
  mkdirSync(`${DIR}img`, { recursive: true });
  await shot(600, 356, `
<div style="right:0;top:0;width:142px;height:84px;background:${C.blue};border-radius:0 0 0 84px"></div>
<div style="left:0;bottom:0;width:112px;height:96px;background:${C.blue};border-radius:0 96px 0 0"></div>
<img src="${svg(`season/${SEASON}.svg`)}" style="right:32px;top:18px;width:42px">
<img src="${svg("logo/owo_logo_white.svg")}" style="left:204px;top:36px;width:192px">
<div style="left:0;width:600px;top:140px;text-align:center;font:800 42px/1.16 Panchang;letter-spacing:-.005em">GŁOŚNIEJ<br>NIŻ RESZTA</div>
<div style="left:0;width:600px;top:252px;text-align:center;font:500 20px/1.3 Switzer;color:${C.onDark}">Reklama, strony, filmy i CRM</div>
<div style="left:0;width:600px;top:320px;height:60px;background:#fff;border-radius:28px 28px 0 0"></div>`, `baner.png`);
  await shot(132, 132, `
<div style="right:0;bottom:0;width:112px;height:92px;background:${C.blue};border-radius:92px 0 0 0"></div>
<img src="${svg("logo/owo_mascot_white.svg")}" style="right:26px;bottom:20px;height:42px">`, "rog.png");
  await b.close();
}

mkdirSync(`${DIR}gotowe`, { recursive: true });
for (const p of PEOPLE) {
  writeFileSync(`${DIR}gotowe/list-${p.id}.html`, page("List OWO Ads", letter(p)));
  writeFileSync(`${DIR}gotowe/podpis-${p.id}.html`, page("Podpis OWO Ads", signature(p)));
}
console.log("Szablony → sites/owoads/mail/gotowe");
