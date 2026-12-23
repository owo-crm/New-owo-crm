// Szablon zwykłego listu OWO Ads. Tło ze s. 5 Księgi marki V8 (poświata + rozmyty sygnet) jako tło całego listu,
// żywy tekst na nim. Układ wzorowany na spokojnych listach z Pinteresta: dużo powietrza, duży tekst o zwykłej grubości,
// drobne podpisy kapitalikami, podpis jak wizytówka (duże imię, podkreślony mail, dane w dwóch kolumnach).
// node sites/owoads/mail/szablon/build.mjs [--img]   → gotowe/list-*.html i podpis-*.html (+ img/ z Playwrightem)
// Gdzie poczta nie pokazuje obrazków w tle (stary Outlook), zostaje ciemny fiolet: tekst nadal czytelny.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DIR = fileURLToPath(new URL(".", import.meta.url));
const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const IMG = process.env.MAIL_IMG ?? "https://owocrm.com/ads/mail";
const DEEP = "#0C0A22";
const C = { bone: "#EDEDE8", text: "#DCDCE4", mut: "#8F8CA8", lilac: "#B9AEFF", line: "#2C2950" };
const PEOPLE = [
  { id: "nikon", name: "Nikon [Nazwisko]", role: "[Stanowisko]" },
  { id: "ivan", name: "Ivan Tarasiuk", role: "Founder &amp; CEO" },
  { id: "artem", name: "Artem [Nazwisko]", role: "[Stanowisko]" },
];

