// Strony nowej wersji serwisu (/nowa/...) w stylu hero „Halo, kredyt?”: poradnik i nieruchomości.
// Statyczny HTML + wspólny /nowa/pages.css + mały skrypt animacji (pojawianie się przy przewijaniu).
import { articles } from "./articles.mjs";
import { activeOffers } from "./catalog.mjs";
import { esc } from "./layout.mjs";

const PHONE = { label: "660 480 415", href: "tel:+48660480415" };
const BASE = "/nowa";
const minutes = (x) => Math.max(2, Math.round(x.body.flat().join(" ").split(/\s+/).length / 190));
const slugify = (t) => t.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const pln = (v) => `${Math.round(v).toLocaleString("pl-PL")} zł`;
const isPurchase = (x) => x.tag === "Zakup mieszkania";

const ICON = {
  phone: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>',
};

const callBtn = (label = `Zadzwoń: ${PHONE.label}`, dark = false) =>
  `<a class="lp-btn${dark ? " is-dark" : ""}" href="${PHONE.href}"><span class="lp-btn-icon">${ICON.phone}</span><span class="lp-btn-roll"><span>${label}</span><span aria-hidden="true">${label}</span></span></a>`;

/** Nagłówek z maską słów — jak na stronie głównej. */
const title = (lines, accent = 1, tag = "h1", cls = "") =>
  `<${tag} class="lp-title ${cls}">${lines.map((line, row) => `<span class="lp-title-line${row === accent ? " is-accent" : ""}">${line.split(" ").map((w, i) => `<span class="lp-mask"><span class="lp-word" style="--d:${row * 0.12 + i * 0.06}s">${w}</span></span>`).join(" ")}</span>`).join("")}</${tag}>`;

const eyebrow = (t) => `<p class="lp-eyebrow rv"><span class="lp-dot" aria-hidden="true"></span>${t}</p>`;

const NAV = [[`${BASE}/`, "Start"], [`${BASE}/#oszczednosc`, "Kalkulator"], [`${BASE}/poradnik/`, "Poradnik"], [`${BASE}/nieruchomosci/`, "Nieruchomości"]];

function shell({ title: docTitle, description, active, body }) {
  return `<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(docTitle)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="noindex">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@900&family=Figtree:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${BASE}/pages.css?v=__V__"></head>
<body class="lp np"><header class="np-head"><div class="lp-wrap np-head-in">
<a class="np-logo" href="${BASE}/">Adam Dąbrówka</a>
<nav aria-label="Główna"><ul>${NAV.map(([href, label]) => `<li><a href="${href}"${active === href ? ' aria-current="page"' : ""}>${label}</a></li>`).join("")}</ul></nav>
<a class="np-call" href="${PHONE.href}">${ICON.phone}<span>Zadzwoń</span></a></div></header>
<main>${body}</main>
<footer class="lp-wrap lp-footer"><p>© 2026 Adam Dąbrówka · Trójmiasto i online</p><p>Adam Dąbrówka nie jest doradcą kredytowym; decyzję kredytową podejmuje bank.</p><p><a href="/polityka-prywatnosci/">Polityka prywatności</a> · <a href="/rodo/">RODO</a></p></footer>
<a class="lp-sticky np-sticky" href="${PHONE.href}">${ICON.phone}<span>Zadzwoń: ${PHONE.label}</span></a>
<script>(()=>{const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}}),{rootMargin:"0px 0px -8% 0px"});document.querySelectorAll(".rv,.lp-title,.np-card").forEach(el=>io.observe(el));
const chips=document.querySelectorAll("[data-tag]");chips.forEach(c=>c.addEventListener("click",()=>{chips.forEach(x=>x.setAttribute("aria-pressed",x===c));const t=c.dataset.tag;document.querySelectorAll("[data-card-tag]").forEach(k=>{k.hidden=t!=="*"&&k.dataset.cardTag!==t})}))})();</script>
</body></html>`;
}

/* ------------------------------ Poradnik ------------------------------ */

const card = (x, i = 0) => `<a class="np-card" data-card-tag="${esc(x.tag)}" href="${BASE}/poradnik/${x.slug}/" style="--d:${(i % 3) * 0.08}s">
<span class="np-card-img"><img src="/img/${x.img}.webp" alt="" loading="lazy"><em>${esc(x.tag)}</em></span>
<span class="np-card-body"><small>${minutes(x)} min czytania</small><b>${esc(x.title)}</b><span>${esc(x.lead)}</span><i>Czytaj ${ICON.arrow}</i></span></a>`;

