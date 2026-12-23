// Listy według Księgi marki V8: smuga (s. 17, 19), rytm (s. 18), papier (s. 21), sygnet (tło ze s. 5: poświata i rozmyty sygnet).
// node sites/owoads/mail/ksiega/build.mjs [smuga|rytm|papier|sygnet]   → *.html + img/ (Playwright i ffmpeg)
// Hasło i „Dziękujemy” to napisy Monument wycięte z księgi (src/), bo pliku fontu nie ma w projekcie.
// Zasady z księgi: logo min. 120 px i odstęp równy literze O, na Electric tylko Bone, na Void akcent Electric Light, ziarno 13%.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const DIR = fileURLToPath(new URL(".", import.meta.url));
const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const IMG = process.env.MAIL_IMG ?? "img";
const only = process.argv[2];
const C = { void: "#07070A", bone: "#EDEDE8", ash: "#8C8C96", el: "#2B2BFF", light: "#6B6BFF", n600: "#2A2A33" };
const b64 = (buf, t) => `data:${t};base64,${Buffer.from(buf).toString("base64")}`;
const svg = (f, color) => b64(readFileSync(`${ROOT}docs/brand/logo/${f}`, "utf8").replace(/#fff(fff)?\b/gi, color), "image/svg+xml");
const logo = (c) => svg("owo_logo_white.svg", c), sygnet = (c) => svg("owo_mascot_white.svg", c); // sygnet 190:273
const src = (f) => b64(readFileSync(`${DIR}src/${f}`), "image/png");
const CSS = `<style>@font-face{font-family:GS;src:url(${b64(readFileSync(`${ROOT}docs/brand/fonts/general-sans-600.woff2`), "font/woff2")});font-weight:600}
*{box-sizing:border-box}body{margin:0;position:relative;overflow:hidden}body>*{position:absolute}.cap{font:600 12px/1 GS;letter-spacing:.065em;white-space:nowrap}</style>`;
const grain = (w, h, o = 0.7) => `<svg width="${w}" height="${h}" style="left:0;top:0;mix-blend-mode:overlay;opacity:${o}"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="1.05" numOctaves="3" seed="7" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.7" intercept="-.35"/><feFuncG type="linear" slope="1.7" intercept="-.35"/><feFuncB type="linear" slope="1.7" intercept="-.35"/><feFuncA type="linear" slope="0" intercept="1"/></feComponentTransfer></filter><rect width="${w}" height="${h}" filter="url(#g)"/></svg>`;
const glow = (x, y, w, h, c, blur, o = 1) => `<div style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${c};filter:blur(${blur}px);opacity:${o}"></div>`;
// Światło spływające spod liter, jak na s. 2 księgi.
const streaks = (img, x, y, w, h, o) => `<svg width="600" height="700" style="left:0;top:0;opacity:${o}"><filter id="s" x="-5%" y="-100%" width="110%" height="400%"><feGaussianBlur stdDeviation="2 34"/></filter><image href="${img}" x="${x}" y="${y}" width="${w}" height="${h}" filter="url(#s)"/></svg>`;

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const open = async (w, h, bg, html) => {
  const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await pg.setContent(`${CSS}<style>body{width:${w}px;height:${h}px;background:${bg}}</style>${html}`);
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(250);
  return pg;
};
const shot = async (w, h, bg, html, file) => {
  const pg = await open(w, h, bg, html);
  await pg.screenshot({ path: `${DIR}img/${file}`, omitBackground: bg === "transparent", ...(file.endsWith("jpg") ? { type: "jpeg", quality: 82 } : {}) });
  await pg.close();
};
const gif = async (pg, frames, fps, draw, file, colors) => {
  const tmp = mkdtempSync(`${tmpdir()}/owo-ksiega-`);
  for (let f = 0; f < frames; f++) {
    await pg.evaluate(draw, f / fps);
    await pg.screenshot({ path: `${tmp}/${String(f).padStart(3, "0")}.png` });
  }
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(fps), "-i", `${tmp}/%03d.png`, "-vf", `split[a][b];[a]palettegen=max_colors=${colors}:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`, "-loop", "0", `${DIR}img/${file}`]);
  await pg.close();
};
mkdirSync(`${DIR}img`, { recursive: true });

