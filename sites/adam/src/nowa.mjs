// Podstrony serwisu w stylu hero „Zmniejsz swoją ratę”: poradnik, nieruchomości, o mnie, miasta, dokumenty, 404.
// Statyczny HTML + wspólny /nowa/pages.css (zasoby zostają w /nowa/) + mały skrypt animacji.
import { articles } from "./articles.mjs";
import { activeOffers } from "./catalog.mjs";
import { esc } from "./layout.mjs";
import { site, adam } from "./config.mjs";
import { CITY, rodo, polityka } from "./pages.mjs";
import { annuity } from "./calc.mjs";

const PHONE = { label: "660 480 415", href: "#kontakt" };
const BASE = "";
const ASSETS = "/nowa";
const PROD = site.env === "production";
export const OG_IMAGE = "/img/og.jpg";
const minutes = (x) => Math.max(2, Math.round(x.body.flat().join(" ").split(/\s+/).length / 190));
const slugify = (t) => t.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const pln = (v) => `${Math.round(v).toLocaleString("pl-PL")} zł`;
const isPurchase = (x) => x.tag === "Zakup mieszkania";

const ICON = {
  phone: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',
};

const callBtn = (label = "Zostaw telefon", dark = false) =>
  `<a class="lp-btn${dark ? " is-dark" : ""}" href="${PHONE.href}"><span class="lp-btn-icon">${ICON.phone}</span><span class="lp-btn-roll"><span>${label}</span><span aria-hidden="true">${label}</span></span></a>`;

/** Nagłówek z maską słów — jak na stronie głównej. */
const title = (lines, accent = 1, tag = "h1", cls = "") =>
  `<${tag} class="lp-title ${cls}">${lines.map((line, row) => `<span class="lp-title-line${row === accent ? " is-accent" : ""}">${line.split(" ").map((w, i) => `<span class="lp-mask"><span class="lp-word" style="--d:${row * 0.12 + i * 0.06}s">${w}</span></span>`).join(" ")}</span>`).join("")}</${tag}>`;

const eyebrow = (t) => `<p class="lp-eyebrow rv"><span class="lp-dot" aria-hidden="true"></span>${t}</p>`;

const NAV = [[`${BASE}/`, "Start"], [`${BASE}/#oszczednosc`, "Kalkulator"], [`${BASE}/poradnik/`, "Poradnik"], [`${BASE}/nieruchomosci/`, "Nieruchomości"]];

const canon = (p) => (p.length > 1 ? p.replace(/\/$/, "") : p);
/** Wspólne meta: canonical, Open Graph, robots. */
export const metaTags = ({ title: t, description: d, path, noindex = false, image = OG_IMAGE }) =>
  `<meta name="robots" content="${noindex || !PROD ? "noindex" : "index,follow"}"><link rel="canonical" href="${site.url}${canon(path)}">
<meta property="og:type" content="website"><meta property="og:locale" content="pl_PL"><meta property="og:site_name" content="Agent w kapeluszu"><meta property="og:title" content="${esc(t)}"><meta property="og:description" content="${esc(d)}"><meta property="og:url" content="${site.url}${canon(path)}"><meta property="og:image" content="${site.url}${image}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest"><meta name="theme-color" content="#f6f4f0">`;

const FOOT_LINKS = `<a href="/o-mnie/">O mnie</a> · Refinansowanie: ${Object.values(CITY).map((c) => `<a href="${c.path}">${c.name}</a>`).join(" · ")}`;

const SOCIAL_ICONS = [
  [adam.instagram, "Instagram", '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6"/>'],
  [adam.otodom, "Otodom", '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><circle cx="12" cy="14.5" r="2.2"/>'],
  [adam.maps, "Google Maps", '<path d="M12 21s-7-6.2-7-11.2a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.6"/>'],
];
// Ikony profili Adama + dane firmy drobnym drukiem (dla wyszukiwarek, nie na pierwszym planie).
const SOCIAL = `<p class="np-social">${SOCIAL_ICONS.filter(([u]) => u).map(([u, n, d]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${n}" title="${n}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg></a>`).join("")}</p>`;
const FIRM = `${esc(adam.company)} · NIP ${adam.nip} · REGON ${adam.regon} · ${esc(adam.address)}`;

function shell({ title: docTitle, description, active, body, path, noindex = false, image, ld = "" }) {
  return `<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(docTitle)}</title><meta name="description" content="${esc(description)}">
