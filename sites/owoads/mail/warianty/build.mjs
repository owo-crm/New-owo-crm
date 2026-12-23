// Trzy jaskrawe propozycje listu w języku strony OWO Ads (sites/owoads/mock): a = tłum, b = plakat, c = niebieski list.
// node sites/owoads/mail/warianty/build.mjs   → a.html, b.html, c.html + img/ (Playwright i ffmpeg)
// Ludzie: Open Peeps (CC0), te same pliki co na stronie głównej.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const DIR = fileURLToPath(new URL(".", import.meta.url));
const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const IMG = process.env.MAIL_IMG ?? "img";
const only = process.argv[2];
const uri = (f, t) => `data:${t};base64,${readFileSync(ROOT + f).toString("base64")}`;
const peep = (n) => uri(`sites/owoads/mock/img/peeps/p${n}.svg`, "image/svg+xml");
const logoW = uri("docs/brand/logo/owo_logo_white.svg", "image/svg+xml"), logoB = uri("docs/brand/logo/owo_logo_black.svg", "image/svg+xml");
const C = { blue: "#4B5BFF", ink: "#0B0B24", yellow: "#FFD23F", orange: "#FF4F1F", lime: "#D7FF3A" };
const CSS = `<style>@font-face{font-family:Panchang;src:url(${uri("docs/brand/fonts/panchang-800.woff2", "font/woff2")});font-weight:800}
@font-face{font-family:GS;src:url(${uri("docs/brand/fonts/general-sans-600.woff2", "font/woff2")});font-weight:600}
*{box-sizing:border-box}body{margin:0;position:relative;overflow:hidden;font:600 16px/1.2 GS}body>*{position:absolute}.p{font-family:Panchang;font-weight:800;white-space:nowrap}</style>`;

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const open = async (w, h, bg, html) => {
  const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await pg.setContent(`${CSS}<style>body{width:${w}px;height:${h}px;background:${bg}}</style>${html}`);
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(250);
  return pg;
};
mkdirSync(`${DIR}img`, { recursive: true });

// Rząd ludzi: [numer, x, wysokość, o ile niżej]. W SVG pod postacią jest ok. 12% pustego miejsca, stąd 0.14.
const row = (list) => list.map(([n, x, h, d = 0], i) => `<img class="pp" data-i="${i}" src="${peep(n)}" style="left:${x}px;bottom:${-h * 0.14 - d}px;height:${h}px;transform-origin:50% 86%">`).join("");
const card = `<div id="card" style="left:398px;top:216px;width:180px;height:96px;border-radius:14px;background:${C.yellow};color:${C.ink};padding:11px 13px;box-shadow:0 0 0 4px #fff;transform:rotate(7deg)">
<span style="display:inline-block;background:${C.ink};color:${C.yellow};border-radius:4px;padding:3px 7px;font-size:10.5px;letter-spacing:.05em">TO NIE REKLAMA</span>
<div style="font-size:18px;line-height:22px;margin:5px 0 6px;letter-spacing:-.02em;white-space:nowrap">Masz wiadomość</div>
<span style="display:inline-block;background:${C.blue};color:#fff;border-radius:99px;padding:4px 11px;font-size:11.5px">Czytaj</span></div>`;