// Tło ze s. 5: kolor pod tekstem listu. Dół nagłówka i podpisu przechodzi dokładnie w ten kolor.
const DEEP = "#0C0A22";
const big = (x, y, h, c, blur) => `<img src="${sygnet(c)}" style="left:${x}px;top:${y}px;height:${h}px;filter:blur(${blur}px)">`;
const fade = (top, h, w = 600) => `<div style="left:0;top:${top}px;width:${w}px;height:${h}px;background:linear-gradient(180deg,${DEEP}00 0%,${DEEP}1a 18%,${DEEP}4d 36%,${DEEP}99 55%,${DEEP}d9 72%,${DEEP}f5 86%,${DEEP} 100%)"></div>`;
const jobs = {
  async sygnet() {
    // Tło nagłówka (bez logo i tekstu): „Cześć [Imię]” jest żywym tekstem na nim. Dół przechodzi w kolor listu.
    await shot(600, 440, DEEP, `
${glow(-200, -220, 560, 420, "#B7A9E6", 90, 0.95)}${glow(-60, 40, 620, 420, "#4A3BD6", 90, 0.85)}${glow(330, -120, 420, 760, "#1A1450", 70, 0.9)}
${big(318, -150, 900, "#C8C8D0", 10)}
${fade(100, 260)}<div style="left:0;top:360px;width:600px;height:80px;background:${DEEP}"></div>
${grain(600, 440, 0.55)}`, "sygnet-tlo.jpg");
    await shot(144, 54, "transparent", `<img src="${logo(C.bone)}" style="left:0;top:0;width:144px">`, "sygnet-logo.png");
    // Ziarno pod tekstem: kafel bez szwów, ciemny, bez jasnych plam, więc tekst zawsze czytelny.
    await shot(300, 300, DEEP, grain(300, 300, 0.55), "sygnet-ziarno.jpg");
  },
  async smuga() {
    await shot(600, 520, "#04040C", `
${glow(372, -160, 96, 840, "#5A6CFF", 34)}${glow(300, -160, 230, 840, "#2430C8", 60, 0.55)}${glow(498, -160, 40, 840, "#8FA0D8", 30, 0.5)}${glow(-140, 380, 420, 260, "#1A1AD9", 80, 0.35)}
${streaks(src("haslo.png"), 32, 276, 536, 137, 0.62)}
${grain(600, 520)}
<img src="${logo(C.bone)}" style="left:32px;top:34px;width:140px">
<img src="${src("haslo.png")}" style="left:32px;top:226px;width:536px">
<div class="cap" style="left:32px;bottom:34px;color:${C.bone}">GDAŃSK&nbsp;&nbsp;/&nbsp;&nbsp;GDYNIA&nbsp;&nbsp;/&nbsp;&nbsp;SOPOT</div>`, "smuga.jpg");
    // Znak zaczyna się wewnątrz obrazka i wychodzi tylko w prawo i w dół, więc nie widać cięcia przy innej wysokości wiersza.
    await shot(170, 200, C.el, `<img src="${sygnet(C.void)}" style="left:6px;top:6px;height:330px">`, "smuga-znak.png");
  },
  async rytm() {
    await shot(600, 118, C.void, `<img src="${logo(C.bone)}" style="left:28px;top:32px;width:144px">`, "rytm-logo.png");
    // Co trzeci sygnet świeci, w kolejnym rzędzie akcent o jedno pole w lewo; co takt akcent idzie dalej.
    const cols = 7, rows = 4, mw = 82, mh = 116, sw = 60;
    const cell = (r, c) => { const p = (((c + r) % 3) + 3) % 3; const at = `left:${13 + c * mw + (mw - sw) / 2}px;top:${8 + r * mh + (mh - sw * 273 / 190) / 2}px;width:${sw}px`; return `<img class="s" data-p="${p}" src="${sygnet(C.bone)}" style="${at}">`; };
    const pg = await open(600, 480, C.el, Array.from({ length: rows * cols }, (_, i) => cell(Math.floor(i / cols), i % cols)).join(""));
    const draw = (t) => {
      const beat = 0.72, k = Math.floor(t / beat), x = Math.min(1, Math.max(0, (t - k * beat - 0.4) / 0.32)), e = x * x * (3 - 2 * x);
      document.querySelectorAll(".s").forEach((el) => {
        const on = (n) => (((+el.dataset.p + n) % 3) === 0 ? 1 : 0);
        el.style.opacity = 0.32 + 0.68 * (on(k) * (1 - e) + on(k + 1) * e);
      });
    };
    await gif(pg, 54, 25, draw, "rytm.gif", 40);
  },
  async papier() {
    const pg = await open(600, 540, C.bone, `<div style="left:0;top:0;width:600px;height:540px;overflow:hidden"><img id="z" src="${sygnet(C.el)}" style="position:absolute;left:127px;top:22px;width:346px;height:497px;transform-origin:46% 50%"></div>`);
    const draw = (t) => {
      const cl = (v) => Math.min(1, Math.max(0, v)), io = (x) => (x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2);
      const z = t < 2.6 ? io(cl((t - 1.6) / 0.7)) : 1 - io(cl((t - 2.75) / 0.85));
      document.querySelector("#z").style.transform = `scale(${1 + z * 1.35})`;
    };
    await gif(pg, 90, 25, draw, "papier.gif", 12);
    await shot(600, 112, C.bone, `<img src="${logo(C.void)}" style="left:28px;top:26px;width:144px"><div class="cap" style="right:28px;top:64px;color:${C.void}">TRÓJMIASTO</div>`, "papier-logo.png");
    await shot(600, 330, "#05050A", `
${glow(-120, -190, 420, 300, "#D9C8F5", 70, 0.85)}${glow(60, -150, 620, 330, "#6C5CFF", 80, 0.9)}${grain(600, 330)}
<img src="${src("dziekujemy.png")}" style="left:32px;top:170px;width:536px">`, "papier-dziekujemy.jpg");
  },
};
await Promise.all(Object.keys(jobs).filter((k) => !only || k === only).map((k) => jobs[k]()));
await browser.close();