${metaTags({ title: docTitle, description, path, noindex, image })}${ld}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@900&family=Figtree:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${ASSETS}/pages.css?v=__V__"></head>
<body class="lp np"><header class="np-head"><div class="lp-wrap np-head-in">
<a class="np-logo" href="${BASE}/"><svg aria-hidden="true" class="ea-nav-hat" viewBox="0 0 64 36"><path d="M17 24 C 17 10, 21 4, 32 4 C 43 4, 47 10, 47 24 Z"/><path class="ea-nav-hat-band" d="M17.4 19.5 H 46.6 V 24 H 17 Z"/><path d="M2 26.5 C 10 22.5, 54 22.5, 62 26.5 C 56 31.5, 8 31.5, 2 26.5 Z"/></svg>Agent w kapeluszu</a>
<nav aria-label="Główna"><ul>${NAV.map(([href, label]) => `<li><a href="${href}"${active === href ? ' aria-current="page"' : ""}>${label}</a></li>`).join("")}</ul></nav>
<a class="np-call" href="${PHONE.href}" aria-label="Zostaw telefon">${ICON.phone}<span>Zostaw telefon</span></a></div></header>
<main>${body}</main>
<footer class="lp-wrap lp-footer"><p>© 2026 Adam Dąbrówka · Trójmiasto</p><p>Adam Dąbrówka — pośrednik firmy Expander. Decyzję kredytową podejmuje bank.</p><p><a href="/polityka-prywatnosci/">Polityka prywatności</a> · <a href="/rodo/">RODO</a></p><p class="np-foot-links">${FOOT_LINKS}</p><p class="np-foot-firm">${FIRM}</p>${SOCIAL}</footer>
<a class="lp-sticky np-sticky" href="${PHONE.href}">${ICON.phone}<span>Zostaw telefon</span></a>
<script>(()=>{const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}}),{rootMargin:"0px 0px -8% 0px"});document.querySelectorAll(".rv,.lp-title,.np-card").forEach(el=>io.observe(el));
const chips=document.querySelectorAll("[data-tag]");chips.forEach(c=>c.addEventListener("click",()=>{chips.forEach(x=>x.setAttribute("aria-pressed",x===c));const t=c.dataset.tag;document.querySelectorAll("[data-card-tag]").forEach(k=>{k.hidden=t!=="*"&&k.dataset.cardTag!==t})}));document.querySelectorAll("[data-gallery]").forEach(g=>{const main=g.querySelector("[data-main]");g.querySelectorAll("[data-src]").forEach(b=>b.addEventListener("click",()=>{main.animate([{opacity:.2,transform:"scale(1.03)"},{opacity:1,transform:"none"}],{duration:500,easing:"cubic-bezier(.16,1,.3,1)"});main.src=b.dataset.src;main.alt=b.dataset.alt;g.querySelectorAll("[data-src]").forEach(x=>x.removeAttribute("aria-current"));b.setAttribute("aria-current","true")}))})})();</script>
</body></html>`;
}

/* ------------------------------ Poradnik ------------------------------ */

const card = (x, i = 0) => `<a class="np-card" data-card-tag="${esc(x.tag)}" href="${BASE}/poradnik/${x.slug}/" style="--d:${(i % 3) * 0.08}s">
<span class="np-card-img"><img src="/img/${x.img}.webp" alt="" loading="lazy"><em>${esc(x.tag)}</em></span>
<span class="np-card-body"><small>${minutes(x)} min czytania</small><b>${esc(x.title)}</b><span>${esc(x.lead)}</span><i>Czytaj ${ICON.arrow}</i></span></a>`;

function guideIndex() {
  const tags = [...new Set(articles.map((x) => x.tag))];
  return shell({
    title: "Poradnik — refinansowanie kredytu hipotecznego | Adam Dąbrówka",
    path: "/poradnik/",
    description: "Konkretne odpowiedzi o refinansowaniu kredytu hipotecznego, racie, kosztach zmiany banku i zakupie mieszkania w Trójmieście.",
    active: `${BASE}/poradnik/`,
    body: `<section class="lp-section np-hero"><div class="lp-wrap">${eyebrow(`Poradnik · ${articles.length} artykułów`)}${title(["Wiedza, która", "oszczędza."])}
<p class="np-lead rv">Refinansowanie, rata, koszty zmiany banku i zakup mieszkania. Bez bankowego żargonu — z liczbami i pytaniami, które warto zadać przed decyzją.</p>
<div class="np-chips rv" role="group" aria-label="Filtruj tematy"><button type="button" data-tag="*" aria-pressed="true">Wszystkie</button>${tags.map((t) => `<button type="button" data-tag="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join("")}</div>
<div class="np-grid">${articles.map(card).join("")}</div></div></section>
${finalCta()}`,
  });
}

