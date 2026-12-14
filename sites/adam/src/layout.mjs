// Wspólne elementy: <head>, nawigacja, stopka, okruszki, formularz, FAQ.
import { tracking, site, crm, adam } from "./config.mjs";
import { catalogOn } from "./catalog.mjs";

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const abs = (path) => site.url + (path.length > 1 ? path.replace(/\/$/, "") : path);

// Menu: pozycje z listą rozwijaną (desktop: najechanie/fokus; mobile: płaska lista).
const NAV = [
  ["/oferta/", "Oferta", [["/oferta/refinansowanie-kredytu-hipotecznego/", "Refinansowanie kredytu hipotecznego"], ["/oferta/zakup-mieszkania/", "Zakup mieszkania"]]],
  ["/kalkulatory/", "Kalkulatory", [["/kalkulator-refinansowania-kredytu/", "Refinansowanie"], ["/kalkulator-nadplat-kredytu-hipotecznego/", "Nadpłata"], ["/kalkulator-raty-kredytu-hipotecznego/", "Rata kredytu"], ["/kalkulator-zdolnosci-kredytowej/", "Zdolność kredytowa"]]],
  ...(catalogOn ? [["/nieruchomosci/", "Nieruchomości"]] : []),
  ["/poradnik/", "Poradnik"],
  ["/o-mnie/", "O mnie"],
];
const flat = NAV.flatMap(([u, n, sub]) => (sub ? [[u, n], ...sub] : [[u, n]]));

/** Analityka: Google Analytics 4 (Consent Mode v2 — domyślnie odmowa), Google Ads, Meta Pixel. Aktywne tylko na produkcji i po podaniu ID. */
function analytics() {
  const on = site.env === "production";
  const t = tracking;
  const cfg = JSON.stringify({ ga: on ? t.ga : "", ads: on ? t.gadsId : "", label: t.gadsLabel, pixel: on ? t.metaPixel : "" });
  return `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.__cfg=${cfg.replace(/</g, "\\u003c")};
gtag("consent","default",{ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied",analytics_storage:"denied",wait_for_update:500});
window.owoTrack=function(e,d){d=d||{};try{window.dataLayer.push(Object.assign({event:e},d));var c=window.__cfg;
if(c.ga||c.ads){gtag("event",e,d);if(e==="lead_form_submit"){gtag("event","generate_lead",d);if(c.ads&&c.label)gtag("event","conversion",{send_to:c.ads+"/"+c.label})}}
if(window.fbq&&e==="lead_form_submit")window.fbq("track","Lead")}catch(x){}};
(function(){var c=window.__cfg,id=c.ga||c.ads;if(!id)return;var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id="+id;document.head.appendChild(s);gtag("js",new Date());if(c.ga)gtag("config",c.ga);if(c.ads)gtag("config",c.ads)})();</script>`;
}