const T = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
const F = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif";
const pic = (f, alt, bg) => `<tr><td bgcolor="${bg}" style="background:${bg};font-size:0;line-height:0"><img src="${IMG}/${f}" width="600" alt="${alt}" style="display:block;border:0;width:100%;height:auto;color:${bg === C.bone ? C.void : C.bone};font-size:26px;line-height:60px;font-weight:bold"></td></tr>`;
const mail = (c) => `<a href="mailto:ivan@owoads.com" style="color:${c};text-decoration:none">ivan@owoads.com</a>`;
const wrap = (bg, rows) => `<table ${T} width="100%" bgcolor="${bg}" style="width:100%;background:${bg};${F}"><tr><td align="center">
<table ${T} width="600" bgcolor="${bg}" style="width:100%;max-width:600px;background:${bg};text-align:left">
${rows}
</table></td></tr></table>`;
const hello = (c, a) => `<div style="margin:0 0 24px;font-size:48px;line-height:52px;font-weight:bold;letter-spacing:-.04em;color:${c}">Cześć<br><span style="color:${a}">[Imię].</span></div>`;
const p = (c, t) => `<p style="margin:0 0 20px;font-size:17px;line-height:28px;color:${c}">${t}</p>`;
const text = (c) => p(c, "Dziękuję za rozmowę. Zapisuję najważniejsze rzeczy, żeby nic nam nie uciekło.") + p(c, "[Tu piszesz normalnie, ile potrzebujesz.]");
const next = (bg, c, a, line) => `<tr><td bgcolor="${bg}" style="background:${bg};padding:36px 28px 26px">
<div style="font-size:30px;line-height:36px;font-weight:bold;letter-spacing:-.03em;color:${c}">Co dalej?</div>
<table ${T} width="100%" style="width:100%;margin-top:12px">${[["Wysyłamy [co]", "[data]"], ["Czekamy na [co] od Ciebie", "[data]"], ["Startujemy", "[data]"]].map(([x, y], i) => { const s = `padding:14px 0;${i ? `border-top:1px solid ${line};` : ""}font-size:17px;line-height:24px`; return `<tr><td style="${s};color:${c}">${x}</td><td align="right" valign="top" style="${s};padding-left:12px;font-weight:bold;white-space:nowrap;color:${a}">${y}</td></tr>`; }).join("")}</table></td></tr>`;
const ask = (c) => `<tr><td style="padding:36px 28px;font-size:24px;line-height:32px;font-weight:bold;letter-spacing:-.02em;color:${c}">Masz pytanie? Odpisz albo zadzwoń.</td></tr>`;
const who = (c, role, a) => `<div style="font-size:36px;line-height:38px;font-weight:bold;letter-spacing:-.04em;color:${c}">Ivan<br>Tarasiuk</div>
<div style="padding-top:8px;font-size:15px;line-height:22px;color:${role}">Founder &amp; CEO, OWO Ads</div>
<div style="padding-top:20px;font-size:18px;line-height:29px;font-weight:bold;color:${a}">+48 [000 000 000]<br>${mail(a)}</div>`;