if (process.argv.includes("--img")) {
  const { chromium } = await import("playwright");
  const b64 = (buf, t) => `data:${t};base64,${Buffer.from(buf).toString("base64")}`;
  const svg = (f, c) => b64(readFileSync(`${ROOT}docs/brand/logo/${f}`, "utf8").replace(/#fff(fff)?\b/gi, c), "image/svg+xml");
  const grain = (w, h, o) => `<svg width="${w}" height="${h}" style="position:absolute;left:0;top:0;mix-blend-mode:overlay;opacity:${o}"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="1.05" numOctaves="3" seed="7" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.7" intercept="-.35"/><feFuncG type="linear" slope="1.7" intercept="-.35"/><feFuncB type="linear" slope="1.7" intercept="-.35"/></feComponentTransfer></filter><rect width="${w}" height="${h}" filter="url(#g)"/></svg>`;
  const glow = (x, y, w, h, c, blur, o = 1) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${c};filter:blur(${blur}px);opacity:${o}"></div>`;
  const ease = `${DEEP}00 0%,${DEEP}1a 18%,${DEEP}4d 36%,${DEEP}99 55%,${DEEP}d9 72%,${DEEP}f5 86%,${DEEP} 100%`;
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const shot = async (w, h, bg, html, file) => {
    const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await pg.setContent(`<style>body{margin:0;width:${w}px;height:${h}px;position:relative;overflow:hidden;background:${bg}}</style>${html}`);
    await pg.waitForTimeout(250);
    await pg.screenshot({ path: `${DIR}img/${file}`, omitBackground: bg === "transparent", ...(file.endsWith(".jpg") ? { type: "jpeg", quality: 86 } : {}) });
    await pg.close();
  };
  mkdirSync(`${DIR}img`, { recursive: true });
  await Promise.all([
    // Góra listu: lila poświata, wielki rozmyty sygnet po prawej, płynne przejście w DEEP. Jasne plamy tylko nad powitaniem.
    shot(600, 440, DEEP, `
${glow(-200, -210, 560, 400, "#BBA9EC", 90, 0.95)}${glow(-60, 40, 640, 380, "#5141DE", 90, 0.85)}${glow(360, -100, 400, 700, "#18124A", 70, 0.9)}
<img src="${svg("owo_mascot_white.svg", "#CFCFD6")}" style="position:absolute;left:338px;top:-176px;height:860px;filter:blur(10px)">
<div style="position:absolute;left:0;top:110px;width:600px;height:250px;background:linear-gradient(180deg,${ease})"></div>
<div style="position:absolute;left:0;top:360px;width:600px;height:80px;background:${DEEP}"></div>${grain(600, 440, 0.55)}`, "list-tlo.jpg"),
    // Dół listu: słaba poświata spod podpisu (jak rewers wizytówki), bez jasnych plam.
    shot(600, 320, DEEP, `<div style="position:absolute;left:0;top:0;width:600px;height:120px;background:${DEEP}"></div>
${glow(-120, 240, 840, 260, "#3B2FB8", 80, 0.75)}${glow(60, 300, 480, 160, "#6C5CFF", 70, 0.55)}${grain(600, 320, 0.55)}`, "list-dol.jpg"),
    shot(300, 300, DEEP, grain(300, 300, 0.55), "list-ziarno.jpg"),
    shot(120, 45, "transparent", `<img src="${svg("owo_logo_white.svg", C.bone)}" style="position:absolute;left:0;top:0;width:120px">`, "list-logo.png"),
    shot(14, 20, "transparent", `<img src="${svg("owo_mascot_white.svg", C.bone)}" style="position:absolute;left:0;top:0;height:20px">`, "list-sygnet.png"),
  ]);
  await browser.close();
}

const T = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
const F = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif";
const cap = (c) => `font-size:11px;line-height:16px;letter-spacing:.1em;color:${c}`;
const gap = (h) => `<div style="height:${h}px;line-height:${h}px;font-size:0">&nbsp;</div>`;
const bg = (f, pos) => `background="${IMG}/${f}" style="background-image:url(${IMG}/${f});background-repeat:no-repeat;background-position:${pos};background-size:100% auto`;
const para = (t, m = 22) => `<p style="margin:0 0 ${m}px;font-size:17px;line-height:29px;color:${C.text}">${t}</p>`;

// Podpis jak wizytówka z Pinteresta: duże imię, podkreślony mail, dane w dwóch kolumnach z małymi etykietami.
const field = (label, value) => `<td valign="top" width="50%" style="width:50%;padding-right:12px"><div style="${cap(C.mut)}">${label}</div><div style="padding-top:4px;font-size:15px;line-height:22px;color:${C.bone}">${value}</div></td>`;
const sign = (p) => `<div style="font-size:34px;line-height:38px;letter-spacing:-.02em;color:${C.bone}">${p.name}</div>
<div style="padding-top:10px;font-size:17px;line-height:24px"><a href="mailto:${p.id}@owoads.com" style="color:${C.bone};text-decoration:underline">${p.id}@owoads.com</a></div>
<table ${T} width="100%" style="width:100%;margin-top:26px"><tr>${field("TELEFON", "+48 [000 000 000]")}${field("STANOWISKO", `${p.role}, OWO Ads`)}</tr></table>`;

const letter = (p) => `<table ${T} width="100%" bgcolor="${DEEP}" background="${IMG}/list-ziarno.jpg" style="width:100%;background-color:${DEEP};background-image:url(${IMG}/list-ziarno.jpg);${F}"><tr><td align="center">
<table ${T} width="600" style="width:100%;max-width:600px;text-align:left">
<tr><td ${bg("list-tlo.jpg", "center top")};padding:36px 40px 0">
<table ${T} width="100%" style="width:100%"><tr>
<td valign="top"><img src="${IMG}/list-logo.png" width="120" height="45" alt="OWO ADS" style="display:block;border:0;width:120px;height:45px;color:${C.bone};font-size:20px;font-weight:bold"></td>
<td valign="top" align="right" style="${cap(C.bone)};padding-top:6px">[ LIST ]</td></tr></table>
${gap(176)}
<div style="font-size:40px;line-height:46px;letter-spacing:-.025em;color:${C.bone}">Cześć <span style="color:${C.lilac}">[Imię]</span>,</div>
${gap(26)}
${para("dziękuję za rozmowę. Zapisuję najważniejsze rzeczy, żeby nic nam nie uciekło.")}
${para("[Tu piszesz normalnie, ile potrzebujesz.]")}
${para("Jeśli coś jest niejasne, po prostu odpisz albo zadzwoń.")}
${para("Pozdrawiam,", 0)}
${gap(64)}
</td></tr>
<tr><td ${bg("list-dol.jpg", "center bottom")};padding:0 40px 36px">
<div style="border-top:1px solid ${C.line};font-size:0;line-height:0">&nbsp;</div>
${gap(34)}
${sign(p)}
${gap(64)}
<table ${T} width="100%" style="width:100%"><tr>
<td valign="middle" style="${cap(C.bone)}">GDAŃSK / GDYNIA / SOPOT</td>
<td valign="middle" align="right" width="14" style="width:14px;font-size:0;line-height:0"><img src="${IMG}/list-sygnet.png" width="14" height="20" alt="" style="display:block;border:0"></td></tr></table>
</td></tr>
</table></td></tr></table>`;

// Osobny podpis do odpowiedzi: ten sam blok na ciemnym tle.
const signature = (p) => `<table ${T} width="100%" bgcolor="${DEEP}" style="width:100%;max-width:520px;background:${DEEP};${F}"><tr><td style="padding:30px 32px 32px">
<img src="${IMG}/list-logo.png" width="120" height="45" alt="OWO ADS" style="display:block;border:0;width:120px;height:45px;color:${C.bone};font-weight:bold">
${gap(28)}${sign(p)}</td></tr></table>`;

const page = (title, body) => `<!DOCTYPE html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title></head>
<body style="margin:0;background:${DEEP}">
${body}
</body></html>
`;
mkdirSync(`${DIR}gotowe`, { recursive: true });
for (const p of PEOPLE) {
  writeFileSync(`${DIR}gotowe/list-${p.id}.html`, page("List OWO Ads", letter(p)));
  writeFileSync(`${DIR}gotowe/podpis-${p.id}.html`, page("Podpis OWO Ads", signature(p)));
}
console.log("Szablony → sites/owoads/mail/szablon/gotowe");