// A: tłum, GIF. Pierwsza klatka = pełny obraz (stary Outlook pokazuje tylko ją).
if (!only || only === "a") {
  const pg = await open(600, 470, C.blue, `
<img src="${logoW}" style="left:30px;top:30px;width:128px">
<div class="p" style="left:28px;top:112px;font-size:50px;line-height:1;color:#fff">HEJ! TO</div>
<div class="p" style="left:22px;top:162px;font-size:46px;line-height:1;color:${C.ink};background:${C.yellow};padding:9px 14px 11px;transform:rotate(-3deg)">DO CIEBIE</div>
<svg width="600" height="470" style="left:0;top:0"><path id="trail" d="M392 270C348 266 318 284 302 312" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round"/></svg>
${row([[16, -34, 208], [19, 448, 204], [7, 62, 206], [3, 366, 204], [8, 134, 226], [18, 296, 212], [4, 214, 218, 4], [5, 494, 224], [12, -6, 184, 12], [6, 388, 196, 22]])}
<div id="bub" style="left:170px;top:252px;background:#fff;color:${C.ink};border-radius:14px;padding:9px 15px;font-size:17px;transform-origin:60% 120%">O, to dla mnie!<i style="position:absolute;left:62%;bottom:-6px;width:14px;height:14px;background:#fff;transform:rotate(45deg)"></i></div>
${card}`);
  await pg.screenshot({ path: `${DIR}img/a.png` });
  if (process.env.GIF !== "0") {
    // 25 kl./s, 4 s: postój, karta wylatuje zza kadru, chmurka, ludzie podskakują.
    const tmp = mkdtempSync(`${tmpdir()}/owo-mail-`), N = 100;
    for (let f = 0; f < N; f++) {
      await pg.evaluate((s) => {
        const $ = (q) => document.querySelector(q), cl = (v) => Math.min(1, Math.max(0, v));
        const back = (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
        const out = cl((s - 1.6) / 0.24), inn = cl((s - 2.0) / 0.6), pop = cl((s - 2.65) / 0.35);
        const cardIn = s < 2 ? 1 - out : back(inn);
        $("#card").style.transform = `translate(${(1 - cardIn) * 230}px,${(1 - cardIn) * -90}px) rotate(${7 + (1 - cardIn) * 26}deg)`;
        $("#trail").style.opacity = s < 1.6 ? 1 : cl((s - 2.45) / 0.2);
        $("#bub").style.transform = `scale(${s < 1.6 ? 1 : s < 2.65 ? 1 - cl((s - 1.6) / 0.16) : back(pop)})`;
        document.querySelectorAll(".pp").forEach((e, i) => {
          const d = cl((s - 2.7 - ((i * 7) % 10) * 0.045) / 0.42);
          // rozciąganie od dołu zamiast podskoku, żeby pod postacią nie było szpary
          e.style.transform = `scaleY(${1 + Math.sin(d * Math.PI) * (e.dataset.i === "6" ? 0.12 : 0.065)})`;
        });
      }, f / 25);
      await pg.screenshot({ path: `${tmp}/${String(f).padStart(3, "0")}.png` });
    }
    execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", "25", "-i", `${tmp}/%03d.png`, "-vf", "scale=1000:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=48:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", "-loop", "0", `${DIR}img/a.gif`]);
  }
}

// B: plakat
if (!only || only === "b") {
  let pg = await open(600, 430, C.orange, `
<img src="${logoB}" style="left:30px;top:30px;width:128px">
<div class="p" style="left:24px;top:104px;font-size:91px;line-height:1;color:#141414;transform:rotate(-4deg) skewX(-9deg);letter-spacing:-.02em">CZEŚĆ!</div>
<div class="p" style="left:26px;top:226px;font-size:41px;line-height:1;color:${C.orange};background:#141414;padding:11px 18px 13px;transform:rotate(-4deg) skewX(-9deg)">JEST</div>
<div class="p" style="left:26px;top:292px;font-size:41px;line-height:1;color:${C.orange};background:#141414;padding:11px 18px 13px;transform:rotate(-4deg) skewX(-9deg)">SPRAWA</div>
<img src="${peep(8)}" style="left:346px;bottom:-62px;height:312px">
<div style="left:268px;top:236px;width:104px;height:56px;border:3px solid #141414;border-radius:14px;background:${C.yellow};box-shadow:6px 6px 0 #141414;transform:rotate(-7deg);display:grid;place-items:center;font-size:20px;color:#141414">Czytam!</div>`);
  await pg.screenshot({ path: `${DIR}img/b.png` });
  pg = await open(170, 170, "#141414", `<img src="${peep(5)}" style="left:14px;bottom:-26px;height:192px">`);
  await pg.screenshot({ path: `${DIR}img/b-osoba.png` });
}

// C: niebieski list, na dole tłum stoi na limonkowym pasie
if (!only || only === "c") {
  let pg = await open(128, 48, C.blue, `<img src="${logoW}" style="left:0;top:0;width:128px">`);
  await pg.screenshot({ path: `${DIR}img/c-logo.png` });
  pg = await open(600, 200, C.blue, row([[14, 60, 200], [7, 170, 194], [16, 262, 206], [3, 466, 200], [2, -30, 190], [18, 120, 212], [13, 352, 206], [15, 226, 190, 10], [5, 504, 208]]));
  await pg.screenshot({ path: `${DIR}img/c-tlum.png` });
}
await browser.close();

const T = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
const F = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif";
const img = (f, alt, bg) => `<tr><td bgcolor="${bg}" style="background:${bg};font-size:0;line-height:0"><img src="${IMG}/${f}" width="600" alt="${alt}" style="display:block;border:0;width:100%;height:auto;color:#fff;font-size:26px;line-height:60px;font-weight:bold"></td></tr>`;
const mail = (color) => `<a href="mailto:ivan@owoads.com" style="color:${color};text-decoration:none">ivan@owoads.com</a>`;
const hi = (t, bg, color = C.ink) => `<span style="background:${bg};color:${color};padding:0 6px">${t}</span>`;
const wrap = (bg, sheet, rows) => `<table ${T} width="100%" bgcolor="${bg}" style="width:100%;background:${bg};${F}"><tr><td align="center">
<table ${T} width="600" bgcolor="${sheet}" style="width:100%;max-width:600px;background:${sheet};text-align:left">
${rows}
</table></td></tr></table>`;
const steps = [["Wysyłamy [co]", "[data]"], ["Czekamy na [co] od Ciebie", "[data]"], ["Startujemy", "[data]"]];
const stepRows = (ink, line) => steps.map(([a, b], i) => { const s = `padding:12px 0;${i ? `border-top:2px solid ${line};` : ""}font-size:17px;line-height:23px;color:${ink}`; return `<tr><td style="${s}">${a}</td><td align="right" valign="top" style="${s};padding-left:12px;font-weight:bold;white-space:nowrap">${b}</td></tr>`; }).join("");
const p = (c, t) => `<p style="margin:0 0 20px;font-size:17px;line-height:28px;color:${c}">${t}</p>`;
const box = (bg, ink, inner) => `<table ${T} width="100%" bgcolor="${bg}" style="width:100%;border-collapse:separate;background:${bg};border:3px solid #141414;border-right-width:9px;border-bottom-width:9px;border-radius:18px"><tr><td style="padding:22px 22px 14px;color:${ink}">${inner}</td></tr></table>`;

const html = {
  a: wrap("#FFFFFF", "#FFFFFF", `${img(process.env.STILL ? "a.png" : "a.gif", "HEJ! TO DO CIEBIE", C.blue)}
<tr><td style="padding:40px 28px 12px">
<div style="margin:0 0 22px;font-size:40px;line-height:46px;font-weight:bold;letter-spacing:-.03em;color:${C.ink}">Cześć ${hi("[Imię]", C.yellow)}</div>
${p(C.ink, "Dziękuję za rozmowę. Zapisuję najważniejsze rzeczy, żeby nic nam nie uciekło.")}
${p(C.ink, "[Tu piszesz normalnie, ile potrzebujesz.]")}
</td></tr>
<tr><td bgcolor="${C.yellow}" style="background:${C.yellow};padding:30px 28px 20px">
<div style="font-size:28px;line-height:34px;font-weight:bold;letter-spacing:-.02em;color:${C.ink}">Co dalej?</div>
<table ${T} width="100%" style="width:100%;margin-top:8px">${stepRows(C.ink, C.ink)}</table>
</td></tr>
<tr><td style="padding:34px 28px 16px">${p(C.ink, "Masz pytanie? Odpisz albo zadzwoń.")}</td></tr>
<tr><td bgcolor="${C.blue}" style="background:${C.blue};padding:34px 28px 36px;color:#fff">
<div style="font-size:38px;line-height:42px;font-weight:bold;letter-spacing:-.03em;color:#fff">Ivan Tarasiuk</div>
<div style="padding-top:4px;font-size:16px;line-height:24px;color:#fff">Founder &amp; CEO, OWO Ads</div>
<div style="padding-top:18px;font-size:19px;line-height:30px;font-weight:bold;color:${C.yellow}">+48 [000 000 000]<br>${mail(C.yellow)}</div>
</td></tr>`),
  b: wrap(C.orange, C.orange, `${img("b.png", "CZEŚĆ! JEST SPRAWA", C.orange)}
<tr><td style="padding:0 20px 18px">${box("#FFFFFF", "#141414", `
<div style="margin:0 0 14px;font-size:32px;line-height:38px;font-weight:bold;letter-spacing:-.03em">[Imię], w skrócie:</div>
${p("#141414", "Dziękuję za rozmowę. Zapisuję najważniejsze rzeczy, żeby nic nam nie uciekło.")}
${p("#141414", "[Tu piszesz normalnie, ile potrzebujesz.]")}`)}</td></tr>
<tr><td style="padding:0 20px 18px">${box(C.yellow, "#141414", `<div style="font-size:28px;line-height:34px;font-weight:bold;letter-spacing:-.02em">Co dalej?</div>
<table ${T} width="100%" style="width:100%;margin-top:6px">${stepRows("#141414", "#141414")}</table>`)}</td></tr>
<tr><td style="padding:14px 24px 26px;font-size:22px;line-height:30px;font-weight:bold;letter-spacing:-.01em;color:#141414">Masz pytanie? Odpisz albo zadzwoń.</td></tr>
<tr><td bgcolor="#141414" style="background:#141414"><table ${T} width="100%" style="width:100%"><tr>
<td valign="middle" style="padding:28px 0 28px 24px"><div style="font-size:30px;line-height:34px;font-weight:bold;letter-spacing:-.03em;color:${C.orange}">Ivan Tarasiuk</div>
<div style="padding-top:4px;font-size:15px;line-height:22px;color:#fff">Founder &amp; CEO, OWO Ads</div>
<div style="padding-top:14px;font-size:17px;line-height:27px;font-weight:bold;color:${C.yellow}">+48 [000 000 000]<br>${mail(C.yellow)}</div></td>
<td width="130" valign="bottom" align="right" style="width:130px;font-size:0;line-height:0"><img src="${IMG}/b-osoba.png" width="130" height="130" alt="" style="display:block;border:0"></td></tr></table></td></tr>`),
  c: wrap(C.blue, C.blue, `<tr><td style="padding:34px 28px 0"><img src="${IMG}/c-logo.png" width="128" height="48" alt="OWO ADS" style="display:block;border:0;color:#fff;font-weight:bold"></td></tr>
<tr><td style="padding:44px 28px 0">
<div style="font-size:54px;line-height:60px;font-weight:bold;letter-spacing:-.04em;color:#fff">Cześć ${hi("[Imię]", C.lime)}</div>
<div style="padding-top:20px;font-size:27px;line-height:39px;letter-spacing:-.015em;color:#fff">Tu Ivan z OWO Ads. Piszę w sprawie <span style="border-bottom:2px solid ${C.lime};color:${C.lime}">[temat]</span>. Dziękuję za rozmowę, zapisuję najważniejsze rzeczy.</div>
<div style="padding:26px 0 20px">${p("#FFFFFF", "[Tu piszesz normalnie, ile potrzebujesz.]")}</div>
<div style="font-size:28px;line-height:34px;font-weight:bold;letter-spacing:-.02em;color:${C.lime}">Co dalej?</div>
<table ${T} width="100%" style="width:100%;margin-top:8px">${stepRows("#FFFFFF", "#8792FF")}</table>
<div style="padding:30px 0 40px;font-size:27px;line-height:36px;letter-spacing:-.015em;color:#fff">Masz pytanie? Odpisz albo zadzwoń.</div>
</td></tr>
${img("c-tlum.png", "", C.blue)}
<tr><td bgcolor="${C.lime}" style="background:${C.lime};padding:30px 28px 34px;color:${C.ink}">
<div style="font-size:40px;line-height:44px;font-weight:bold;letter-spacing:-.035em">Ivan Tarasiuk</div>
<div style="padding-top:4px;font-size:16px;line-height:24px">Founder &amp; CEO, OWO Ads</div>
<div style="padding-top:16px;font-size:19px;line-height:30px;font-weight:bold">+48 [000 000 000]<br>${mail(C.ink)}</div>
</td></tr>`),
};
const names = { a: "Tłum", b: "Plakat", c: "Niebieski list" };
for (const k of Object.keys(html)) writeFileSync(`${DIR}${k}.html`, `<!DOCTYPE html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>List OWO Ads: ${names[k]}</title></head><body style="margin:0">
${html[k]}
</body></html>
`);