const html = {
  smuga: wrap(C.bone, `${pic("smuga.jpg", "OWO ADS. GŁOŚNIEJ NIŻ RESZTA.", "#04040C")}
<tr><td style="padding:44px 28px 18px">${hello(C.void, C.el)}${text(C.void)}</td></tr>
${next(C.void, C.bone, C.light, C.n600)}
${ask(C.void)}
<tr><td bgcolor="${C.el}" style="background:${C.el}"><table ${T} width="100%" style="width:100%"><tr><td valign="middle" style="padding:34px 0 34px 28px">${who(C.bone, C.bone, C.bone)}</td>
<td width="170" valign="bottom" align="right" style="width:170px;font-size:0;line-height:0"><img src="${IMG}/smuga-znak.png" width="170" height="200" alt="" style="display:block;border:0;width:170px;height:200px"></td></tr></table></td></tr>`),
  rytm: wrap(C.void, `${pic("rytm-logo.png", "OWO ADS", C.void)}
${pic("rytm.gif", "", C.el)}
<tr><td style="padding:48px 28px 18px">${hello(C.bone, C.light)}${text(C.bone)}</td></tr>
${next(C.bone, C.void, C.el, "#C4C4CC")}
${ask(C.bone)}
<tr><td bgcolor="${C.el}" style="background:${C.el};padding:36px 28px 40px">${who(C.bone, C.bone, C.bone)}</td></tr>`),
  papier: wrap(C.bone, `${pic("papier.gif", "", C.bone)}
${pic("papier-logo.png", "OWO ADS", C.bone)}
<tr><td style="padding:36px 28px 18px">${hello(C.void, C.el)}${text(C.void)}</td></tr>
${next(C.el, C.bone, C.bone, C.light)}
${ask(C.void)}
${pic("papier-dziekujemy.jpg", "DZIĘKUJEMY.", "#05050A")}
<tr><td bgcolor="${C.void}" style="background:${C.void};padding:30px 32px 42px">${who(C.bone, C.ash, C.bone)}</td></tr>`),
};
const deepBg = `background-color:${DEEP};background-image:url(${IMG}/sygnet-ziarno.jpg);background-repeat:repeat`;
// Układ jak strony księgi: górny pasek (logo + podpis kapitalikami), tytuł, tekst, dolny pasek.
// Stopka to rewers wizytówki z s. 23: czarna karta z krawędzią Electric, nazwisko, linia, kontakt w dwóch liniach.
const capS = (c) => `font-size:11px;line-height:14px;font-weight:bold;letter-spacing:.065em;color:${c}`;
const card = `<table ${T} width="100%" bgcolor="${C.void}" style="width:100%;border-collapse:separate;background:${C.void};border:1px solid ${C.el};border-radius:16px">
<tr><td style="padding:26px 26px 0"><table ${T} width="100%" style="width:100%"><tr>
<td style="${capS(C.ash)}">OWO ADS®</td><td align="right" style="${capS(C.ash)}">GDAŃSK / GDYNIA / SOPOT</td></tr></table></td></tr>
<tr><td style="padding:34px 26px 0">
<div style="font-size:30px;line-height:32px;font-weight:900;letter-spacing:-.01em;text-transform:uppercase;color:${C.bone}">Ivan<br>Tarasiuk</div>
<div style="padding-top:8px;font-size:15px;line-height:22px;color:#B9AEFF">Founder &amp; CEO</div></td></tr>
<tr><td style="padding:24px 26px 0"><div style="border-top:1px solid ${C.n600};font-size:0;line-height:0">&nbsp;</div></td></tr>
<tr><td style="padding:16px 26px 26px"><table ${T} style="font-size:16px;line-height:28px;color:${C.bone}">
<tr><td width="26" style="width:26px;${capS(C.ash)};line-height:28px">T</td><td style="font-weight:bold">+48 [000 000 000]</td></tr>
<tr><td width="26" style="width:26px;${capS(C.ash)};line-height:28px">E</td><td style="font-weight:bold">${mail(C.bone)}</td></tr>
</table></td></tr></table>`;
html.sygnet = `<table ${T} width="100%" bgcolor="${DEEP}" background="${IMG}/sygnet-ziarno.jpg" style="width:100%;${deepBg};${F}"><tr><td align="center">
<table ${T} width="600" style="width:100%;max-width:600px;text-align:left">
<tr><td background="${IMG}/sygnet-tlo.jpg" style="background-image:url(${IMG}/sygnet-tlo.jpg);background-repeat:no-repeat;background-position:center top;background-size:100% auto;padding:32px 32px 0">
<table ${T} width="100%" style="width:100%"><tr>
<td valign="top"><img src="${IMG}/sygnet-logo.png" width="128" height="48" alt="OWO ADS" style="display:block;border:0;width:128px;height:48px;color:${C.bone};font-size:22px;font-weight:bold"></td>
<td valign="top" align="right" style="${capS(C.bone)};padding-top:4px">LIST</td></tr></table>
<div style="height:178px;line-height:178px;font-size:0">&nbsp;</div>
<div style="font-size:46px;line-height:50px;font-weight:bold;letter-spacing:-.04em;color:${C.bone}">Cześć <span style="color:#B9AEFF">[Imię]</span>,</div>
<div style="height:22px;line-height:22px;font-size:0">&nbsp;</div>
${p(C.bone, "dziękuję za rozmowę. Zapisuję najważniejsze rzeczy, żeby nic nam nie uciekło.")}
${p(C.bone, "[Tu piszesz normalnie, ile potrzebujesz.]")}
${p(C.bone, "Masz pytanie? Odpisz na tę wiadomość albo zadzwoń.")}
<p style="margin:0;font-size:17px;line-height:28px;color:${C.bone}">Pozdrawiam,</p>
<div style="height:12px;line-height:12px;font-size:0">&nbsp;</div>
</td></tr>
<tr><td style="padding:28px 20px 0">${card}</td></tr>
<tr><td style="padding:22px 32px 34px;${capS(C.ash)}">GŁOŚNIEJ NIŻ RESZTA.</td></tr>
</table></td></tr></table>`;
for (const k of Object.keys(html)) writeFileSync(`${DIR}${k}.html`, `<!DOCTYPE html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>List OWO Ads: ${k}</title></head><body style="margin:0">
${html[k]}
</body></html>
`);
