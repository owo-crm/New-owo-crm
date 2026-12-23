// Szablon zwykłego listu OWO Ads. Tło ze s. 5 Księgi marki V8 (poświata + rozmyty sygnet) jako tło całego listu,
// żywy tekst na nim. Układ wzorowany na spokojnych listach z Pinteresta: dużo powietrza, duży tekst o zwykłej grubości,
// drobne podpisy kapitalikami, podpis jak wizytówka (duże imię, podkreślony mail, dane w dwóch kolumnach).
// Warianty: poswiata (tło s. 5), papier (Bone), papier-smuga (Bone + smuga), void (czerń), electric (Electric), smuga (s. 17/19).
// node sites/owoads/mail/szablon/build.mjs [--img]   → gotowe/<wariant>-list-*.html i <wariant>-podpis-*.html (+ img/ z Playwrightem)
// Gdzie poczta nie pokazuje obrazków w tle (stary Outlook), zostaje ciemny fiolet: tekst nadal czytelny.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DIR = fileURLToPath(new URL(".", import.meta.url));
const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const IMG = process.env.MAIL_IMG ?? "https://owocrm.com/ads/mail";
const DEEP = "#0C0A22";
const C = { bone: "#EDEDE8" };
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
    shot(120, 45, "transparent", `<img src="${svg("owo_logo_white.svg", "#07070A")}" style="position:absolute;left:0;top:0;width:120px">`, "list-logo-void.png"),
    shot(14, 20, "transparent", `<img src="${svg("owo_mascot_white.svg", "#07070A")}" style="position:absolute;left:0;top:0;height:20px">`, "list-sygnet-void.png"),
    // s. 17/19: pionowa smuga światła #5A6CFF na #04040C, wygaszona w dół.
    shot(600, 440, "#04040C", `${glow(380, -100, 70, 640, "#5A6CFF", 30)}${glow(310, -100, 220, 640, "#2430C8", 60, 0.5)}${glow(508, -100, 34, 640, "#8FA0D8", 26, 0.4)}
<div style="position:absolute;left:0;top:110px;width:600px;height:250px;background:linear-gradient(180deg,${ease.replaceAll(DEEP, "#04040C")})"></div>
<div style="position:absolute;left:0;top:360px;width:600px;height:80px;background:#04040C"></div>${grain(600, 440, 0.6)}`, "smuga-tlo.jpg"),
    shot(300, 300, "#04040C", grain(300, 300, 0.6), "smuga-ziarno.jpg"),
    // Smuga na jasnym tle (papier): ta sama pionowa smuga Electric, wygaszona w Bone. Ziarno tylko w świetle, żeby dół był czystym Bone.
    shot(600, 440, "#EDEDE8", `<div style="position:absolute;left:0;top:0;width:600px;height:440px;-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 14%,#000 86%,transparent 100%)">${glow(-80, -160, 760, 300, "#6B6BFF", 70, 0.55)}${glow(-40, -120, 680, 200, "#2B2BFF", 50, 0.75)}
${glow(60, -100, 40, 440, "#2B2BFF", 22, 0.5)}${glow(250, -100, 56, 460, "#2B2BFF", 26, 0.6)}${glow(430, -100, 36, 420, "#2B2BFF", 22, 0.5)}${glow(540, -100, 24, 380, "#A9A9FF", 18, 0.6)}
</div>
<div style="position:absolute;left:0;top:90px;width:600px;height:270px;background:linear-gradient(180deg,${ease.replaceAll(DEEP, "#EDEDE8")})"></div>
<div style="position:absolute;left:0;top:360px;width:600px;height:80px;background:#EDEDE8"></div>
<div style="position:absolute;left:0;top:0;width:600px;height:440px;-webkit-mask-image:linear-gradient(180deg,#000 0%,#000 25%,transparent 65%),linear-gradient(90deg,transparent 0%,#000 14%,#000 86%,transparent 100%);-webkit-mask-composite:source-in">${grain(600, 440, 0.35)}</div>`, "papier-smuga-tlo.jpg"),
    shot(300, 300, "#07070A", grain(300, 300, 0.5), "void-ziarno.jpg"),
    shot(14, 20, "transparent", `<img src="${svg("owo_mascot_white.svg", C.bone)}" style="position:absolute;left:0;top:0;height:20px">`, "list-sygnet.png"),
  ]);
  await browser.close();
}

// Warianty: każdy to tylko kolory i (opcjonalnie) tło górnej części. Układ wspólny.
const V = {
  poswiata: { bg: DEEP, tile: "list-ziarno.jpg", top: "list-tlo.jpg", bottom: "list-dol.jpg", logo: "list-logo.png", syg: "list-sygnet.png", ink: "#EDEDE8", text: "#DCDCE4", mut: "#8F8CA8", acc: "#B9AEFF", line: "#2C2950", gapTop: 176 },
  papier: { bg: "#EDEDE8", logo: "list-logo-void.png", syg: "list-sygnet-void.png", ink: "#07070A", text: "#1C1C22", mut: "#4A4A55", acc: "#2B2BFF", line: "#C4C4CC", gapTop: 96 },
  "papier-smuga": { bg: "#EDEDE8", top: "papier-smuga-tlo.jpg", logo: "list-logo-void.png", syg: "list-sygnet-void.png", ink: "#07070A", text: "#1C1C22", mut: "#4A4A55", acc: "#2B2BFF", line: "#C4C4CC", gapTop: 176 },
  void: { bg: "#07070A", tile: "void-ziarno.jpg", logo: "list-logo.png", syg: "list-sygnet.png", ink: "#EDEDE8", text: "#C4C4CC", mut: "#8C8C96", acc: "#6B6BFF", line: "#2A2A33", gapTop: 96 },
  electric: { bg: "#2B2BFF", logo: "list-logo.png", syg: "list-sygnet.png", ink: "#EDEDE8", text: "#EDEDE8", mut: "#CFCFFF", acc: "#EDEDE8", line: "#6B6BFF", gapTop: 96, under: true },
  smuga: { bg: "#04040C", tile: "smuga-ziarno.jpg", top: "smuga-tlo.jpg", logo: "list-logo.png", syg: "list-sygnet.png", ink: "#EDEDE8", text: "#C4C4CC", mut: "#8C8C96", acc: "#8FA0FF", line: "#1F2040", gapTop: 176 },
};
const T = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
const F = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif";
const cap = (c) => `font-size:11px;line-height:16px;letter-spacing:.1em;color:${c}`;
const gap = (h) => `<div style="height:${h}px;line-height:${h}px;font-size:0">&nbsp;</div>`;
const bgAttr = (f, pos) => (f ? `background="${IMG}/${f}" style="background-image:url(${IMG}/${f});background-repeat:no-repeat;background-position:${pos};background-size:100% auto;` : `style="`);
const para = (v, t, m = 22) => `<p style="margin:0 0 ${m}px;font-size:17px;line-height:29px;color:${v.text}">${t}</p>`;

