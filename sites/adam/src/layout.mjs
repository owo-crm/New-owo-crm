// Wspólne elementy: <head>, nawigacja, stopka, okruszki, formularz, FAQ.
import { site, crm, adam } from "./config.mjs";

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const abs = (path) => site.url + path;

// Menu: pozycje z listą rozwijaną (desktop: najechanie/fokus; mobile: płaska lista).
const NAV = [
  ["/oferta/", "Oferta", [["/oferta/refinansowanie-kredytu-hipotecznego/", "Refinansowanie kredytu hipotecznego"], ["/oferta/#renegocjacja", "Renegocjacja warunków"]]],
  ["/kalkulatory/", "Kalkulatory", [["/kalkulator-refinansowania-kredytu/", "Refinansowanie"], ["/kalkulator-nadplat-kredytu-hipotecznego/", "Nadpłata"], ["/kalkulator-raty-kredytu-hipotecznego/", "Rata kredytu"], ["/kalkulator-zdolnosci-kredytowej/", "Zdolność kredytowa"]]],
  ["/poradnik/", "Poradnik"],
  ["/o-mnie/", "O mnie"],
];
const flat = NAV.flatMap(([u, n, sub]) => (sub ? [[u, n], ...sub] : [[u, n]]));

export function head(p) {
  const index = site.env === "production" && !p.noindex;
  const img = abs(p.ogImage || "/img/adam-laptop.webp");
  const ld = [
    { "@context": "https://schema.org", "@type": "WebPage", name: p.title, description: p.description, url: abs(p.path), inLanguage: "pl-PL" },
    ...(p.crumbs?.length
      ? [{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["/", "Strona główna"], ...p.crumbs].map(([u, n], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: abs(u) })) }]
      : []),
    ...(p.jsonld || []),
  ];
  return `<!doctype html><html lang="pl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)}</title>
<meta name="description" content="${esc(p.description)}">
<meta name="robots" content="${index ? "index, follow" : "noindex, nofollow"}">
<link rel="canonical" href="${abs(p.path)}">
<meta property="og:type" content="website"><meta property="og:locale" content="${site.locale}">
<meta property="og:title" content="${esc(p.title)}"><meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${abs(p.path)}"><meta property="og:image" content="${img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#25352B">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/styles.css">
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`).join("\n")}
</head><body${site.env !== "production" ? ' class="is-staging"' : ""}>`;
}

export function header(current) {
  const tel = adam.phone ? adam.phone.replace(/\s/g, "") : "";
  const wide = NAV.map(([u, n, sub]) =>
    sub
      ? `<li class="has-sub"><a href="${u}"${current === u ? ' aria-current="page"' : ""}>${n}<i aria-hidden="true"></i></a><ul class="sub">${sub.map(([su, sn]) => `<li><a href="${su}">${sn}</a></li>`).join("")}</ul></li>`
      : `<li><a href="${u}"${current === u ? ' aria-current="page"' : ""}>${n}</a></li>`).join("");
  const links = flat.map(([u, n]) => `<li><a href="${u}">${n}</a></li>`).join("");
  return `<a class="skip" href="#tresc">Przejdź do treści</a>