function renderBody(body) {
  const toc = [];
  // Sekcje „Jak mogę pomóc” w artykułach o zakupie pomijamy: Adam nie pomaga w zakupie innych nieruchomości.
  let skip = false;
  const html = body.filter(([k, v]) => { if (k === "h2") skip = /jak mogę pomóc/i.test(v); return !skip; }).map(([k, v]) => {
    if (k === "h2") { const id = slugify(v); toc.push([id, v]); return `<h2 id="${id}" class="rv">${v}</h2>`; }
    if (k === "h3") return `<h3 class="rv">${v}</h3>`;
    if (k === "ul") return `<ul class="rv">${v.map((i) => `<li>${i}</li>`).join("")}</ul>`;
    return `<p class="rv">${v}</p>`;
  }).join("");
  return { html, toc };
}

function articlePage(x) {
  const { html, toc } = renderBody(x.body);
  const related = articles.filter((y) => y.slug !== x.slug && y.tag === x.tag).concat(articles.filter((y) => y.slug !== x.slug && y.tag !== x.tag)).slice(0, 3);
  const cta = isPurchase(x)
    ? `<aside class="np-cta rv"><p class="np-cta-k">Na sprzedaż</p><h2>Zobacz nieruchomości z mojej oferty.</h2><p>Sprzedaję kilka konkretnych mieszkań i domów w Trójmieście. Zostaw telefon, jeśli któraś Cię interesuje.</p><div class="np-cta-row"><a class="lp-btn" href="${BASE}/nieruchomosci/"><span class="lp-btn-icon">${ICON.arrow}</span><span class="lp-btn-roll"><span>Zobacz oferty</span><span aria-hidden="true">Zobacz oferty</span></span></a>${callBtn("Zostaw telefon", true)}</div></aside>`
    : `<aside class="np-cta rv"><p class="np-cta-k">Twój kredyt</p><h2>Sprawdźmy, ile możesz zaoszczędzić.</h2><p>Zostaw telefon, umówimy spotkanie i policzę, ile możesz zaoszczędzić. Moja pomoc jest bezpłatna.</p><div class="np-cta-row">${callBtn()}<a class="lp-link" href="${BASE}/#oszczednosc">Najpierw policzę sam ${ICON.arrow}</a></div></aside>`;
  return shell({
    title: `${x.title} | Poradnik Adama Dąbrówki`,
    path: `/poradnik/${x.slug}/`,
    image: x.img ? `/img/${x.img}.webp` : undefined,
    description: x.lead,
    active: `${BASE}/poradnik/`,
    body: `<article><header class="np-art-head"><div class="lp-wrap">
<a class="np-back rv" href="${BASE}/poradnik/">← Poradnik</a>
<p class="np-meta rv"><span>${esc(x.tag)}</span><span>Adam Dąbrówka</span><span>${minutes(x)} min czytania</span></p>
<h1 class="np-art-title rv">${esc(x.title)}</h1><p class="np-lead rv">${esc(x.lead)}</p></div>
<div class="lp-wrap"><figure class="np-art-img rv"><img src="/img/${x.img}.webp" alt=""></figure></div></header>
<div class="lp-wrap np-art">${toc.length ? `<nav class="np-toc" aria-label="Spis treści"><p>W artykule</p><ol>${toc.map(([id, t]) => `<li><a href="#${id}">${t}</a></li>`).join("")}</ol></nav>` : "<div></div>"}
<div class="np-prose">${html}${cta}</div></div></article>
<section class="lp-section np-related"><div class="lp-wrap">${eyebrow("Czytaj dalej")}${title(["Więcej", "z poradnika."], 1, "h2")}<div class="np-grid">${related.map(card).join("")}</div></div></section>`,
  });
}

/* ---------------------------- Nieruchomości ---------------------------- */

const offerCard = (o, i) => {
  const cover = o.images?.[0];
  return `<a class="np-card np-offer" href="${BASE}/nieruchomosci/${o.slug}/" style="--d:${(i % 3) * 0.08}s">
<span class="np-card-img">${cover ? `<img src="${cover.src}" alt="${esc(cover.alt)}" loading="lazy">` : ""}<em>${esc(o.city)}${o.district ? ` · ${esc(o.district)}` : ""}</em></span>
<span class="np-card-body"><b>${esc(o.title)}</b><span class="np-offer-facts">${o.area ? `<span>${String(o.area).replace(".", ",")} m²</span>` : ""}${o.rooms ? `<span>${o.rooms} pok.</span>` : ""}</span>
<strong class="np-price">${o.price ? pln(o.price) : "Cena na telefon"}</strong><i>Zobacz ofertę ${ICON.arrow}</i></span></a>`;
};