// Podpis jak wizytówka: duże imię, podkreślony mail, dane w dwóch kolumnach z małymi etykietami.
const field = (v, label, value) => `<td valign="top" width="50%" style="width:50%;padding-right:12px"><div style="${cap(v.mut)}">${label}</div><div style="padding-top:4px;font-size:15px;line-height:22px;color:${v.ink}">${value}</div></td>`;
const sign = (p, v) => `<div style="font-size:34px;line-height:38px;letter-spacing:-.02em;color:${v.ink}">${p.name}</div>
<div style="padding-top:10px;font-size:17px;line-height:24px"><a href="mailto:${p.id}@owoads.com" style="color:${v.ink};text-decoration:underline">${p.id}@owoads.com</a></div>
<table ${T} width="100%" style="width:100%;margin-top:26px"><tr>${field(v, "TELEFON", "+48 [000 000 000]")}${field(v, "STANOWISKO", `${p.role}, OWO Ads`)}</tr></table>`;
const logo = (v) => `<img src="${IMG}/${v.logo}" width="120" height="45" alt="OWO ADS" style="display:block;border:0;width:120px;height:45px;color:${v.ink};font-size:20px;font-weight:bold">`;
const name = (v) => (v.under ? `<span style="text-decoration:underline">[Imię]</span>` : `<span style="color:${v.acc}">[Imię]</span>`);

const letter = (p, v) => `<table ${T} width="100%" bgcolor="${v.bg}"${v.tile ? ` background="${IMG}/${v.tile}"` : ""} style="width:100%;background-color:${v.bg};${v.tile ? `background-image:url(${IMG}/${v.tile});` : ""}${F}"><tr><td align="center">
<table ${T} width="600" style="width:100%;max-width:600px;text-align:left">
<tr><td ${bgAttr(v.top, "center top")}padding:36px 40px 0">
<table ${T} width="100%" style="width:100%"><tr>
<td valign="top">${logo(v)}</td>
<td valign="top" align="right" style="${cap(v.ink)};padding-top:6px">[ LIST ]</td></tr></table>
${gap(v.gapTop)}
<div style="font-size:40px;line-height:46px;letter-spacing:-.025em;color:${v.ink}">Cześć ${name(v)},</div>
${gap(26)}
${para(v, "dziękuję za rozmowę. Zapisuję najważniejsze rzeczy, żeby nic nam nie uciekło.")}
${para(v, "[Tu piszesz normalnie, ile potrzebujesz.]")}
${para(v, "Jeśli coś jest niejasne, po prostu odpisz albo zadzwoń.")}
${para(v, "Pozdrawiam,", 0)}
${gap(64)}
</td></tr>
<tr><td ${bgAttr(v.bottom, "center bottom")}padding:0 40px 36px">
<div style="border-top:1px solid ${v.line};font-size:0;line-height:0">&nbsp;</div>
${gap(34)}
${sign(p, v)}
${gap(64)}
<table ${T} width="100%" style="width:100%"><tr>
<td valign="middle" style="${cap(v.ink)}">GDAŃSK / GDYNIA / SOPOT</td>
<td valign="middle" align="right" width="14" style="width:14px;font-size:0;line-height:0"><img src="${IMG}/${v.syg}" width="14" height="20" alt="" style="display:block;border:0"></td></tr></table>
</td></tr>
</table></td></tr></table>`;

// Osobny podpis do odpowiedzi: ten sam blok w kolorach wariantu.
const signature = (p, v) => `<table ${T} width="100%" bgcolor="${v.bg}" style="width:100%;max-width:520px;background:${v.bg};${F}"><tr><td style="padding:30px 32px 32px">
${logo(v)}${gap(28)}${sign(p, v)}</td></tr></table>`;

const page = (title, body, bg) => `<!DOCTYPE html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title></head>
<body style="margin:0;background:${bg}">
${body}
</body></html>
`;
mkdirSync(`${DIR}gotowe`, { recursive: true });
for (const [k, v] of Object.entries(V)) for (const p of PEOPLE) {
  writeFileSync(`${DIR}gotowe/${k}-list-${p.id}.html`, page("List OWO Ads", letter(p, v), v.bg));
  writeFileSync(`${DIR}gotowe/${k}-podpis-${p.id}.html`, page("Podpis OWO Ads", signature(p, v), v.bg));
}
console.log("Szablony → sites/owoads/mail/szablon/gotowe");