<header class="navw"><div class="nav"><a class="logo" href="/"><span class="logo-t">Adam Dąbrówka<small>refinansowanie kredytu · Trójmiasto</small></span></a>
<nav aria-label="Główna"><ul class="menu-wide">${wide}</ul></nav>
<div class="nav-r">${tel ? `<a class="tel" href="tel:${tel}" data-ev="phone_click">${esc(adam.phone)}</a>` : ""}<a class="btn sm nav-cta" href="/#kontakt" data-open="goal" data-ev="consultation_cta_click">Bezpłatna konsultacja</a></div>
<button class="burger" type="button" aria-expanded="false" aria-controls="mnav"><span>Menu</span><i aria-hidden="true"><b></b><b></b><b></b></i></button></div>
<div class="mnav" id="mnav" hidden><div class="mnav-in"><ul class="mnav-l">${NAV.map(([u, n]) => `<li><a href="${u}">${n}<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></li>`).join("")}</ul>
<div class="mnav-c"><a href="/kalkulator-nadplat-kredytu-hipotecznego/"><span class="mi"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 13h.01M12 13h.01M15 13h.01M9 17h.01M12 17h.01M15 17h.01"/></svg></span>Kalkulator nadpłat<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
<a href="/kalkulator-refinansowania-kredytu/"><span class="mi"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 13h.01M12 13h.01M15 13h.01M9 17h.01M12 17h.01M15 17h.01"/></svg></span>Kalkulator refinansowania<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div>
<a class="btn gold mnav-b" href="/#kontakt" data-open="goal" data-ev="consultation_cta_click"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 8 8 5 8-5"/></svg>Formularz kontaktowy</a>
${tel ? `<a class="btn ghost mnav-b" href="tel:${tel}" data-ev="phone_click"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>Konsultacja telefoniczna</a>` : ""}</div></div></header>
<main id="tresc">`;
}

export function crumbs(list) {
  const items = [["/", "Strona główna"], ...list];
  return `<nav class="crumbs" aria-label="Okruszki"><ol>${items
    .map(([u, n], i) => (i === items.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${u}">${esc(n)}</a></li>`))
    .join("")}</ol></nav>`;
}

const TOPICS = ["Refinansowanie kredytu hipotecznego", "Chcę omówić swoją sytuację"];

/** Formularz kontaktowy. topic — temat zaznaczony domyślnie; heading/lead — teksty strony. */
/** propertySlug — formularz ze strony oferty: zgłoszenie trafia do CRM z tematem „Pytanie o ofertę” i slugiem oferty. */
export function contact({ topic = TOPICS[0], heading = "Porozmawiajmy o Twoich planach.", lead, source, button = "Umów bezpłatną konsultację", propertySlug }) {
  return `<section class="end end-cta" id="kontakt"><div class="end-t"><p class="lbl lbl-light">kontakt</p>
<h2>${heading}</h2><p>${lead || "Wybierz cel rozmowy i zostaw kontakt — oddzwonię i ustalimy, jaki powinien być następny krok. Konsultacja jest bezpłatna."}</p>
${adam.phone ? `<p class="end-phone"><a href="tel:${adam.phone.replace(/\s/g, "")}" data-ev="phone_click">${esc(adam.phone)}</a></p>` : ""}
${adam.email ? `<p><a href="mailto:${esc(adam.email)}">${esc(adam.email)}</a></p>` : ""}</div>
<div class="end-a"><a class="btn gold" href="#kontakt" data-open="goal" data-source="${esc(source || "")}" data-ev="consultation_cta_click">${button}</a><p class="small">Formularz zajmuje około minuty. Nie podajemy numerów dokumentów ani loginów do bankowości.</p></div></section>`;
}

export function faq(items, title = "Najczęściej zadawane pytania") {
  return `<section class="faq" id="faq"><div><p class="eyebrow">najczęstsze pytania</p><h2>${title}</h2><p class="faq-p">Nie znalazłeś odpowiedzi? Napisz jedno zdanie o swojej sytuacji. Odpowiem konkretnie, bez wciągania Cię w proces sprzedażowy.</p><a class="btn ghost" href="#kontakt">Umów bezpłatną konsultację</a></div><div>${items
    .map(([q, a], i) => `<details${i === 0 ? " open" : ""}><summary>${q}</summary><p>${a}</p></details>`)
    .join("")}</div></section>`;
}

/**
 * Ścieżka procesu: kroki + przerywana linia SVG rysowana wraz z przewijaniem (static/assets/app.js → initJourneys).
 * steps: [{ title, text, note? }]. Każda strona podaje własne teksty.
 */
export function journey({ id, label, title, lead, steps }) {
  return `<section class="journey" id="${id}" data-journey><p class="lbl">${label}</p><h2>${title}</h2>${lead ? `<p class="lead j-lead">${lead}</p>` : ""}
<div class="j-wrap"><svg class="j-svg" aria-hidden="true" focusable="false"><defs><mask id="${id}-mask" maskUnits="userSpaceOnUse"><path class="j-mask" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/></mask></defs>
<path class="j-base" fill="none"/><path class="j-line" fill="none" mask="url(#${id}-mask)"/></svg>
<ol class="j-steps">${steps.map((st, i) => `<li class="j-step"><span class="j-dot" aria-hidden="true"></span><span class="j-n">${String(i + 1).padStart(2, "0")}</span><h3>${st.title}</h3><p>${st.text}</p>${st.note ? `<p class="j-note">${st.note}</p>` : ""}</li>`).join("")}</ol></div></section>`;
}

export function footer() {
  const tel = adam.phone ? adam.phone.replace(/\s/g, "") : "";
  return `</main><footer class="foot"><div class="foot-in"><div class="foot-cta"><p>Porozmawiajmy o Twoich możliwościach — zdalnie, bezpłatnie i bez zobowiązań.</p><a class="btn" href="/#kontakt" data-open="goal" data-ev="consultation_cta_click">Bezpłatna konsultacja</a></div>
<div class="foot-g"><div><a class="logo" href="/"><span class="logo-t">Adam Dąbrówka</span></a><p>Refinansowanie kredytu hipotecznego w Trójmieście i online. Sprawdzam, czy zmiana warunków ma sens — i prowadzę przez cały proces.</p>${adam.company ? `<p>${esc(adam.company)}</p>` : ""}</div>
<div><p class="lbl lbl-light">oferta</p><a href="/oferta/refinansowanie-kredytu-hipotecznego/">Refinansowanie kredytu</a><a href="/oferta/#renegocjacja">Renegocjacja warunków</a><p class="lbl lbl-light sp">narzędzia i wiedza</p><a href="/kalkulatory/">Kalkulatory</a><a href="/poradnik/">Poradnik</a></div>
<div><p class="lbl lbl-light">kalkulatory</p><a href="/kalkulator-refinansowania-kredytu/">Refinansowanie</a><a href="/kalkulator-nadplat-kredytu-hipotecznego/">Nadpłata</a><a href="/kalkulator-raty-kredytu-hipotecznego/">Rata kredytu</a><a href="/kalkulator-zdolnosci-kredytowej/">Zdolność kredytowa</a></div>
<div><p class="lbl lbl-light">kontakt</p><p class="strong">Adam Dąbrówka</p>${tel ? `<a href="tel:${tel}" data-ev="phone_click">${esc(adam.phone)}</a>` : ""}${adam.email ? `<a href="mailto:${esc(adam.email)}">${esc(adam.email)}</a>` : ""}<a href="/bezplatna-konsultacja/">Bezpłatna konsultacja</a><a href="/#kontakt">Formularz kontaktowy</a>${adam.instagram ? `<a href="${adam.instagram}" target="_blank" rel="noopener">Instagram</a>` : ""}${adam.maps ? `<a href="${adam.maps}" target="_blank" rel="noopener">Biuro w Google Maps</a>` : ""}<p>${esc(adam.area)}</p></div></div>
<div class="foot-b"><p>Wszystkie prawa zastrzeżone. © 2026 Adam Dąbrówka. Adam Dąbrówka nie jest doradcą kredytowym; decyzję kredytową podejmuje bank.</p><p><a href="/polityka-prywatnosci/">Polityka prywatności</a><a href="/rodo/">RODO</a><a href="/o-mnie/">O mnie</a></p></div></div></footer>
<dialog class="goal" id="goal" aria-labelledby="goal-t" data-endpoint="${crm.intakeKey ? `${crm.url}/api/intake/${crm.intakeKey}` : ""}"><div data-goal-body></div></dialog>
<script type="module" src="/assets/app.js"></script></body></html>`;
}

/** Pierwszy blok strony (nagłówek strony / hero) dostaje klasę «fold»: razem z hederem mieści się dokładnie w oknie. */
const fold = (body) =>
  body.replace(/<(section|header) class="(hero|split|intro)([" ])/, (_m, tag, cls, tail) => `<${tag} class="${cls} fold${tail}`);
export const page = (p, body) => head(p) + header(p.nav) + fold(body) + footer();