function estatePage() {
  const steps = [
    ["Wybierasz", "Wybierasz nieruchomość z mojej oferty i dzwonisz z pytaniami."],
    ["Oglądamy", "Umawiam oglądanie, odpowiadam na pytania i pokazuję dokumenty nieruchomości."],
    ["Ustalamy", "Omawiamy cenę i warunki sprzedaży tej nieruchomości."],
    ["Klucze", "Sprawa kończy się u notariusza i odbiorem kluczy."],
  ];
  return shell({
    title: "Nieruchomości na sprzedaż | Adam Dąbrówka, Trójmiasto",
    path: "/nieruchomosci/",
    description: "Mieszkania i domy na sprzedaż z oferty Adama Dąbrówki, agenta nieruchomości w Trójmieście.",
    active: `${BASE}/nieruchomosci/`,
    body: `<section class="lp-section np-hero"><div class="lp-wrap">${eyebrow("Nieruchomości · Trójmiasto")}${title(["Nieruchomości", "na sprzedaż."])}
<p class="np-lead rv">Jestem agentem nieruchomości i sprzedaję te konkretne nieruchomości. Jeśli któraś Cię interesuje — zadzwoń, opowiem o szczegółach i umówimy oglądanie.</p>
<p class="np-note rv"><b>Ważne:</b> zajmuję się wyłącznie sprzedażą nieruchomości z mojej oferty poniżej. Nie szukam mieszkań na zamówienie i nie pomagam w zakupie innych nieruchomości ani w uzyskaniu kredytu na zakup.</p>
${activeOffers.length ? `<div class="np-grid">${activeOffers.map(offerCard).join("")}</div>` : `<p class="np-lead rv">Obecnie brak ofert.</p>`}</div></section>
<section class="lp-section lp-dark"><div class="lp-wrap">${eyebrow("Jak kupujemy")}${title(["Od oglądania", "do kluczy."], 1, "h2")}
<ol class="lp-steps np-steps"><span aria-hidden="true" class="lp-steps-line is-x"></span><span aria-hidden="true" class="lp-steps-line is-y"></span>${steps.map(([t, d], i) => `<li class="lp-step rv" style="--d:${i * 0.1}s"><span class="lp-step-num">${String(i + 1).padStart(2, "0")}</span><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol></div></section>
${finalCta("Halo,", "Adam?", "Zostaw telefon, opowiem o wybranej ofercie i umówimy oglądanie.", "nieruchomości")}`,
  });
}

const leadForm = (src) => `<form class="nw-form rv" data-nw-form data-src="${esc(src)}" novalidate><p class="nw-form-k">Oddzwonię jak najszybciej</p><input type="text" name="website" tabindex="-1" autocomplete="off" class="nw-hp" aria-hidden="true">
<div class="nw-form-row"><label class="nw-cb-f"><span>Imię i nazwisko</span><input type="text" name="name" autocomplete="name" placeholder="np. Anna Kowalska" required></label><label class="nw-cb-f"><span>Telefon</span><input type="tel" name="phone" inputmode="tel" autocomplete="tel" placeholder="np. 500 600 700" required></label><label class="nw-cb-f nw-cb-wide"><span>E-mail</span><input type="email" name="email" inputmode="email" autocomplete="email" placeholder="np. anna@gmail.com" required></label><button type="submit" class="nw-b">Oddzwoń do mnie</button></div>
<label class="nw-cb-c"><input type="checkbox" name="consent" required><span>Zgadzam się na kontakt telefoniczny w sprawie mojego zapytania. <a href="/polityka-prywatnosci/">Polityka prywatności</a></span></label><p class="nw-cb-e" role="alert"></p></form>`;

function finalCta(a = "Halo,", b = "Adam?", text = "Zostaw telefon i opowiedz o swoim kredycie, a po rozmowie będziesz wiedzieć, ile możesz zaoszczędzić. Moja pomoc jest bezpłatna.", src = "poradnik") {
  return `<section class="lp-final" id="kontakt"><div class="lp-wrap">${eyebrow("Jeden telefon")}${title([a, b], 0, "h2")}<div class="lp-final-row rv"><p>${text}</p></div>${leadForm(src)}</div></section>`;
}

function offerPage(o) {
  const imgs = o.images || [];
  const facts = [
    ["Cena", o.price ? pln(o.price) : "na telefon"],
    o.area && ["Powierzchnia", `${String(o.area).replace(".", ",")} m²`],
    o.rooms && ["Pokoje", String(o.rooms)],
    o.price && o.area && ["Cena za m²", pln(o.price / o.area)],
    ["Lokalizacja", [o.city, o.district].filter(Boolean).join(", ")],
    ...(o.features || []),
  ].filter(Boolean).filter(([k], i, all) => all.findIndex(([x]) => x === k) === i);
  const others = activeOffers.filter((x) => x.slug !== o.slug);
  return shell({
    title: `${o.title} | Adam Dąbrówka, nieruchomości`,
    path: `/nieruchomosci/${o.slug}/`,
    image: o.images?.[0]?.src,
    description: (o.description || "").split("\n")[0].slice(0, 160),
    active: `${BASE}/nieruchomosci/`,
    body: `<section class="np-art-head"><div class="lp-wrap">
<a class="np-back rv" href="${BASE}/nieruchomosci/">← Nieruchomości</a>
<p class="np-meta rv"><span>Na sprzedaż</span><span>${esc([o.city, o.district].filter(Boolean).join(" · "))}</span></p>
<h1 class="np-art-title np-offer-title rv">${esc(o.title)}</h1>
<p class="np-offer-price rv">${o.price ? pln(o.price) : "Cena na telefon"}</p></div>
<div class="lp-wrap"><div class="np-gallery rv" data-gallery>
<figure class="np-gallery-main">${imgs[0] ? `<img src="${imgs[0].src}" alt="${esc(imgs[0].alt)}" data-main>` : ""}</figure>
${imgs.length > 1 ? `<div class="np-thumbs">${imgs.map((im, i) => `<button type="button" aria-label="Zdjęcie ${i + 1}"${i === 0 ? ' aria-current="true"' : ""} data-src="${im.src}" data-alt="${esc(im.alt)}"><img src="${im.src}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
</div></div></section>
<div class="lp-wrap np-art np-offer-body">
<aside class="np-offer-side rv"><dl>${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>${callBtn("Zapytaj o ofertę")}</aside>
<div class="np-prose">${(o.description || "").split(/\n+/).filter(Boolean).map((t) => `<p class="rv">${esc(t)}</p>`).join("")}
<aside class="np-cta rv"><p class="np-cta-k">Oglądanie</p><h2>Chcesz zobaczyć na żywo?</h2><p>Zostaw telefon, opowiem o szczegółach i umówimy termin oglądania.</p><div class="np-cta-row">${callBtn()}</div></aside></div></div>
${others.length ? `<section class="lp-section np-related"><div class="lp-wrap">${eyebrow("Inne oferty")}${title(["Zobacz też", "inne oferty."], 1, "h2")}<div class="np-grid">${others.map(offerCard).join("")}</div></div></section>` : ""}`,
  });
}

/* ------------------------------ O mnie ------------------------------ */

const DUTIES = [
  ["Liczę uczciwie", "Pokazuję pełny koszt zmiany, nie tylko niższą ratę."],
  ["Mówię wprost", "Jeśli zmiana nie ma sensu, usłyszysz to ode mnie."],
  ["Prowadzę proces", "Wyjaśniam kolejne kroki i pilnuję terminów."],
  ["Jestem pod ręką", "Jedna osoba do kontaktu od pierwszej rozmowy do końca."],
];

function aboutPage() {
  return shell({
    title: "O mnie — Adam Dąbrówka, refinansowanie kredytu w Trójmieście",
    description: "Kim jest Adam Dąbrówka i jak pracuje: pięć lat doświadczenia z klientami w Trójmieście, bezpłatna pomoc w refinansowaniu kredytu hipotecznego.",
    path: "/o-mnie/",
    active: "",
    body: `<section class="lp-section np-hero"><div class="lp-wrap np-about">
<div>${eyebrow("O mnie · Sopot")}${title(["Cześć,", "jestem Adam."])}
<p class="np-lead rv">Jestem agentem nieruchomości z Sopotu i od pięciu lat pracuję z klientami w Trójmieście. Osobom spłacającym kredyt hipoteczny pomagam sprawdzić, czy da się go spłacać taniej — i przeprowadzam je przez zmianę banku. Moja pomoc jest bezpłatna.</p>
<p class="np-lead rv">Sprzedaję też kilka konkretnych nieruchomości z <a class="lp-link" href="/nieruchomosci/">mojej oferty</a>.</p>
<div class="np-cta-row rv">${callBtn()}</div></div>
<figure class="np-about-img rv"><img src="${ASSETS}/adam.webp" width="1220" height="1160" alt="Adam Dąbrówka" loading="lazy"></figure></div></section>
<section class="lp-section lp-dark"><div class="lp-wrap">${eyebrow("Jak pracuję")}${title(["Bank widzi wniosek.", "Ja — całą sytuację."], 1, "h2")}
<p class="np-quote rv">„Kredyt to nie wniosek, tylko kilkanaście lat Twojego budżetu. Zanim cokolwiek podpiszesz, chcę, żebyś rozumiał, za co płacisz.”</p>
<ol class="lp-steps np-steps"><span aria-hidden="true" class="lp-steps-line is-x"></span><span aria-hidden="true" class="lp-steps-line is-y"></span>${DUTIES.map(([t, d], i) => `<li class="lp-step rv" style="--d:${i * 0.1}s"><span class="lp-step-num">${String(i + 1).padStart(2, "0")}</span><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol></div></section>
<section class="lp-section"><div class="lp-wrap"><div class="np-stats">
<div class="rv"><b>≈ 550 000 zł</b><span>zaoszczędzili moi klienci</span></div><div class="rv" style="--d:.08s"><b>5 lat</b><span>doświadczenia</span></div><div class="rv" style="--d:.16s"><b>0 zł</b><span>za moją pomoc</span></div></div></div></section>
${finalCta("Halo,", "Adam?", undefined, "o mnie")}`,
  });
}

/* ------------------------------ Miasta ------------------------------ */

const faqList = (items) => `<div class="lp-faq">${items.map(([q, a], i) => `<details class="lp-faq-item rv" style="--d:${i * 0.05}s"><summary><span>${esc(q)}</span><span class="lp-faq-icon" aria-hidden="true">+</span></summary><div class="lp-faq-answer"><p>${esc(a)}</p></div></details>`).join("")}</div>`;
const CITY_FAQ = (c) => [
  [`Czy refinansowanie kredytu ${c.in} zawsze się opłaca?`, "Nie. Zależy to od różnicy w oprocentowaniu, pozostałego kapitału, okresu spłaty i kosztów zmiany. Dlatego najpierw liczymy — czasem uczciwa odpowiedź brzmi „na razie nie”."],
  ["Ile kosztuje Twoja pomoc?", "Moja pomoc jest w 100% bezpłatna. Po Twojej stronie jest wycena nieruchomości (około 450 zł za mieszkanie, 600 zł za dom) oraz wpis i wykreślenie hipoteki — 319 zł. Banki często dają za przeniesienie kredytu bonus około 1000 zł, który może pokryć te koszty."],
  ["Ile trwa cały proces?", "Około 4–8 tygodni, a jego długość zależy od wielu czynników."],
  ["Czy muszę mieć dokumenty na pierwszą rozmowę?", "Nie. Wystarczy, że opowiesz o kredycie: ile zostało do spłaty, jakie masz oprocentowanie i co chcesz osiągnąć."],
  ["Kto podejmuje decyzję kredytową?", "Zawsze bank. Ja porównuję warunki i prowadzę Cię przez proces, a Ty decydujesz, czy z tego skorzystać."],
  ...c.faq,
];
const CITY_DESC = {
  trojmiasto: "Refinansowanie kredytu hipotecznego w Trójmieście. Bezpłatna pomoc Adama Dąbrówki: porównam warunki, policzę koszty i powiem wprost, czy zmiana banku ma sens.",
  gdansk: "Refinansowanie kredytu hipotecznego w Gdańsku. Sprawdzę, czy rata może być niższa, i policzę koszt zmiany banku. Pomoc bezpłatna.",
  gdynia: "Refinansowanie kredytu hipotecznego w Gdyni. Porównam oferty banków i powiem, czy zmiana kredytu się opłaci. Pomoc bezpłatna.",
  sopot: "Refinansowanie kredytu hipotecznego w Sopocie: wyższe kwoty, mieszkania pod wynajem. Sprawdzę, czy zmiana banku obniży koszt kredytu. Pomoc bezpłatna.",
};
const pct = (v) => `${String(v).replace(".", ",")}%`;

function cityPage(key) {
  const c = CITY[key];
  const e = c.ex, eF = annuity(e.balance, e.from, e.years * 12), eT = annuity(e.balance, e.to, e.years * 12);
  const steps = [
    ["Dzwonisz", "Telefon lub numer w formularzu. Krótko opowiadasz o kredycie i umawiamy spotkanie."],
    ["Spotykamy się", "W biurze w Gdańsku lub w Gdyni (ewentualnie online) porównuję Twoje warunki z ofertami banków i liczę pełny koszt zmiany."],
    ["Decydujesz", "Dostajesz konkretne liczby. Jeśli zmiana się opłaca — prowadzę Cię przez cały proces."],
  ];
  const local = key === "trojmiasto"
    ? c.local.map(([t, d, u], i) => `<a class="np-card np-info" href="${u}" style="--d:${i * 0.08}s"><span class="np-card-body"><b>${t}</b><span>${d}</span><i>Refinansowanie: ${t} ${ICON.arrow}</i></span></a>`).join("")
    : c.local.map(([t, d], i) => `<div class="np-card np-info" style="--d:${i * 0.08}s"><span class="np-card-body"><b>${t}</b><span>${d}</span></span></div>`).join("");
  const guides = ["czy-refinansowanie-kredytu-sie-oplaca", "koszty-zmiany-kredytu-hipotecznego", `refinansowanie-kredytu-hipotecznego-${key === "trojmiasto" ? "gdansk" : key}`].map((sl) => articles.find((x) => x.slug === sl)).filter(Boolean);
  return shell({
    title: `Refinansowanie kredytu hipotecznego ${c.in} | Adam Dąbrówka`,
    description: CITY_DESC[key],
    path: c.path,
    active: "",
    body: `<section class="lp-section np-hero"><div class="lp-wrap">${eyebrow(`Refinansowanie kredytu · ${c.name}`)}${title(["Niższa rata", `${c.in.replace(/^w /, "w\u00a0")}.`])}
<p class="np-lead rv">${esc(c.lead)}</p>
<ul class="np-ticks rv"><li>Pomoc bezpłatna, bez zobowiązań</li><li>Bez dokumentów na start</li><li>Uczciwa odpowiedź — także gdy zmiana nie ma sensu</li></ul>
<div class="np-cta-row rv">${callBtn()}<a class="lp-link" href="/#oszczednosc">Policz, ile możesz zyskać ${ICON.arrow}</a></div></div></section>
<section class="lp-section np-related"><div class="lp-wrap">${eyebrow("Dla kogo")}${title(["Kiedy warto", "sprawdzić?"], 1, "h2")}
<div class="np-grid">${c.cards.map(([t, d], i) => `<div class="np-card np-info" style="--d:${i * 0.08}s"><span class="np-card-body"><small>0${i + 1}</small><b>${t}</b><span>${d}</span></span></div>`).join("")}</div></div></section>
<section class="lp-section"><div class="lp-wrap">${eyebrow("Przykład")}${title([`Kredyt ${pln(e.balance)}`, `na ${e.years} lat.`], 1, "h2")}
<div class="np-example rv"><p>Oprocentowanie <s>${pct(e.from)}</s> → <b>${pct(e.to)}</b></p><p class="np-example-r"><s>${pln(eF)}</s><strong>${pln(eT)}</strong><span>rata miesięcznie</span></p><p class="np-example-s">To ok. <b>${pln(eF - eT)}</b> mniej co miesiąc. Przykład poglądowy — przed decyzją liczę też koszty zmiany.</p></div></div></section>
<section class="lp-section np-related"><div class="lp-wrap">${eyebrow(key === "trojmiasto" ? "Obszar działania" : `Rynek ${c.in}`)}${title(key === "trojmiasto" ? ["Trzy miasta,", "jedna rozmowa."] : ["Kredyty", `${c.in}.`], 1, "h2")}
<p class="np-lead rv">${esc(c.localIntro)}</p><div class="np-grid">${local}</div></div></section>
<section class="lp-section lp-dark"><div class="lp-wrap">${eyebrow("Jak to działa")}${title(["Trzy kroki", "do niższej raty."], 1, "h2")}
<ol class="lp-steps np-steps np-steps-3"><span aria-hidden="true" class="lp-steps-line is-x"></span><span aria-hidden="true" class="lp-steps-line is-y"></span>${steps.map(([t, d], i) => `<li class="lp-step rv" style="--d:${i * 0.1}s"><span class="lp-step-num">${String(i + 1).padStart(2, "0")}</span><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol></div></section>
<section class="lp-section lp-faq-section np-faq"><div class="lp-wrap lp-faq-grid"><div>${eyebrow("Pytania")}${title(["Zanim", "zadzwonisz."], 1, "h2")}</div>${faqList(CITY_FAQ(c))}</div></section>
${guides.length ? `<section class="lp-section np-related"><div class="lp-wrap">${eyebrow("Poradnik")}${title(["Przeczytaj,", "zanim zdecydujesz."], 1, "h2")}<div class="np-grid">${guides.map(card).join("")}</div></div></section>` : ""}
${finalCta("Halo,", "Adam?", undefined, `miasto: ${c.name}`)}`,
    ld: `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: CITY_FAQ(c).map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) })}</script>`,
  });
}

/* ------------------------------ Dokumenty ------------------------------ */

const prose = (p) => {
  const h = p.html();
  return h.slice(h.indexOf("<h2")).replace(/<\/article>\s*<\/section>\s*$|<\/section>\s*$/, "")
    .replace("(refinansowanie kredytu, zakup mieszkania)", "(refinansowanie kredytu, nieruchomość z mojej oferty)")
    .replace("refinansowania kredytu lub zakupu mieszkania", "refinansowania kredytu lub nieruchomości z mojej oferty")
    .replace("Dane wpisywane do kalkulatorów", "Dane wpisywane do kalkulatora");
};
const docPage = (p, label) => shell({
  title: p.title,
  description: p.description,
  path: p.path,
  noindex: true,
  active: "",
  body: `<section class="np-art-head"><div class="lp-wrap">${eyebrow("Informacje")}<h1 class="np-art-title rv">${label}</h1></div></section>
<div class="lp-wrap np-doc"><div class="np-prose rv">${prose(p)}</div></div>`,
});

function notFoundPage() {
  return shell({
    title: "Nie znaleziono strony | Agent w kapeluszu",
    description: "Ta strona nie istnieje.",
    path: "/404",
    noindex: true,
    active: "",
    body: `<section class="lp-section np-hero"><div class="lp-wrap">${eyebrow("404")}${title(["Tej strony", "nie ma."])}
<p class="np-lead rv">Mogła zostać przeniesiona albo oferta jest już nieaktualna. Zacznij od strony głównej albo zadzwoń.</p>
<div class="np-cta-row rv"><a class="lp-btn" href="/"><span class="lp-btn-icon">${ICON.arrow}</span><span class="lp-btn-roll"><span>Strona główna</span><span aria-hidden="true">Strona główna</span></span></a>${callBtn("Zostaw telefon", true)}</div></div></section>`,
  });
}

/** Lista stron: [ścieżka bez końcowego ukośnika, html]. */
export function nowaPages(version) {
  // Przyciski „Zadzwoń” prowadzą do formularza: na stronie, jeśli jest, inaczej do formularza na głównej.
  const form = (html) => (html.includes('id="kontakt"') ? html : html.replaceAll('href="#kontakt"', 'href="/#kontakt"'));
  const v = (html) => form(html).replaceAll("__V__", version).replace(/href="\/kalkulator[^"#]*"/g, 'href="/#oszczednosc"').replace(/href="\/oferta\/refinansowanie-kredytu-hipotecznego\/?"/g, 'href="/"');
  return [
    [`${BASE}/poradnik`, v(guideIndex())],
    ...articles.map((x) => [`${BASE}/poradnik/${x.slug}`, v(articlePage(x))]),
    [`${BASE}/nieruchomosci`, v(estatePage())],
    ...activeOffers.map((o) => [`${BASE}/nieruchomosci/${o.slug}`, v(offerPage(o))]),
    ["/o-mnie", v(aboutPage())],
    ...Object.keys(CITY).map((k) => [CITY[k].path.replace(/\/$/, ""), v(cityPage(k))]),
    ["/polityka-prywatnosci", v(docPage(polityka, "Polityka prywatności"))],
    ["/rodo", v(docPage(rodo, "RODO — klauzula informacyjna"))],
  ];
}

export const notFoundHtml = (version) => notFoundPage().replaceAll("__V__", version).replaceAll('href="#kontakt"', 'href="/#kontakt"');
/** Strony do sitemap (bez dokumentów). */
export const indexablePaths = () => ["/", "/poradnik", ...articles.map((x) => `/poradnik/${x.slug}`), "/nieruchomosci", ...activeOffers.map((o) => `/nieruchomosci/${o.slug}`), "/o-mnie", ...Object.values(CITY).map((c) => c.path.replace(/\/$/, ""))];
