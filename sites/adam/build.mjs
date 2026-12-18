// Buduje statyczną stronę do dist/. Użycie: SITE_ENV=production SITE_URL=https://... CRM_URL=... INTAKE_KEY=... node build.mjs
// Strona główna = hero z sites/adam-hero-elias (zasoby w /nowa/), podstrony = src/nowa.mjs.
// Stare adresy (kalkulatory, /oferta/…, /nowa/…) przekierowuje proxy.ts (AGENT_MOVED).
import { mkdir, rm, writeFile, cp, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { site, crm, offersSource, adam } from "./src/config.mjs";
import { nowaPages, notFoundHtml, indexablePaths, metaTags } from "./src/nowa.mjs";
import { widgets } from "./src/nowa-widgets.mjs";
import { analytics } from "./src/layout.mjs";

if (offersSource.errors.length) {
  console.error("Błędy w pliku ofert:\n- " + offersSource.errors.join("\n- "));
  process.exit(1);
}
const root = dirname(fileURLToPath(import.meta.url));
const out = process.env.OUT_DIR ? join(process.cwd(), process.env.OUT_DIR) : join(root, "dist");
const hero = join(root, "../adam-hero-elias/dist");
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
// Obrazy, wideo, favicony (bez starych /assets).
await cp(join(root, "static"), out, { recursive: true, filter: (src) => !src.startsWith(join(root, "static", "assets")) });

// Wersjonowanie zasobów (?v=hash): przeglądarka i CDN trzymają je długo.
const hash = createHash("sha1");
for (const f of ["app.js", "styles.css", "pages.css"]) hash.update(await readFile(join(hero, f)));
hash.update(await readFile(join(root, "src/nowa-widgets.client.js")));
const V = hash.digest("hex").slice(0, 10);

await cp(hero, join(out, "nowa"), { recursive: true, filter: (src) => !src.endsWith("index.html") && !src.endsWith("ssr.html") });
await cp(join(root, "src/nowa-widgets.client.js"), join(out, "nowa", "widgets.js"));
// Linki wewnętrzne bez końcowego „/” (jak canonical i sitemap).
const noSlash = (html) => html.replace(/href="(\/[^"#?]*?[^\/"#?])\/([#?"])/g, 'href="$1$2');
const withWidgets = (html) => noSlash(html).replace("</head>", `${analytics()}</head>`).replace("</body>", `${widgets()}</body>`).replace("/nowa/widgets.js", `/nowa/widgets.js?v=${V}`);

// Strona główna.
const home = {
  title: "Refinansowanie kredytu hipotecznego w Trójmieście | Agent w kapeluszu — Adam Dąbrówka",
  description: "Pomagam obniżyć ratę kredytu hipotecznego: porównam oferty banków, policzę koszt zmiany i przeprowadzę Cię przez refinansowanie. Spotkanie w Gdańsku lub w Gdyni. Pomoc bezpłatna.",
  path: "/",
};
const ld = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: "Agent w kapeluszu — Adam Dąbrówka",
  description: home.description,
  url: site.url,
  telephone: "+48660480415",
  image: `${site.url}/nowa/adam.webp`,
  areaServed: ["Gdańsk", "Gdynia", "Sopot"],
  address: { "@type": "PostalAddress", streetAddress: "ul. Władysława Cieszyńskiego 12 lok. 73", postalCode: "81-881", addressLocality: "Sopot", addressCountry: "PL" },
  legalName: adam.company,
  taxID: adam.nip,
  hasMap: adam.maps,
  sameAs: [adam.instagram, adam.otodom, adam.maps],
};
const ssr = await readFile(join(hero, "ssr.html"), "utf8");
const heroHtml = (await readFile(join(hero, "index.html"), "utf8"))
  .replace(/<title>[^<]*<\/title>/, `<title>${home.title}</title><meta name="description" content="${home.description}">\n${metaTags(home)}<script type="application/ld+json">${JSON.stringify(ld)}</script>`)
  .replace(/(href|src)="(styles\.css|app\.js)"/g, `$1="/nowa/$2?v=${V}"`)
  // Prerenderowany HTML (adam-hero-elias/dist/ssr.html): treść i linki widoczne dla wyszukiwarek bez JS.
  .replace('<div id="root"></div>', () => `<div id="root">${ssr}</div>`);
await writeFile(join(out, "index.html"), withWidgets(heroHtml));

const pages = nowaPages(V);
const paths = new Set(["/"]);
for (const [path, html] of pages) {
  if (paths.has(path)) throw new Error(`Duplikat ścieżki: ${path}`);
  paths.add(path);
  await mkdir(join(out, path), { recursive: true });
  await writeFile(join(out, path, "index.html"), withWidgets(html));
}
await writeFile(join(out, "404.html"), withWidgets(notFoundHtml(V)));
await writeFile(join(out, "_paths.json"), JSON.stringify([...paths]));

const indexable = site.env === "production" ? indexablePaths() : [];
const today = new Date().toISOString().slice(0, 10);
await writeFile(join(out, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable
    .map((p) => `  <url><loc>${site.url}${p}</loc><lastmod>${today}</lastmod></url>`).join("\n")}\n</urlset>\n`);
await writeFile(join(out, "robots.txt"), site.env === "production"
  ? `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`
  : "User-agent: *\nDisallow: /\n");

console.log(`Zbudowano ${paths.size} stron → ${out} (env: ${site.env}, url: ${site.url}, w sitemap: ${indexable.length})`);
if (!crm.intakeKey) console.warn("UWAGA: brak CRM_URL/INTAKE_KEY — formularz nie wysyła zgłoszeń.");
if (site.env === "production" && !crm.intakeKey) process.exitCode = 1;
