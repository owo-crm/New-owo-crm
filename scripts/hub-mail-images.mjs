// Картинки автоматических писем Hub (шапки и логотип): node scripts/hub-mail-images.mjs → public/hub/mail/*.png
// Заголовок шапки набран нашим шрифтом, а почта своих шрифтов не покажет, поэтому он картинка, а в alt тот же текст.
// Адреса остаются в отправленных письмах: файлы не переименовывать и не удалять.
import { mkdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const OUT = `${ROOT}public/hub/mail/`;
// Книга марки V8: Void, Bone, Electric.
const C = { void: "#07070A", bone: "#EDEDE8", electric: "#2B2BFF" };
const HEADERS = {
  "raport-tydzien": ["Twój raport", "tygodniowy"],
  "raport-miesiac": ["Twój raport", "miesięczny"],
  rozliczenie: ["Rozliczenie", "miesięczne"],
};
const data = (file, type) => `data:${type};base64,${readFileSync(`${ROOT}docs/brand/${file}`).toString("base64")}`;
const svg = (file, color) => `data:image/svg+xml;base64,${Buffer.from(readFileSync(`${ROOT}docs/brand/logo/${file}`, "utf8").replace(/#fff(fff)?\b/gi, color)).toString("base64")}`;
const mark = (style) => `<img src="${svg("owo_mascot_white.svg", C.electric)}" style="position:absolute;${style}">`;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {});
const shot = async (file, width, height, html) => {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  await page.setContent(`<style>@font-face{font-family:P;src:url(${data("fonts/panchang-800.woff2", "font/woff2")})}
    body{margin:0;width:${width}px;height:${height}px;position:relative;overflow:hidden;background:${C.void};color:${C.bone};text-align:center}</style>${html}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: OUT + file });
  await page.close();
};
for (const [name, lines] of Object.entries(HEADERS)) {
  await shot(`${name}.png`, 600, 252, `${mark("height:196px;right:-46px;top:-72px")}${mark("height:122px;left:-46px;top:130px")}
    <img src="${svg("owo_logo_white.svg", C.bone)}" style="position:absolute;left:225px;top:44px;width:150px">
    <div style="position:absolute;left:0;right:0;top:142px;font:800 37px/46px P;text-transform:uppercase">${lines.join("<br>")}</div>`);
}
await shot("logo.png", 120, 45, `<img src="${svg("owo_logo_white.svg", C.bone)}" style="position:absolute;left:0;top:0;width:120px">`);
await browser.close();
