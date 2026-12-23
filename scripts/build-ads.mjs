// Сайт OWO Ads (макеты из sites/owoads/mock) → статичные файлы public/ads/, открываются на /ads.
// Запуск: npm run build:ads. Черновики (logo.html, maskotka.html) не публикуются.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const SRC = "sites/owoads/mock", OUT = "public/ads";
rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/uslugi`, { recursive: true });

const fix = (html) =>
  html
    .replace(/href="base\.css"/g, 'href="/ads/base.css"')
    .replace(/(src="|url\()img\//g, "$1/ads/img/")
    .replace(/poster="img\//g, 'poster="/ads/img/')
    .replace(/href="uslugi\.html/g, 'href="/ads/uslugi')
    .replace(/href="home\.html/g, 'href="/ads/')
    // Макет: формы ещё ничего не отправляют, поэтому не индексируем.
    .replace("<head>", '<head><meta name="robots" content="noindex">');

writeFileSync(`${OUT}/index.html`, fix(readFileSync(`${SRC}/home.html`, "utf8")));
writeFileSync(`${OUT}/uslugi/index.html`, fix(readFileSync(`${SRC}/uslugi.html`, "utf8")));
writeFileSync(`${OUT}/base.css`, readFileSync(`${SRC}/base.css`, "utf8").replace(/\.\.\/public\/fonts\//g, "/ads/fonts/"));
mkdirSync(`${OUT}/img`, { recursive: true });
for (const f of ["film-still.jpg", "film-loop.mp4"]) cpSync(`${SRC}/img/${f}`, `${OUT}/img/${f}`);
cpSync(`${SRC}/img/peeps`,`${OUT}/img/peeps`,{recursive:true});
cpSync("sites/owoads/public/fonts", `${OUT}/fonts`, { recursive: true });
// Animowany brand reveal (sites/owoads/reveal) → /ads/reveal, pokazywany na /intro.
mkdirSync(`${OUT}/reveal`, { recursive: true });
writeFileSync(`${OUT}/reveal/index.html`, readFileSync("sites/owoads/reveal/index.html", "utf8").replace(/\.\.\/public\/fonts\//g, "/ads/fonts/").replace('src="geometry.js"', 'src="/ads/reveal/geometry.js"'));
cpSync("sites/owoads/reveal/geometry.js", `${OUT}/reveal/geometry.js`);
// Obrazki do szablonu listu (sites/owoads/mail) → /ads/mail; adres jest na stałe w wysłanych mailach, nie zmieniać.
cpSync("sites/owoads/mail/img", `${OUT}/mail`, { recursive: true });
console.log("OWO Ads → public/ads");