export function head(p) {
  const index = site.env === "production" && !p.noindex;
  const img = abs(p.ogImage || "/img/og.jpg");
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
<meta property="og:url" content="${abs(p.path)}"><meta property="og:image" content="${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:site_name" content="Adam Dąbrówka">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#25352B">
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon-48.png" type="image/png" sizes="48x48"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
${tracking.gsc ? `<meta name="google-site-verification" content="${esc(tracking.gsc)}">` : ""}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@800&family=Figtree:wght@400;500;600;700&family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700&display=swap" rel="stylesheet">
<script>document.documentElement.classList.add("js")</script>
<link rel="stylesheet" href="/assets/styles.css">
${analytics()}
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
<header class="navw"><div class="nav"><a class="logo" href="/"><img class="logo-i" src="/logo-hat.svg" width="40" height="40" alt=""><span class="logo-t">Agent<span>w Kapeluszu</span></span></a>
<nav aria-label="Główna"><ul class="menu-wide">${wide}</ul></nav>
<div class="nav-r">${tel ? `<a class="tel" href="tel:${tel}" data-ev="phone_click">${esc(adam.phone)}</a>` : ""}<a class="btn sm nav-cta" href="/#kontakt" data-open="goal" data-ev="consultation_cta_click">Bezpłatna konsultacja</a></div>
<button class="burger" type="button" aria-expanded="false" aria-controls="mnav"><span>Menu</span><i aria-hidden="true"><b></b><b></b><b></b></i></button></div>
<div class="mnav" id="mnav" hidden><div class="mnav-in"><ul class="mnav-l">${NAV.map(([u, n]) => `<li><a href="${u}">${n}<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></li>`).join("")}</ul>
<div class="mnav-c"><a href="/kalkulator-nadplat-kredytu-hipotecznego/"><span class="mi"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 13h.01M12 13h.01M15 13h.01M9 17h.01M12 17h.01M15 17h.01"/></svg></span>Kalkulator nadpłat<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
<a href="/kalkulator-refinansowania-kredytu/"><span class="mi"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 13h.01M12 13h.01M15 13h.01M9 17h.01M12 17h.01M15 17h.01"/></svg></span>Kalkulator refinansowania<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div>
<a class="btn gold mnav-b" href="/#kontakt" data-open="goal" data-ev="consultation_cta_click"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 8 8 5 8-5"/></svg>Formularz kontaktowy</a>
${tel ? `<a class="btn ghost mnav-b" href="tel:${tel}" data-ev="phone_click"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>Konsultacja telefoniczna</a>` : ""}
<div class="mnav-s" aria-label="Profile Adama">${[
  [adam.instagram, "Instagram", '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6"/>'],
  [adam.otodom, "Otodom", '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><circle cx="12" cy="14.5" r="2.2"/>'],
  [adam.maps, "Google Maps", '<path d="M12 21s-7-6.2-7-11.2a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.6"/>'],
].filter(([u]) => u).map(([u, n, d]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${n}" title="${n}"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg></a>`).join("")}</div></div></div></header>
<main id="tresc">`;
}

/** Pionowe wideo z Adamem: cichy autoodtwarzacz w widoku + przycisk dźwięku (static/assets/app.js → initVideos). */
export const videoCard = (name, label) => `<div class="vid" data-vid="${name}"><video src="/video/${name}.mp4" poster="/video/${name}.webp" width="540" height="960" muted loop playsinline preload="metadata" aria-label="${label}"></video><button class="vid-snd" type="button" aria-pressed="false"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="on" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.500 8.500 0 0 1 0 12"/><path class="off" d="m17 9 5 6M22 9l-5 6"/></svg><span>Włącz dźwięk</span></button></div>`;

export function crumbs(list) {
  const items = [["/", "Strona główna"], ...list];
  return `<nav class="crumbs" aria-label="Okruszki"><ol>${items
    .map(([u, n], i) => (i === items.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${u}">${esc(n)}</a></li>`))
    .join("")}</ol></nav>`;
}

const arrow = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
export const quickForm = (id, src = "", withGoal = false, prop = "") => `<form class="lp-q" data-quick data-src="${src}"${prop ? ` data-prop="${esc(prop)}"` : ""} novalidate><input type="text" name="website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">${withGoal ? `<label class="lp-q-g"><span>Cel rozmowy</span><select name="topic"><option>Refinansowanie kredytu hipotecznego</option><option>Zakup mieszkania</option><option>Chcę omówić swoją sytuację</option></select></label>` : ""}<div class="lp-q-r"><label><span>Imię</span><input type="text" name="name" autocomplete="given-name" placeholder="Twoje imię"></label><label><span>Telefon</span><input type="tel" name="phone" inputmode="tel" autocomplete="tel" placeholder="np. 500 600 700" required></label></div>
<label class="lp-q-c"><input type="checkbox" name="consent" required><span>Zgadzam się na kontakt telefoniczny w sprawie mojego zapytania. <a href="/polityka-prywatnosci/">Polityka prywatności</a></span></label><p class="lp-q-e" role="alert"></p><button class="btn gold" type="submit">Oddzwoń do mnie${arrow}</button></form>`;

const TOPICS = ["Refinansowanie kredytu hipotecznego", "Chcę omówić swoją sytuację"];

/** Formularz kontaktowy. topic — temat zaznaczony domyślnie; heading/lead — teksty strony. */
/** propertySlug — formularz ze strony oferty: zgłoszenie trafia do CRM z tematem „Pytanie o ofertę” i slugiem oferty. */
export function contact({ topic = TOPICS[0], heading = "Porozmawiajmy o Twoich planach.", lead, source, button = "Umów bezpłatną konsultację", propertySlug }) {
  return `<section class="end end-cta" id="kontakt"><div class="end-t"><p class="lbl lbl-light">kontakt</p>
<h2>${heading}</h2>
${adam.phone ? `<p class="end-phone"><a href="tel:${adam.phone.replace(/\s/g, "")}" data-ev="phone_click">${esc(adam.phone)}</a></p>` : ""}
${adam.email ? `<p><a href="mailto:${esc(adam.email)}">${esc(adam.email)}</a></p>` : ""}</div>
<div class="end-a lp-card lp-card-d"><h3 class="end-fh">Zostaw numer — oddzwonię</h3>${quickForm("contact", "kontakt", !propertySlug, propertySlug || "")}<a class="btn ghost end-more" href="#kontakt" data-open="goal" data-source="${esc(source || "")}" data-ev="consultation_cta_click">${button}</a></div></section>`;
}

const plain = (h) => String(h).replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const faqLd = (items) => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(([q, a]) => ({ "@type": "Question", name: plain(q), acceptedAnswer: { "@type": "Answer", text: plain(a) } })) }).replace(/</g, "\\u003c")}</script>`;

export function faq(items, title = "Najczęściej zadawane pytania") {
  return `<section class="faq" id="faq"><div><p class="eyebrow">najczęstsze pytania</p><h2>${title}</h2><p class="faq-p">Nie znalazłeś odpowiedzi? Napisz jedno zdanie o swojej sytuacji. Odpowiem konkretnie, bez wciągania Cię w proces sprzedażowy.</p><a class="btn ghost" href="#kontakt">Umów bezpłatną konsultację</a></div><div>${items
    .map(([q, a], i) => `<details${i === 0 ? " open" : ""}><summary>${q}</summary><p>${a}</p></details>`)
    .join("")}</div>${faqLd(items)}</section>`;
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

export function footer(bare = false) {
  const tel = adam.phone ? adam.phone.replace(/\s/g, "") : "";
  const full = `<footer class="foot"><div class="foot-in"><div class="foot-g"><div><a class="logo" href="/"><img class="logo-i" src="/logo-hat-light.svg" width="40" height="40" alt=""><span class="logo-t">Agent<span>w Kapeluszu</span></span></a><p>Refinansowanie kredytu hipotecznego w Trójmieście i online. Sprawdzam, czy zmiana warunków ma sens — i prowadzę przez cały proces.</p>${adam.company ? `<p>${esc(adam.company)}</p>` : ""}</div>
<div><p class="lbl lbl-light">oferta</p><a href="/oferta/refinansowanie-kredytu-hipotecznego/">Refinansowanie kredytu</a><a href="/oferta/zakup-mieszkania/">Zakup mieszkania</a><p class="lbl lbl-light sp">w Trójmieście</p><a href="/refinansowanie-kredytu-hipotecznego-gdansk/">Refinansowanie w Gdańsku</a><a href="/refinansowanie-kredytu-hipotecznego-gdynia/">Refinansowanie w Gdyni</a><a href="/refinansowanie-kredytu-hipotecznego-sopot/">Refinansowanie w Sopocie</a><p class="lbl lbl-light sp">narzędzia i wiedza</p><a href="/kalkulatory/">Kalkulatory</a><a href="/poradnik/">Poradnik</a></div>
<div><p class="lbl lbl-light">kalkulatory</p><a href="/kalkulator-refinansowania-kredytu/">Refinansowanie</a><a href="/kalkulator-nadplat-kredytu-hipotecznego/">Nadpłata</a><a href="/kalkulator-raty-kredytu-hipotecznego/">Rata kredytu</a><a href="/kalkulator-zdolnosci-kredytowej/">Zdolność kredytowa</a></div>
<div><p class="lbl lbl-light">kontakt</p><p class="strong">${esc(adam.company || "Adam Dąbrówka")}</p>${tel ? `<a href="tel:${tel}" data-ev="phone_click">${esc(adam.phone)}</a>` : ""}${adam.email ? `<a href="mailto:${esc(adam.email)}">${esc(adam.email)}</a>` : ""}<a href="/bezplatna-konsultacja/">Bezpłatna konsultacja</a><a href="/#kontakt">Formularz kontaktowy</a>${adam.instagram ? `<a href="${adam.instagram}" target="_blank" rel="noopener">Instagram</a>` : ""}${adam.maps ? `<a href="${adam.maps}" target="_blank" rel="noopener">Biuro w Google Maps</a>` : ""}<p>${adam.address ? esc(adam.address) + "<br>" : ""}${adam.nip ? "NIP " + esc(adam.nip) : ""}</p><p>${esc(adam.area)}</p></div></div>
<div class="foot-b"><p>Wszystkie prawa zastrzeżone. © 2026 Adam Dąbrówka. Adam Dąbrówka nie jest doradcą kredytowym; decyzję kredytową podejmuje bank.</p><p><a href="/polityka-prywatnosci/">Polityka prywatności</a><a href="/rodo/">RODO</a><a href="#cookies" data-ck-open hidden>Cookies</a><a href="/o-mnie/">O mnie</a></p></div></div></footer>`;
  const slim = `<footer class="lp-foot"><p>© 2026 Adam Dąbrówka · ${esc(adam.area)}</p><p>Adam Dąbrówka nie jest doradcą kredytowym; decyzję kredytową podejmuje bank.</p><p><a href="/polityka-prywatnosci/">Polityka prywatności</a> · <a href="/rodo/">RODO</a><a href="#cookies" data-ck-open hidden> · Cookies</a></p></footer>`;
  return `</main>${bare ? slim : full}
${site.env === "production" ? `<div class="ck" id="ck" role="dialog" aria-label="Pliki cookies" hidden><p>Strona korzysta z plików cookies i podobnych technologii. Statystyki i pomiar reklam (Google Analytics, Google Ads, Meta) włączamy wyłącznie za Twoją zgodą — jest dobrowolna i możesz ją wycofać w każdej chwili. <a href="/polityka-prywatnosci/#cookies">Polityka prywatności</a></p><div><button type="button" class="btn sm" data-ck="yes">Akceptuję</button><button type="button" class="btn ghost sm" data-ck="no">Tylko niezbędne</button></div></div>` : ""}
<div class="cb" id="cb" role="dialog" aria-labelledby="cb-t" hidden data-endpoint="${crm.intakeKey ? `${crm.url}/api/intake/${crm.intakeKey}` : ""}"><button type="button" class="cb-x" aria-label="Zamknij" data-cb-close>×</button><div data-cb-body><p class="cb-k">Oddzwonię jak najszybciej</p><h3 id="cb-t">Zostaw numer — zadzwonię i sprawdzimy Twoją sytuację.</h3><p class="cb-s">Bezpłatnie i bez zobowiązań. Oddzwonię tak szybko, jak to możliwe.</p>
<form novalidate><input type="text" name="website" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true"><label class="cb-f"><span>Numer telefonu</span><input type="tel" name="phone" inputmode="tel" autocomplete="tel" placeholder="np. 500 600 700" required></label>
<label class="cb-c"><input type="checkbox" name="consent" required><span>Zgadzam się na kontakt telefoniczny w sprawie mojego zapytania. <a href="/polityka-prywatnosci/">Polityka prywatności</a></span></label><p class="cb-e" role="alert"></p><button type="submit" class="btn gold">Oddzwoń do mnie</button></form></div></div>
<dialog class="goal" id="goal" aria-labelledby="goal-t" data-endpoint="${crm.intakeKey ? `${crm.url}/api/intake/${crm.intakeKey}` : ""}"><div data-goal-body></div></dialog>
<script type="module" src="/assets/app.js"></script></body></html>`;
}

/** Pierwszy blok strony (nagłówek strony / hero) dostaje klasę «fold»: razem z hederem mieści się dokładnie w oknie. */
const fold = (body) =>
  body.replace(/<(section|header) class="(hero|split|intro)([" ])/, (_m, tag, cls, tail) => `<${tag} class="${cls} fold${tail}`);
/** Strona reklamowa (p.bare): uproszczony nagłówek bez menu, żeby nic nie odciągało od formularza. */
function lpHeader() {
  const tel = adam.phone ? adam.phone.replace(/\s/g, "") : "";
  return `<header class="navw lp-nav"><div class="nav"><a class="logo" href="/"><img class="logo-i" src="/logo-hat.svg" width="40" height="40" alt=""><span class="logo-t">Agent<span>w Kapeluszu</span></span></a><div class="nav-r lp-r">${tel ? `<a class="tel" href="tel:${tel}" data-ev="phone_click">${esc(adam.phone)}</a>` : ""}<a class="btn sm" href="#kontakt" data-open="goal" data-ev="consultation_cta_click">Bezpłatna konsultacja</a></div></div></header>
<main id="tresc">`;
}
export const page = (p, body) => (p.bare ? head(p) + lpHeader() + body + footer(true) : head(p) + header(p.nav) + fold(body) + footer());