function guideIndex() {
  const tags = [...new Set(articles.map((x) => x.tag))];
  return shell({
    title: "Poradnik — refinansowanie kredytu i zakup mieszkania | Adam Dąbrówka",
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
  const html = body.map(([k, v]) => {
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
    ? `<aside class="np-cta rv"><p class="np-cta-k">Szukasz mieszkania?</p><h2>Zobacz mieszkania z mojej oferty.</h2><p>Jestem agentem nieruchomości: pokażę mieszkania, umówię oglądanie i przeprowadzę przez zakup do aktu notarialnego.</p><div class="np-cta-row"><a class="lp-btn" href="${BASE}/nieruchomosci/"><span class="lp-btn-icon">${ICON.arrow}</span><span class="lp-btn-roll"><span>Zobacz oferty</span><span aria-hidden="true">Zobacz oferty</span></span></a>${callBtn("Zadzwoń", true)}</div></aside>`
    : `<aside class="np-cta rv"><p class="np-cta-k">Twój kredyt</p><h2>Sprawdźmy, ile możesz zaoszczędzić.</h2><p>Jeden telefon wystarczy, żeby poznać liczby. Moja pomoc jest bezpłatna.</p><div class="np-cta-row">${callBtn()}<a class="lp-link" href="${BASE}/#oszczednosc">Najpierw policzę sam ${ICON.arrow}</a></div></aside>`;
  return shell({
    title: `${x.title} | Poradnik Adama Dąbrówki`,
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
  return `<a class="np-card np-offer" href="/nieruchomosci/${o.slug}/" style="--d:${(i % 3) * 0.08}s">
<span class="np-card-img">${cover ? `<img src="${cover.src}" alt="${esc(cover.alt)}" loading="lazy">` : ""}<em>${esc(o.city)}${o.district ? ` · ${esc(o.district)}` : ""}</em></span>
<span class="np-card-body"><b>${esc(o.title)}</b><span class="np-offer-facts">${o.area ? `<span>${String(o.area).replace(".", ",")} m²</span>` : ""}${o.rooms ? `<span>${o.rooms} pok.</span>` : ""}</span>
<strong class="np-price">${o.price ? pln(o.price) : "Cena na telefon"}</strong><i>Zobacz ofertę ${ICON.arrow}</i></span></a>`;
};

function estatePage() {
  const steps = [
    ["Wybierasz", "Przeglądasz mieszkania i domy z mojej oferty albo mówisz mi, czego szukasz."],
    ["Oglądamy", "Umawiam oglądanie, odpowiadam na pytania i pokazuję dokumenty nieruchomości."],
    ["Negocjujemy", "Pomagam ustalić warunki ze sprzedającym i przygotować umowę przedwstępną."],
    ["Klucze", "Prowadzę Cię aż do aktu notarialnego i odbioru kluczy."],
  ];
  return shell({
    title: "Nieruchomości — kup mieszkanie ze mną | Adam Dąbrówka, Trójmiasto",
    description: "Mieszkania i domy z oferty Adama Dąbrówki, agenta nieruchomości w Trójmieście. Oglądanie, negocjacje i wsparcie aż do aktu notarialnego.",
    active: `${BASE}/nieruchomosci/`,
    body: `<section class="lp-section np-hero"><div class="lp-wrap">${eyebrow("Nieruchomości · Trójmiasto")}${title(["Kup mieszkanie", "ze mną."])}
<p class="np-lead rv">Jestem agentem nieruchomości. Pokażę Ci mieszkania i domy z mojej oferty, umówię oglądanie i przeprowadzę przez zakup aż do aktu notarialnego.</p>
<p class="np-note rv"><b>Ważne:</b> przy zakupie mieszkania nie pośredniczę w kredycie. Kredyt na zakup załatwiasz w swoim banku lub u doradcy kredytowego. Ja pomagam w samej transakcji.</p>
${activeOffers.length ? `<div class="np-grid">${activeOffers.map(offerCard).join("")}</div>` : `<p class="np-lead rv">Nowe oferty wkrótce. Zadzwoń — powiem, co mam w przygotowaniu.</p>`}</div></section>
<section class="lp-section lp-dark"><div class="lp-wrap">${eyebrow("Jak kupujemy")}${title(["Od oglądania", "do kluczy."], 1, "h2")}
<ol class="lp-steps np-steps">${steps.map(([t, d], i) => `<li class="lp-step rv" style="--d:${i * 0.1}s"><span class="lp-step-num">${String(i + 1).padStart(2, "0")}</span><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol></div></section>
${finalCta("Halo,", "Adam?", "Zadzwoń i powiedz, czego szukasz. Opowiem o ofertach i umówimy oglądanie.")}`,
  });
}

function finalCta(a = "Halo,", b = "Adam?", text = "Zadzwoń, opowiedz o swoim kredycie, a po rozmowie będziesz wiedzieć, ile możesz zaoszczędzić. Moja pomoc jest bezpłatna.") {
  return `<section class="lp-final"><div class="lp-wrap">${eyebrow("Jeden telefon")}${title([a, b], 0, "h2")}<div class="lp-final-row rv"><p>${text}</p><div class="lp-final-cta">${callBtn()}</div></div></div></section>`;
}

/** Lista stron: [ścieżka bez końcowego ukośnika, html]. */
export function nowaPages(version) {
  const v = (html) => html.replaceAll("__V__", version);
  return [
    [`${BASE}/poradnik`, v(guideIndex())],
    ...articles.map((x) => [`${BASE}/poradnik/${x.slug}`, v(articlePage(x))]),
    [`${BASE}/nieruchomosci`, v(estatePage())],
  ];
}
