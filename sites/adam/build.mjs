// Buduje statyczną stronę do dist/. Użycie: SITE_ENV=production SITE_URL=https://... CRM_URL=... INTAKE_KEY=... node build.mjs
import { mkdir, rm, writeFile, cp, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { site, crm, offersSource } from "./src/config.mjs";
import { pages, notFound, render } from "./src/pages.mjs";
import { nowaPages } from "./src/nowa.mjs";
import { widgets } from "./src/nowa-widgets.mjs";
import { analytics } from "./src/layout.mjs";

if (offersSource.errors.length) {
  console.error("Błędy w pliku ofert:\n- " + offersSource.errors.join("\n- "));
  process.exit(1);
}
const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.OUT_DIR ? join(process.cwd(), process.env.OUT_DIR) : join(root, "dist");
// W podkatalogu (BASE_PATH=/adam) przepisujemy linki i zasoby z „/…” na „/adam/…”.
const noSlash = (html) => html.replace(/href="(\/[^"#?]*?[^\/"#?])\/([#?"])/g, 'href="$1$2');
const withBase = (html) => (site.basePath ? html.replace(/(href|src)="\/(?!\/)/g, `$1="${site.basePath}/`) : html);
await rm(out, { recursive: true, force: true });
await mkdir(join(out, "assets"), { recursive: true });
await cp(join(root, "static"), out, { recursive: true });
await cp(join(root, "src/calc.mjs"), join(out, "assets/calc.mjs"));

// Wersjonowanie zasobów: przeglądarka i CDN trzymają /assets długo, więc po każdej zmianie zmieniamy adres (?v=hash).
const hash = createHash("sha1");
for (const f of ["styles.css", "app.js", "calc.mjs"]) hash.update(await readFile(join(out, "assets", f)));
const V = hash.digest("hex").slice(0, 10);
for (const f of ["app.js"]) {
  const file = join(out, "assets", f);
  await writeFile(file, (await readFile(file, "utf8")).replace(/from "(\.\/calc\.mjs)"/g, `from "$1?v=${V}"`));
}
const versioned = (html) => html.replace(/(\/assets\/(?:styles\.css|app\.js))"/g, `$1?v=${V}"`);

const paths = new Set();
for (const p of [...pages, notFound]) {
  if (paths.has(p.path)) throw new Error(`Duplikat ścieżki: ${p.path}`);
  paths.add(p.path);
  const file = p.path.endsWith(".html") ? join(out, p.path) : join(out, p.path, "index.html");
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, versioned(withBase(noSlash(render(p)))));
}

const indexable = site.env === "production" ? pages.filter((p) => !p.noindex) : [];
await writeFile(join(out, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable
    .map((p) => `  <url><loc>${site.url}${p.path.length > 1 ? p.path.replace(/\/$/, "") : p.path}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>`).join("\n")}\n</urlset>\n`);
// Osobna strona z nowym hero (sites/adam-hero-elias) — nie zastępuje strony głównej.
await cp(join(root, "../adam-hero-elias/dist"), join(out, "nowa"), { recursive: true });
const heroIndex = join(out, "nowa", "index.html");
const withWidgets = (html) => html.replace("</head>", `${analytics()}</head>`).replace("</body>", `${widgets()}</body>`).replace("/nowa/widgets.js", `/nowa/widgets.js?v=${V}`);
await writeFile(heroIndex, withWidgets((await readFile(heroIndex, "utf8")).replace(/(href|src)="(styles\.css|app\.js)"/g, `$1="/nowa/$2?v=${V}"`)));
await cp(join(root, "src/nowa-widgets.client.js"), join(out, "nowa", "widgets.js"));
const nowa = nowaPages(V);
for (const [path, html] of nowa) { await mkdir(join(out, path), { recursive: true }); await writeFile(join(out, path, "index.html"), withWidgets(html)); }
await writeFile(join(out, "_paths.json"), JSON.stringify([...pages.map((p) => (p.path.length > 1 ? p.path.replace(/\/$/, "") : p.path)), "/nowa", ...nowa.map(([path]) => path)]));
await writeFile(join(out, "robots.txt"), site.env === "production"
  ? `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`
  : "User-agent: *\nDisallow: /\n");

console.log(`Zbudowano ${pages.length} stron → dist/ (env: ${site.env}, url: ${site.url}, w sitemap: ${indexable.length})`);
if (!crm.intakeKey) console.warn("UWAGA: brak CRM_URL/INTAKE_KEY — formularz nie wysyła zgłoszeń.");
if (site.env === "production" && !crm.intakeKey) process.exitCode = 1;
