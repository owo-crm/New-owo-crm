// Treść i kompozycja stron. Każda strona: { path, title, description, nav, crumbs, noindex, html }.
import { site, adam, reviews } from "./config.mjs";
import { esc, page, crumbs, contact, faq, quickForm, videoCard } from "./layout.mjs";
import { annuity } from "./calc.mjs";
import { articles } from "./articles.mjs";
import { activeOffers, catalogOn } from "./catalog.mjs";

const shownReviews = reviews.filter((r) => r.consent);

const pln = (n) => new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 0 }).format(n) + " zł";
const img = (src, alt, cls = "", lazy = true) =>
  `<img class="${cls}" src="/img/${src}.webp" alt="${esc(alt)}"${lazy ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"'}>`;
const intro = (lbl, h1, lead) => `<header class="intro"><p class="lbl">${lbl}</p><h1>${h1}</h1><p class="lead">${lead}</p></header>`;
const related = (links) =>
  `<section class="related"><p class="lbl">zobacz też</p><ul>${links.map(([u, t, d]) => `<li><a href="${u}"><strong>${t}</strong><span>${d}</span></a></li>`).join("")}</ul></section>`;

// ───────────────────────── Strona główna — landing: refinansowanie kredytu ─────────────────────────
// Przykład w kafelku hero liczony przy budowaniu tym samym wzorem co kalkulator (raty równe, stałe oprocentowanie).
const ex = { balance: 400000, years: 25, from: 8, to: 6.5 };
const exFrom = annuity(ex.balance, ex.from, ex.years * 12);
const exTo = annuity(ex.balance, ex.to, ex.years * 12);
const ico = (d) => `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONS = {
  clock: ico('<path d="M4 12a8 8 0 1 0 2.3-5.6"/><circle cx="12" cy="12" r="5" fill="currentColor" fill-opacity=".2" stroke="none"/><path d="M12 8v4.2l3 1.8"/><path d="M3 4.5v3.8h3.8"/>'),
  coins: ico('<ellipse cx="9.5" cy="16.5" rx="6.5" ry="2.6" fill="currentColor" fill-opacity=".2" stroke="none"/><path d="M3 16.5v-3.2c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6v3.2"/><ellipse cx="14.5" cy="9" rx="6.5" ry="2.6"/><path d="M8 9v4.3M21 9v4.3c0 1.4-2.9 2.6-6.5 2.6"/>'),
  trend: ico('<path d="M3.5 20.5V15M9 20.5V11M14.5 20.5v-6" /><path d="M3 9.5c3.5 0 4.5-3.8 8-3.8 2.6 0 3.2 2.2 5.5 2.2 1.7 0 2.7-1.1 4-3" /><path d="M17.5 4.6h3.6v3.6"/><rect x="17" y="12" width="4" height="8.5" rx="1" fill="currentColor" fill-opacity=".2" stroke="none"/>'),
  shield: ico('<path d="M12 2.8 4.6 5.6v6c0 4.6 3.2 7.8 7.4 9.2 4.2-1.4 7.4-4.6 7.4-9.2v-6z"/><path d="M12 2.8v18.4c-4.2-1.4-7.4-4.6-7.4-9.2v-6z" fill="currentColor" fill-opacity=".2" stroke="none"/><path d="M9 11.6l2.2 2.2 4-4.2"/>'),
  calc: ico('<rect x="4.5" y="3" width="15" height="18" rx="3.5"/><rect x="7.5" y="6" width="9" height="4" rx="1.2" fill="currentColor" fill-opacity=".2" stroke="none"/><circle cx="8.6" cy="14" r=".6"/><circle cx="12" cy="14" r=".6"/><circle cx="15.4" cy="14" r=".6"/><circle cx="8.6" cy="17.4" r=".6"/><circle cx="12" cy="17.4" r=".6"/><path d="M14.6 17.4h1.6"/>'),
  home: ico('<path d="M3 11.2 12 3.5l9 7.7"/><path d="M5.5 9.6V20.5h13V9.6" /><path d="M10 20.5v-5a2 2 0 0 1 4 0v5" fill="currentColor" fill-opacity=".2" stroke="none"/><path d="M10 20.5v-5a2 2 0 0 1 4 0v5"/>'),
  phone: ico('<path d="M6.2 3.5h3l1.6 4-2 1.4a10 10 0 0 0 4.3 4.3l1.4-2 4 1.6v3a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.2 5.7 2 2 0 0 1 6.2 3.5z" fill="currentColor" fill-opacity=".2" stroke="none"/><path d="M6.2 3.5h3l1.6 4-2 1.4a10 10 0 0 0 4.3 4.3l1.4-2 4 1.6v3a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.2 5.7 2 2 0 0 1 6.2 3.5z"/><path d="M15 4.2a5 5 0 0 1 4.8 4.8M15 7.6a1.8 1.8 0 0 1 1.4 1.4"/>'),
  doc: ico('<path d="M6.5 3h7.2l4.8 4.8V20a1 1 0 0 1-1 1H6.5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M13.7 3v4.8h4.8" fill="currentColor" fill-opacity=".2" stroke="none"/><path d="M8.5 12.5h7M8.5 16h4.4"/>'),
};
const faqItems = [
  ["Czy refinansowanie zawsze się opłaca?", "Nie. Wszystko zależy od różnicy w oprocentowaniu, pozostałego kapitału i okresu oraz indywidualnej oceny banku. Bywa, że zmiana nie ma sensu — i to też warto wiedzieć."],
  ["Ile to kosztuje?", "Moja pomoc w kontakcie i organizacji procesu refinansowania jest bezpłatna. W niektórych przypadkach potrzebna jest osobna wycena nieruchomości — jej orientacyjny koszt to około 800 zł. Opłatę klient przekazuje bezpośrednio osobie wykonującej wycenę, nie mnie. Dokładny koszt i konieczność wyceny są potwierdzane indywidualnie."],
  ["Czy muszę zmieniać bank?", "Niekoniecznie. Czasem wystarczy nadpłata albo pozostanie przy obecnym kredycie. Porównamy możliwe drogi."],
  ["Kto podejmuje decyzję?", "Decyzję kredytową podejmuje bank. Ja przygotowuję porównanie i prowadzę Cię przez proces, Ty decydujesz, czy z niego skorzystać."],
  ["Jakie dane muszę podać w formularzu?", "W krótkim formularzu tylko imię i telefon (e-mail opcjonalnie). W formularzu wielokrokowym możesz dodatkowo podać orientacyjne dane kredytu — kwotę, ratę, oprocentowanie — żebym przygotował się do rozmowy. Nigdy nie prosimy o numery dokumentów ani loginy do bankowości."],
];
const guides = articles.slice(0, 3).map((x) => [`/poradnik/${x.slug}/`, x.title, x.lead]);
const proc = [
  ["Zgłoszenie", "Zostawiasz imię i telefon. Nie potrzebuję dokumentów ani danych o kredycie."],
  ["Analiza", "Rozmawiamy o Twoim kredycie: ile zostało do spłaty, jakie masz oprocentowanie i co chcesz osiągnąć."],
  ["Porównanie", "Zestawiam obecne warunki z tym, co dziś oferują banki, i liczę, czy zmiana ma sens."],
  ["Proces bankowy", "Jeśli się zdecydujesz, wyjaśniam kolejne kroki i pilnuję terminów."],
  ["Decyzja", "Ty wybierasz, czy iść dalej. Ostateczną decyzję kredytową zawsze podejmuje bank."],
];
const calcCards = [
  ["/kalkulator-refinansowania-kredytu/", "Refinansowanie", "Jak zmieniłaby się rata przy niższym oprocentowaniu.", ICONS.trend],
  ["/kalkulator-raty-kredytu-hipotecznego/", "Rata kredytu", "Raty równe i malejące, suma odsetek, harmonogram roczny.", ICONS.calc],
  ["/kalkulator-zdolnosci-kredytowej/", "Zdolność kredytowa", "Orientacyjny zakres kwoty kredytu przy Twoich dochodach.", ICONS.coins],
];
const arrow = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const calIco = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>';
const sec = (label, title, right = "") => `<div class="sh"><div><p class="eyebrow">${label}</p><h2>${title}</h2></div>${right}</div>`;
const homeOffers = () => `<section class="blk" id="oferty">${sec("aktualne oferty", "Aktualne nieruchomości w ofercie", `<a class="btn ghost" href="/nieruchomosci/">${arrow}Wszystkie oferty</a>`)}<div class="ofl">${activeOffers.slice(0, 3).map(offerCard).join("")}</div></section>`;
const home = {
  path: "/",
  title: "Adam Dąbrówka — refinansowanie kredytu i zakup mieszkania w Trójmieście",
  description:
    "Masz kredyt hipoteczny w Trójmieście? Sprawdź z Adamem, czy jego warunki można poprawić. Bezpłatna rozmowa, kalkulatory raty i refinansowania.",
  nav: "/",
  ogImage: "/img/og.jpg",
  jsonld: [{
    "@context": "https://schema.org", "@type": "ProfessionalService", name: "Adam Dąbrówka — refinansowanie kredytu hipotecznego i zakup mieszkania",
    url: site.url + "/", image: site.url + "/img/og.jpg", telephone: adam.phone || undefined, email: adam.email || undefined,
    areaServed: ["Gdańsk", "Gdynia", "Sopot", "Trójmiasto"].map((n) => ({ "@type": "City", name: n })),
    sameAs: [adam.instagram, adam.otodom, adam.maps].filter(Boolean),
    founder: { "@type": "Person", name: "Adam Dąbrówka" },
  }],
  html: () => `
<section class="hero2"><div class="hero2-t"><p class="badge"><i></i>agent nieruchomości · Trójmiasto</p>
<h1>Płacisz za kredyt hipoteczny? Sprawdźmy, czy możesz płacić <u>mniej</u>.</h1>
<p class="lead">Zanim podpiszesz cokolwiek nowego, sprawdzę Twoją sytuację i porównam warunki. Powiem wprost, czy zmiana ma sens — bez zobowiązań i bez ukrytych kosztów.</p>
<div class="cta"><a class="btn gold" href="#kontakt" data-open="goal" data-ev="consultation_cta_click">${calIco}Bezpłatna konsultacja</a><a class="btn ghost" href="/kalkulator-refinansowania-kredytu/">Policz, ile możesz zyskać</a></div>
<div class="facts3"><div><small>Pomoc</small><b>0 zł</b><span>darmowa rozmowa</span></div><div><small>Doświadczenie</small><b>5 lat</b><span>w branży</span></div><div><small>Obszar</small><b>Trójmiasto</b><span>i okolice</span></div></div></div>
<div class="hero2-f">${videoCard("hero", "Adam Dąbrówka: czy wiesz, że możesz płacić mniej za kredyt hipoteczny")}
<aside class="ex" aria-label="Przykład obliczenia"><p class="ex-l">Przykład orientacyjny</p><p class="ex-t">${pln(ex.balance)} · ${ex.years} lat</p>
<p class="ex-r"><s>${pln(exFrom)}</s> <b>${pln(exTo)}</b><span>rata miesięcznie</span></p>
<p class="ex-d">oprocentowanie ${String(ex.from).replace(".", ",")}% → ${String(ex.to).replace(".", ",")}%: <strong>różnica ok. ${pln(exFrom - exTo)} / mies.</strong></p></aside></div></section>

<section id="oferta" class="blk">${sec("w czym mogę Ci pomóc", "Płacisz za kredyt <br>albo szukasz mieszkania?", `<a class="btn ghost" href="/oferta/">${arrow}Poznaj pełną ofertę</a>`)}
<div class="svc2">
<article class="sc c1"><div class="sc-h"><div><b>01</b><small>Masz kredyt hipoteczny</small></div>${ICONS.home}</div><h3>Refinansowanie kredytu hipotecznego</h3><p>Sprawdzę, czy zmiana banku rzeczywiście obniży koszt Twojego kredytu — nie tylko ratę widoczną w pierwszym miesiącu.</p><ul><li>niższa rata lub krótszy okres</li><li>pełny koszt zmiany banku</li><li>refinansowanie czy nadpłata</li></ul><a class="sc-l" href="/oferta/refinansowanie-kredytu-hipotecznego/">Sprawdź refinansowanie ${arrow}</a></article>
<article class="sc c2"><div class="sc-h"><div><b>02</b><small>Szukasz mieszkania</small></div>${ICONS.home}</div><h3>Zakup mieszkania w Trójmieście</h3><p>Pokażę Ci aktualne mieszkania z mojej oferty i przeprowadzę przez kolejne kroki zakupu: od oglądania po akt notarialny.</p><ul><li>mieszkania z aktualnej oferty</li><li>oglądanie i odpowiedzi na pytania</li><li>wsparcie do aktu notarialnego</li></ul><a class="sc-l" href="/oferta/zakup-mieszkania/">Sprawdź, jak wygląda zakup ${arrow}</a></article>
<article class="sc c3"><div class="sc-h"><div><b>03</b><small>Nie wiesz, od czego zacząć</small></div>${ICONS.doc}</div><h3>Bezpłatna rozmowa o kredycie</h3><p>Opowiesz o swoim kredycie, a ja uczciwie powiem, czy zmiana ma sens i jakie są kolejne kroki.</p><ul><li>poznam Twoją sytuację</li><li>uczciwa ocena opłacalności</li><li>jasne kolejne kroki</li></ul><a class="sc-l" href="#kontakt">Umów rozmowę ${arrow}</a></article></div></section>

<section id="proces" class="dark proc"><div class="dk-in"><div class="sh"><div><p class="eyebrow lt">proces</p><h2>Cały proces prowadzę razem z Tobą</h2></div><p class="sh-r">Nie kończę na pierwszej rozmowie. Kredyt hipoteczny bierze się raz, ale pracuje się nad nim przez lata.</p></div>
<ol class="steps5">${proc.map(([t, d], k) => `<li><span class="pill">Etap 0${k + 1}</span><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol></div></section>

<section class="blk lp-area">${sec("obszar działania", "Pomagam w całym Trójmieście i online")}<p class="sec-p">Refinansowanie kredytu hipotecznego i zakup mieszkania — Gdańsk, Gdynia, Sopot oraz okolice. Pierwszą rozmowę możemy odbyć zdalnie, więc nie musisz być na miejscu.</p><div class="g3">
<a class="cic" href="/refinansowanie-kredytu-hipotecznego-gdansk/"><h3>Refinansowanie kredytu w Gdańsku</h3><p>Wrzeszcz, Oliwa, Przymorze, Zaspa, Śródmieście i inne dzielnice.</p><i>Zobacz ${arrow}</i></a>
<a class="cic" href="/refinansowanie-kredytu-hipotecznego-gdynia/"><h3>Refinansowanie kredytu w Gdyni</h3><p>Orłowo, Redłowo, Chylonia, Mały Kack, Witomino i inne dzielnice.</p><i>Zobacz ${arrow}</i></a>
<a class="cic" href="/refinansowanie-kredytu-hipotecznego-sopot/"><h3>Refinansowanie kredytu w Sopocie</h3><p>Dolny i Górny Sopot, Kamienny Potok, Brodwino.</p><i>Zobacz ${arrow}</i></a></div></section>

<section id="o-mnie" class="blk who"><img src="/img/adam-portret.webp" alt="Adam Dąbrówka" loading="lazy" decoding="async">
<div><p class="eyebrow">kto prowadzi Twój proces</p><h2>Bank widzi wniosek. Ja patrzę na całą sytuację.</h2><p class="sub">Adam — agent nieruchomości i pomoc przy refinansowaniu w Trójmieście</p>
<p>Od pięciu lat pracuję z klientami w Trójmieście: pomagam kupić mieszkanie i osobom spłacającym kredyt hipoteczny. Analizuję Twoją sytuację, porównuję realne warianty i jasno mówię, co ma sens — również wtedy, gdy najlepszą decyzją jest jeszcze poczekać.</p>
<p class="q">„Kredyt to nie wniosek, tylko kilkanaście lat Twojego budżetu. Zanim cokolwiek podpiszesz, chcę, żebyś rozumiał, za co płacisz.”</p></div></section>

<section id="kalkulatory" class="blk">${sec("przydatne narzędzia — kalkulatory", "Zobacz, czy Twój kredyt może kosztować mniej", `<a class="btn ghost" href="/kalkulatory/">${arrow}Wszystkie kalkulatory</a>`)}
<div class="calc2">
<article class="cc"><div class="cc-t"><span class="gi">${ICONS.trend}</span><h3>Kalkulator refinansowania</h3><p>Zobacz, czy zmiana warunków naprawdę się opłaca. Porównaj ratę i całkowity koszt kredytu.</p><a class="btn gold" href="/kalkulator-refinansowania-kredytu/">Otwórz kalkulator ${arrow}</a></div>
<img class="phone-img" src="/img/phone-refi.webp" alt="Przykład: nowa rata po refinansowaniu" width="560" height="660" loading="lazy"></article>
<article class="cc"><div class="cc-t"><span class="gi">${ICONS.calc}</span><h3>Kalkulator raty kredytu</h3><p>Raty równe i malejące, suma odsetek i harmonogram roczny — wynik od razu, w Twojej przeglądarce.</p><a class="btn gold" href="/kalkulator-raty-kredytu-hipotecznego/">Otwórz kalkulator ${arrow}</a></div>
<img class="phone-img" src="/img/phone-rata.webp" alt="Przykład: rata i koszt odsetek" width="560" height="660" loading="lazy"></article></div></section>

${reviewsBlock()}

<section class="blk">${sec("trójmiasto i online", "Zacznij od rozmowy, nie od wniosku.")}<p class="sec-p">Nie musisz mieć przygotowanych dokumentów ani znać wszystkich odpowiedzi. Wybierz wygodną formę pierwszego kontaktu — a ustalimy, co warto sprawdzić w Twojej sytuacji.</p>
<div class="calc2 two">
<article class="cc dk"><div class="cc-t"><span class="pill">01</span><h3>Formularz kontaktowy</h3><p>Wybierz cel i uzupełnij kilka kroków. Dzięki temu wrócę do Ciebie przygotowany do rozmowy.</p><a class="btn gold" href="#kontakt">Wypełnij formularz ${arrow}</a></div></article>
<article class="cc"><div class="cc-t"><span class="pill">02</span><h3>Rozmowa telefoniczna</h3><p>Wybierz dogodny termin krótkiej, bezpłatnej rozmowy. Omówimy Twoją sytuację i ustalimy, od czego zacząć.</p><a class="btn gold" href="${adam.phone ? "tel:" + adam.phone.replace(/\s/g, "") : "#kontakt"}">Umów rozmowę ${arrow}</a></div></article></div></section>

<section class="blk">${sec("poradnik", "Wiedza, która oszczędza pieniądze i nerwy", `<a class="btn ghost" href="/poradnik/">Przejdź do poradnika ${arrow}</a>`)}
<div class="g3">${guides.map(([u, t, d], k) => `<a class="gc" href="${u}"><div class="gc-i"><img src="/img/${["wnetrze-proste", "kuchnia-salon", "salon-jasny"][k]}.webp" alt="" loading="lazy"><span>Kredyt hipoteczny</span></div><div class="gc-b"><h3>${t}</h3><p>${d}</p><small>Poradnik · ${minutes(articles[k])} min czytania</small></div></a>`).join("")}</div></section>
${faq(faqItems, "O to pytają najczęściej")}
${catalogOn ? homeOffers() : ""}
${contact({ topic: "Refinansowanie kredytu hipotecznego", heading: "Zacznijmy od rozmowy, która nic Cię nie kosztuje", lead: "Wybierz cel kontaktu i zostaw dane — oddzwonię, poznam Twoją sytuację i wyjaśnię kolejne kroki. Bez zobowiązań.", source: "landing refinansowanie", button: "Porozmawiaj z Adamem o refinansowaniu" })}`,
};

// ───────────────────────── Strony usług ─────────────────────────
const pageHero = ({ eyebrow, title, lead, img: im, imgAlt = "", cta = true, ctaHtml = "", chips = chips3, video }) => `<section class="ah ph2"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p class="lead">${lead}</p>${cta ? `<div class="cta"><a class="btn gold" href="#kontakt" data-open="goal" data-open="goal" data-ev="consultation_cta_click">${calIco}Bezpłatna konsultacja</a>${ctaHtml || `<a class="btn ghost" href="/kalkulator-refinansowania-kredytu/">Policz, ile możesz zyskać</a>`}</div>` : ""}<ul class="chips2">${chips.map((c) => `<li>${c}</li>`).join("")}</ul></div>${video ? videoCard(video[0], video[1]) : im ? `<img src="${im}" alt="${imgAlt}" fetchpriority="high">` : ""}</section>`;
const reviewsBlock = () => (shownReviews.length ? `<section class="blk">${sec("opinie klientów", "Co mówią osoby, które przeszły ten proces")}<div class="rv">${shownReviews.map((r) => `<figure><span class="rv-q" aria-hidden="true">“</span><blockquote>${esc(r.text)}</blockquote><figcaption><span class="rv-a" aria-hidden="true">${esc(r.author[0])}</span><b>${esc(r.author)}</b>${r.city ? `<small>${esc(r.city)}</small>` : ""}</figcaption></figure>`).join("")}</div></section>` : "");
const calcPromo = () => `<section class="blk">${sec("przydatne narzędzia — kalkulatory", "Zobacz, czy Twój kredyt może kosztować mniej", `<a class="btn ghost" href="/kalkulatory/">${arrow}Wszystkie kalkulatory</a>`)}<div class="g3">${calcList.map(([u, t, d, i]) => `<a class="cic" href="${u}"><span class="gi">${i}</span><h3>${t}</h3><p>${d}</p><i>Otwórz kalkulator ${arrow}</i></a>`).join("")}</div></section>`;
const calcList = [
  ["/kalkulator-refinansowania-kredytu/", "Kalkulator refinansowania", "Zobacz, czy zmiana warunków naprawdę się opłaca. Porównaj ratę i różnicę w kosztach.", ICONS.trend],
  ["/kalkulator-nadplat-kredytu-hipotecznego/", "Kalkulator nadpłat", "Sprawdź, ile zaoszczędzisz na odsetkach i o ile skrócisz kredyt.", ICONS.coins],
  ["/kalkulator-raty-kredytu-hipotecznego/", "Kalkulator raty kredytu", "Raty równe i malejące, suma odsetek, harmonogram roczny.", ICONS.calc],
];
const guideCards = (slugs) => `<div class="g3">${slugs.map((sl) => articles.find((x) => x.slug === sl)).filter(Boolean).map(card).join("")}</div>`;
const offerFaq = [
  ["Czy pomoc w refinansowaniu jest płatna?", "Moja pomoc w kontakcie i organizacji procesu jest bezpłatna. W niektórych przypadkach potrzebna jest osobna wycena nieruchomości (orientacyjnie około 800 zł), płatna osobie wykonującej wycenę. Dokładny koszt potwierdzamy indywidualnie."],
  ["Czy muszę mieć dokumenty na pierwszą rozmowę?", "Nie. Wystarczy, że opowiesz o swoim kredycie. Dokumenty będą potrzebne dopiero, gdy zdecydujesz się iść dalej."],
  ["Czy zawsze trzeba zmieniać bank?", "Niekoniecznie. Czasem wystarczy nadpłata albo pozostanie przy obecnym kredycie. Porównamy możliwe drogi."],
  ["Kto podejmuje decyzję kredytową?", "Zawsze bank. Ja przygotowuję porównanie i prowadzę Cię przez proces, a Ty decydujesz, czy z niego skorzystać."],
  ["Czy rozmowa mnie do czegoś zobowiązuje?", "Nie. Pierwsza rozmowa jest bezpłatna i bez zobowiązań."],
];
const offerIndex = {
  path: "/oferta/",
  title: "Oferta — zakup mieszkania i refinansowanie kredytu | Adam Dąbrówka",
  description: "W czym pomagam: zakup mieszkania w Trójmieście, refinansowanie kredytu hipotecznego i bezpłatna rozmowa o Twojej sytuacji.",
  nav: "/oferta/",
  crumbs: [["/oferta/", "Oferta"]],
  html: () => `${pageHero({ eyebrow: "oferta", title: "Pomoc dopasowana do Twojego kredytu.", lead: "Pomagam w dwóch sprawach: sprawdzeniu, czy Twój kredyt hipoteczny można spłacać taniej, oraz w zakupie mieszkania w Trójmieście." })}
<section class="blk"><div class="svc2">
<article class="sc c1"><div class="sc-h"><div><b>01</b><small>Masz kredyt hipoteczny</small></div>${ICONS.home}</div><h3>Refinansowanie kredytu hipotecznego</h3><p>Przeniesienie kredytu do banku z lepszymi warunkami. Policzymy, czy różnica w racie i kosztach naprawdę się opłaca.</p><ul><li>niższa rata lub krótszy okres</li><li>pełny koszt zmiany banku</li><li>refinansowanie czy nadpłata</li></ul><a class="sc-l" href="/oferta/refinansowanie-kredytu-hipotecznego/">Sprawdź refinansowanie ${arrow}</a></article>
<article class="sc c2" id="sprzedaz"><div class="sc-h"><div><b>02</b><small>Szukasz mieszkania</small></div>${ICONS.home}</div><h3>Zakup mieszkania w Trójmieście</h3><p>Pokażę Ci aktualne mieszkania z mojej oferty i przeprowadzę przez kolejne kroki zakupu: od oglądania po akt notarialny.</p><ul><li>mieszkania z aktualnej oferty</li><li>oglądanie i odpowiedzi na pytania</li><li>wsparcie do aktu notarialnego</li></ul><a class="sc-l" href="/oferta/zakup-mieszkania/">Sprawdź, jak wygląda zakup ${arrow}</a></article>
<article class="sc c3"><div class="sc-h"><div><b>03</b><small>Nie wiesz, od czego zacząć</small></div>${ICONS.doc}</div><h3>Bezpłatna rozmowa o kredycie</h3><p>Opowiesz o swoim kredycie, a ja uczciwie powiem, czy zmiana ma sens i jakie są kolejne kroki.</p><ul><li>poznam Twoją sytuację</li><li>uczciwa ocena opłacalności</li><li>jasne kolejne kroki</li></ul><a class="sc-l" href="/bezplatna-konsultacja/">Zobacz, jak to wygląda ${arrow}</a></article></div></section>
${calcPromo()}
${faq(offerFaq, "Zanim zadzwonisz — to pytają najczęściej")}
${contact({ topic: "Refinansowanie kredytu hipotecznego", heading: "Porozmawiajmy o Twoim kredycie.", source: "oferta" })}`,
};

const compare = [
  ["Oprocentowanie i marża", "Zestawiam Twoją obecną marżę z tym, co dziś oferują banki."],
  ["Wysokość raty", "Liczę, jak zmieni się miesięczna rata — i czy to realna oszczędność."],
  ["Całkowity koszt", "Patrzę na sumę odsetek i opłat w całym okresie, nie tylko na ratę."],
  ["Koszty zmiany", "Prowizje, wycena nieruchomości, ubezpieczenia i opłaty za wcześniejszą spłatę."],
  ["Okres spłaty", "Sprawdzam, czy niższa rata nie jest efektem samego wydłużenia kredytu."],
  ["Alternatywy", "Rozmowa z obecnym bankiem albo nadpłata — czasem to lepsza droga."],
];
const offerRefi = {
  path: "/oferta/refinansowanie-kredytu-hipotecznego/",
  title: "Refinansowanie kredytu hipotecznego — jak to działa i ile kosztuje | Adam Dąbrówka",
  description: "Na czym polega refinansowanie kredytu hipotecznego, kiedy się opłaca i jak wygląda współpraca z Adamem. Bezpłatna rozmowa.",
  nav: "/oferta/",
  crumbs: [["/oferta/", "Oferta"], ["/oferta/refinansowanie-kredytu-hipotecznego/", "Refinansowanie"]],
  html: () => `${pageHero({ eyebrow: "refinansowanie kredytu hipotecznego", title: "Refinansowanie kredytu hipotecznego — sprawdź, czy zmiana banku ma sens.", lead: "Spłacasz kredyt i chcesz sprawdzić, czy da się to robić taniej? Porównam warunki, policzę koszty i powiem wprost, czy to się opłaca.", img: "/img/adam-laptop.webp", imgAlt: "Adam Dąbrówka", video: ["refi", "Adam Dąbrówka: najczęstszy błąd osób spłacających kredyt hipoteczny"] })}
<section class="blk who2"><div><p class="eyebrow">czym jest refinansowanie</p><h2>Czym jest refinansowanie kredytu hipotecznego?</h2></div><div><p>Refinansowanie to spłata obecnego kredytu środkami z nowego, zaciągniętego na lepszych warunkach — zwykle w innym banku. Celem jest niższa rata, niższy łączny koszt albo bezpieczniejsze warunki spłaty.</p><p>Warto to sprawdzić, gdy od uruchomienia kredytu minęło kilka miesięcy, zostało jeszcze sporo kapitału, a Twoja marża lub oprocentowanie wyraźnie różnią się od dzisiejszych ofert. Pomaga też stabilna sytuacja zawodowa i dochodowa. Decyzję kredytową zawsze podejmuje bank.</p></div></section>
<section class="blk">${sec("dwa kierunki", "Niższa rata <br>lub krótsza spłata")}<div class="two-opt"><article class="sc c1"><h3>Zmniejsz miesięczną ratę</h3><p>Okres spłaty zostaje podobny, a niższe oprocentowanie lub marża obniża miesięczne obciążenie. Daje większy luz w budżecie.</p></article><article class="sc c2"><h3>Skróć okres spłaty</h3><p>Rata zostaje zbliżona, ale kredyt spłacasz szybciej i płacisz mniej odsetek w całym okresie.</p></article></div></section>
<section class="blk">${sec("co sprawdzam", "Co porównuję <br>przy refinansowaniu")}<div class="cmp">${compare.map(([t, d], k) => `<div><b>0${k + 1}</b><h3>${t}</h3><p>${d}</p></div>`).join("")}</div></section>
<section class="dark proc"><div class="dk-in"><div class="sh"><div><p class="eyebrow lt">proces</p><h2>Od analizy obecnej umowy do zmiany banku</h2></div><p class="sh-r">Nie musisz mieć dokumentów na start. Zaczynamy od rozmowy.</p></div><ol class="steps5">${proc.map(([t, d], k) => `<li><span class="pill">Etap 0${k + 1}</span><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol></div></section>
<section class="blk">${sec("kalkulator", "Kalkulator refinansowania kredytu hipotecznego", `<a class="btn gold" href="/kalkulator-refinansowania-kredytu/">Otwórz kalkulator ${arrow}</a>`)}<p class="sec-p">Podaj kapitał, okres i obecne oprocentowanie — zobaczysz, jak zmieniłaby się rata przy niższym oprocentowaniu. Wynik jest orientacyjny i nie jest ofertą banku.</p></section>
${reviewsBlock()}
${faq(offerFaq, "Najczęstsze pytania o refinansowanie kredytu hipotecznego")}
<section class="blk">${sec("poradnik", "Przeczytaj przed zmianą banku")}${guideCards(["czy-refinansowanie-kredytu-sie-oplaca", "nadplata-czy-refinansowanie", "koszty-zmiany-kredytu-hipotecznego"])}</section>
${contact({ topic: "Refinansowanie kredytu hipotecznego", heading: "Porozmawiajmy o zmianie warunków kredytu", source: "oferta refinansowanie" })}`,
};

// ───────────────────────── Bezpłatna konsultacja ─────────────────────────
const consult = {
  path: "/bezplatna-konsultacja/",
  title: "Bezpłatna konsultacja kredytowa — Trójmiasto i online | Adam Dąbrówka",
  description: "Bezpłatna rozmowa o Twoim kredycie hipotecznym: zostaw numer lub zadzwoń. Bez dokumentów, bez zobowiązań.",
  nav: "/oferta/",
  crumbs: [["/bezplatna-konsultacja/", "Bezpłatna konsultacja"]],
  html: () => `${pageHero({ eyebrow: "bezpłatna konsultacja", title: "Bezpłatna konsultacja kredytowa w Trójmieście i online", lead: "Opowiedz o swoim kredycie, a ja sprawdzę, czy zmiana warunków ma sens. Bez dokumentów, bez presji i bez zobowiązań.", cta: false })}
<section class="blk">${sec("jak zacząć", "Wybierz sposób rozmowy, <br>który jest dla Ciebie wygodny.")}
<div class="calc2 two"><article class="cc dk"><div class="cc-t"><span class="pill">01</span><h3>Formularz kontaktowy</h3><p>Wybierz cel i uzupełnij kilka kroków. Dzięki temu wrócę do Ciebie przygotowany do rozmowy.</p><a class="btn gold" href="#kontakt">Wypełnij formularz ${arrow}</a></div></article>
<article class="cc"><div class="cc-t"><span class="pill">02</span><h3>Rozmowa telefoniczna</h3><p>Wybierz dogodny termin krótkiej, bezpłatnej rozmowy i omówmy Twoją sytuację.</p><a class="btn gold" href="${adam.phone ? "tel:" + adam.phone.replace(/\s/g, "") : "#kontakt"}">Umów rozmowę ${arrow}</a></div></article></div></section>
<section id="proces" class="dark proc"><div class="dk-in"><div class="sh"><div><p class="eyebrow lt">proces</p><h2>Cały proces prowadzę razem z Tobą</h2></div><p class="sh-r">Pięć kroków, żadnych dokumentów na start.</p></div><ol class="steps5">${proc.map(([t, d], k) => `<li><span class="pill">Etap 0${k + 1}</span><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol></div></section>
<section class="blk">${sec("zanim wyślesz formularz", "Zanim wyślesz formularz")}<div class="cmp">${[
    ["Nie potrzebujesz dokumentów", "Na pierwszą rozmowę wystarczy, że opowiesz o kredycie własnymi słowami."],
    ["Nie podawaj danych wrażliwych", "Formularz pyta o orientacyjne kwoty. Nie wpisuj numerów dokumentów, haseł ani loginów do bankowości."],
    ["Rozmowa jest bezpłatna", "Moja pomoc w kontakcie i organizacji procesu nic Cię nie kosztuje."],
    ["Decyzja należy do Ciebie", "Nie ma zobowiązań. Jeśli zmiana nie ma sensu — powiem to wprost."],
  ].map(([t, d], k) => `<div><b>0${k + 1}</b><h3>${t}</h3><p>${d}</p></div>`).join("")}</div></section>
${contact({ topic: "Chcę omówić swoją sytuację", heading: "Zacznijmy od rozmowy, która nic Cię nie kosztuje", source: "bezpłatna konsultacja" })}`,
};

// ───────────────────────── O mnie ─────────────────────────
const duties = [
  ["Rozumiem Twoją sytuację", "Zaczynam od pytań, a nie od oferty."],
  ["Liczę uczciwie", "Pokazuję pełny koszt zmiany, nie tylko niższą ratę."],
  ["Mówię wprost", "Jeśli zmiana nie ma sensu, usłyszysz to ode mnie."],
  ["Prowadzę proces", "Wyjaśniam kolejne kroki i pilnuję terminów."],
  ["Jestem pod ręką", "Jedna osoba do kontaktu od pierwszej rozmowy do końca."],
  ["Szanuję Twój czas", "Nie wymagam dokumentów na start i nie naciskam."],
];
const aboutPage = {
  path: "/o-mnie/",
  title: "O mnie — Adam, refinansowanie kredytu w Trójmieście",
  description: "Kim jest Adam i jak pracuje: pięć lat doświadczenia w pracy z klientami w Trójmieście, jedna osoba do kontaktu od początku do końca.",
  nav: "/o-mnie/",
  crumbs: [["/o-mnie/", "O mnie"]],
  html: () => `${pageHero({ eyebrow: "o mnie", title: "Za Twoim kredytem stoi konkretna osoba.", lead: "Jestem Adam, agent nieruchomości z Sopotu. Od pięciu lat pracuję z klientami w Trójmieście: pomagam kupić mieszkanie, a osobom spłacającym kredyt hipoteczny pomagam sprawdzić, czy da się go spłacać taniej.", img: "/img/adam-portret.webp", imgAlt: "Adam Dąbrówka", ctaHtml: `<a class="btn ghost" href="/oferta/refinansowanie-kredytu-hipotecznego/">Masz też kredyt? Sprawdź refinansowanie</a>`, chips: ["Bezpłatna rozmowa", "Bez zobowiązań", "Gdańsk · Gdynia · Sopot"] })}
<section class="blk who2"><div><p class="eyebrow">jak pracuję</p><h2>Bank widzi wniosek. Ja patrzę na całą sytuację.</h2></div><div><p>Zależy mi na tym, żeby dobrze zrozumieć Twoją sytuację i uczciwie powiedzieć, co jest możliwe — także wtedy, gdy zmiana nie ma sensu.</p><p class="q">„Kredyt to nie wniosek, tylko kilkanaście lat Twojego budżetu. Zanim cokolwiek podpiszesz, chcę, żebyś rozumiał, za co płacisz.”</p><div class="stats4"><div><i>${ICONS.shield}</i><b>5 lat</b><span>doświadczenia</span></div><div><i>${ICONS.coins}</i><b>0 zł</b><span>za moją pomoc</span></div><div><i>${ICONS.calc}</i><b>3</b><span>kalkulatory</span></div><div><i>${ICONS.home}</i><b>Trójmiasto</b><span>obszar działania</span></div></div></div></section>
<section class="blk">${sec("moje podejście", "Co biorę na siebie <br>w każdej sprawie.")}<div class="cmp">${duties.map(([t, d], k) => `<div><b>0${k + 1}</b><h3>${t}</h3><p>${d}</p></div>`).join("")}</div></section>
${reviewsBlock()}
${contact({ topic: "Chcę omówić swoją sytuację", heading: "Porozmawiajmy o Twojej sytuacji, zanim podejmiesz decyzję.", source: "o mnie" })}`,
};

// ───────────────────────── RODO ─────────────────────────
const rodo = {
  path: "/rodo/",
  title: "RODO — klauzula informacyjna | Adam Dąbrówka",
  description: "Klauzula informacyjna RODO: administrator, cele i podstawy przetwarzania danych, odbiorcy (Google, Meta, CRM), okres przechowywania i Twoje prawa.",
  nav: "/",
  noindex: true,
  html: () => `<section class="ph"><div><p class="eyebrow">informacje</p><h1>RODO — klauzula informacyjna</h1><p class="lead">Informacja o przetwarzaniu danych osobowych (art. 13 RODO) osób korzystających z formularzy i strony.</p></div></section>
<section class="art one"><article class="prose2"><h2>1. Kto jest administratorem danych</h2><p>Administratorem Twoich danych osobowych jest <strong>Adam Dąbrówka${adam.company ? `, prowadzący działalność pod nazwą ${esc(adam.company)}` : ""}</strong>${adam.address ? `, ${esc(adam.address)}` : ""}${adam.nip ? `, NIP: ${esc(adam.nip)}` : ""}${adam.regon ? `, REGON: ${esc(adam.regon)}` : ""}. Kontakt w sprawach danych osobowych: ${adam.email ? `e-mail <a href="mailto:${esc(adam.email)}">${esc(adam.email)}</a>` : "formularz kontaktowy"}${adam.phone ? `, telefon ${esc(adam.phone)}` : ""}.</p>
<h2>2. W jakich celach i na jakiej podstawie przetwarzamy dane</h2><ul><li>kontakt w sprawie Twojego zapytania (refinansowanie kredytu, zakup mieszkania) — art. 6 ust. 1 lit. a RODO (zgoda) i lit. b (działania przed zawarciem umowy);</li><li>statystyka oraz pomiar i kierowanie reklam (Google Analytics, Google Ads, Meta Pixel / Meta Ads), w tym remarketing — art. 6 ust. 1 lit. a RODO (zgoda na cookies);</li><li>bezpieczeństwo strony, ochrona przed spamem, dochodzenie i obrona roszczeń — art. 6 ust. 1 lit. f RODO.</li></ul>
<h2>3. Jakie dane otrzymujemy i skąd</h2><p>Dane, które sam podajesz w formularzu lub okienku „oddzwonię”: imię, numer telefonu, opcjonalnie e-mail, treść wiadomości oraz orientacyjne informacje o kredycie lub nieruchomości. Dodatkowo — dane techniczne (adres IP, przeglądarka, odwiedzane strony, parametry kampanii) zbierane automatycznie. Prosimy, aby nie podawać numerów dokumentów ani danych logowania do bankowości.</p>
<h2>4. Komu przekazujemy dane</h2><p>Odbiorcami danych mogą być:</p><ul><li><strong>dostawca hostingu i infrastruktury</strong> (Railway) — przechowywanie strony i bazy zgłoszeń;</li><li><strong>system CRM</strong> (OWO CRM) — rejestrowanie i obsługa zgłoszeń z formularzy;</li><li><strong>Google Ireland Limited / Google LLC</strong> — Google Analytics (statystyki odwiedzin), Google Ads (pomiar konwersji i kampanie reklamowe), Google Fonts (wczytywanie czcionek);</li><li><strong>Meta Platforms Ireland Limited</strong> — Meta Pixel i Meta Ads (pomiar skuteczności i kierowanie reklam na Facebooku i Instagramie);</li><li>dostawcy poczty e-mail i telefonii, z których korzysta administrator w celu kontaktu z Tobą;</li><li>podmioty uprawnione z mocy prawa oraz — w razie potrzeby — doradcy prawni i księgowi administratora.</li></ul><p>Dostawcy ci mogą przetwarzać dane także poza EOG (np. w USA) — na podstawie decyzji Komisji Europejskiej o odpowiednim stopniu ochrony lub standardowych klauzul umownych.</p>
<h2>5. Jak długo przechowujemy dane</h2><p>Dane ze zgłoszeń — do czasu załatwienia sprawy, a następnie do wycofania zgody lub przedawnienia ewentualnych roszczeń (nie dłużej niż 3 lata od ostatniego kontaktu, chyba że przepisy wymagają dłuższego okresu). Dane z cookies — zgodnie z okresami określonymi przez ich dostawców.</p>
<h2>6. Jakie masz prawa</h2><p>Masz prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, przenoszenia, sprzeciwu wobec przetwarzania opartego na prawnie uzasadnionym interesie oraz wycofania zgody w dowolnym momencie (bez wpływu na zgodność z prawem wcześniejszego przetwarzania). Masz także prawo wniesienia skargi do Prezesa UODO.</p>
<h2>7. Dobrowolność i decyzje zautomatyzowane</h2><p>Podanie danych jest dobrowolne, ale niezbędne do kontaktu. Nie podejmujemy wobec Ciebie decyzji w sposób wyłącznie zautomatyzowany. Po Twojej zgodzie narzędzia Google i Meta mogą profilować Twoją aktywność w celu wyświetlania dopasowanych reklam. Szczegóły: <a href="/polityka-prywatnosci/#cookies">polityka prywatności i cookies</a>.</p>
<h2>Kontakt w sprawie danych</h2><p>${adam.email ? `Napisz na adres <a href="mailto:${esc(adam.email)}">${esc(adam.email)}</a>` : "Skorzystaj z formularza kontaktowego"} lub zadzwoń${adam.phone ? ` pod numer ${esc(adam.phone)}` : ""}.</p></article></section>`,
};

// ───────────────────────── Kalkulator nadpłat ─────────────────────────
const kNadplata = {
  path: "/kalkulator-nadplat-kredytu-hipotecznego/",
  title: "Kalkulator nadpłat kredytu hipotecznego — oszczędność na odsetkach",
  description: "Sprawdź, ile zaoszczędzisz na odsetkach i o ile skrócisz kredyt hipoteczny dzięki nadpłacie jednorazowej lub miesięcznej. Obliczenia w przeglądarce.",
  nav: "/kalkulatory/",
  crumbs: [["/kalkulatory/", "Kalkulatory"], ["/kalkulator-nadplat-kredytu-hipotecznego/", "Nadpłata"]],
  html: () => `${calcHero("kalkulator", "Kalkulator nadpłat kredytu hipotecznego", "Podaj saldo, oprocentowanie i okres, a zobaczysz, ile odsetek oszczędzisz dzięki nadpłacie i o ile skrócisz kredyt albo obniżysz ratę.")}
<section class="calc" data-calc="nadplata"><form class="calc-in" novalidate>
${field("balance", "Pozostały kapitał", "400 000", "", "zł")}${field("months", "Pozostały okres", "300", 'inputmode="numeric"', "mies.")}
${field("rate", "Oprocentowanie (rocznie)", "7", "", "%")}${field("oneoff", "Nadpłata jednorazowa (na start)", "0", "", "zł")}
${field("monthly", "Nadpłata miesięczna", "500", "", "zł")}
<fieldset class="pills"><legend>Co ma dać nadpłata?</legend><label><input type="radio" name="mode" value="okres" checked><span>skrócić okres spłaty</span></label><label><input type="radio" name="mode" value="rata"><span>zmniejszyć ratę (nadpłata jednorazowa)</span></label></fieldset></form>
<div class="calc-out" aria-live="polite"><p class="big" data-out="saved">—</p><p data-out="savedLabel" class="muted">oszczędność na odsetkach</p>
<dl><dt>Rata bez nadpłaty</dt><dd data-out="basePay">—</dd><dt>Rata z nadpłatą</dt><dd data-out="nowPay">—</dd><dt>Okres bez nadpłaty</dt><dd data-out="baseTime">—</dd><dt>Okres z nadpłatą</dt><dd data-out="nowTime">—</dd><dt>Odsetki bez nadpłaty</dt><dd data-out="baseInt">—</dd><dt>Odsetki z nadpłatą</dt><dd data-out="nowInt">—</dd></dl>
<p class="err" data-out="error"></p></div>
<p class="note">Symulacja zakłada stałe oprocentowanie i raty równe. Nie uwzględnia opłat za nadpłatę ani zmian stóp procentowych; zasady nadpłat określa Twoja umowa. Wynik jest orientacyjny i nie jest ofertą banku. Obliczenia wykonują się w Twojej przeglądarce.</p>
${calcCta("Refinansowanie kredytu hipotecznego", "Zastanawiasz się, czy lepsza będzie nadpłata, czy zmiana warunków kredytu? Porównamy obie drogi.")}</section>
${faq([
    ["Czy nadpłata zawsze się opłaca?", "Zwykle zmniejsza koszt odsetek, ale warto zostawić poduszkę finansową i sprawdzić w umowie ewentualne opłaty za nadpłatę."],
    ["Skrócić okres czy obniżyć ratę?", "Skrócenie okresu zwykle mocniej zmniejsza łączny koszt odsetek, obniżenie raty daje większy luz w miesięcznym budżecie."],
    ["Czy lepsza jest nadpłata czy refinansowanie?", "To zależy od oprocentowania, kosztów zmiany i wolnych środków. Czasem najlepiej połączyć obie drogi."],
    ["Jak często można nadpłacać?", "Zasady (terminy, minimalne kwoty) określa umowa kredytowa i regulamin banku."],
  ], "Nadpłata kredytu — najczęstsze pytania")}
${contact({ topic: "Refinansowanie kredytu hipotecznego", heading: "Masz wynik? Sprawdźmy, co on oznacza dla Twojego kredytu.", source: "kalkulator nadpłat" })}`,
};

// ───────────────────────── Poradnik ─────────────────────────
const minutes = (x) => Math.max(2, Math.round(x.body.flat().join(" ").split(/\s+/).length / 190));
const slugify = (t) => t.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const renderBody = (body) => {
  const toc = [];
  const html = body.map(([k, v]) => {
    if (k === "h2") { const id = slugify(v); toc.push([id, v]); return `<h2 id="${id}">${v}</h2>`; }
    if (k === "h3") return `<h3>${v}</h3>`;
    if (k === "ul") return `<ul>${v.map((i) => `<li>${i}</li>`).join("")}</ul>`;
    return `<p>${v}</p>`;
  }).join("");
  return { html, toc };
};
const card = (x) => `<a class="pc" href="/poradnik/${x.slug}/"><div class="gc-i"><img src="/img/${x.img}.webp" alt="" loading="lazy"><span>${x.tag}</span></div><div class="pc-b"><small>${minutes(x)} min czytania</small><h3>${x.title}</h3><p>${x.lead}</p><i>Czytaj artykuł ${arrow}</i></div></a>`;
const guideIndex = {
  path: "/poradnik/",
  title: "Poradnik: refinansowanie kredytu i zakup mieszkania w Trójmieście | Adam Dąbrówka",
  description: "Konkretne odpowiedzi o refinansowaniu kredytu hipotecznego, racie, kosztach zmiany oraz zakupie mieszkania w Gdańsku, Gdyni i Sopocie. Z konkretnymi liczbami.",
  nav: "/poradnik/",
  crumbs: [["/poradnik/", "Poradnik"]],
  html: () => `<section class="ph"><div><p class="eyebrow">poradnik kredytowy</p><h1>Poradnik kredytowy: refinansowanie, rata i koszty.</h1><p class="lead">Konkretne odpowiedzi o kredycie hipotecznym, refinansowaniu, nadpłatach i kosztach zmiany. Bez bankowego żargonu — z liczbami i pytaniami, które warto zadać przed decyzją.</p></div>
<aside class="ph-q"><small>praktycznie</small><p>Dobra decyzja kredytowa zaczyna się od zrozumienia liczb.</p></aside></section>
<section class="pgrid">${articles.map(card).join("")}</section>
${contact({ topic: "Refinansowanie kredytu hipotecznego", heading: "Masz pytanie o swój kredyt?", source: "poradnik" })}`,
};
const articlePages = articles.map((x) => {
  const { html, toc } = renderBody(x.body);
  const p = {
    path: `/poradnik/${x.slug}/`, title: `${x.title} | Poradnik Adama`, description: x.lead, nav: "/poradnik/", ogImage: `/img/${x.img}.webp`,
    crumbs: [["/poradnik/", "Poradnik"], [`/poradnik/${x.slug}/`, x.title]],
    jsonld: [{ "@context": "https://schema.org", "@type": "Article", headline: x.title, description: x.lead, image: site.url + `/img/${x.img}.webp`, inLanguage: "pl-PL", mainEntityOfPage: site.url + `/poradnik/${x.slug}`, author: { "@type": "Person", name: "Adam Dąbrówka" }, publisher: { "@type": "Organization", name: adam.company || "Adam Dąbrówka", logo: { "@type": "ImageObject", url: site.url + "/icon-512.png" } } }],
    html: () => `<section class="ah"><div><a class="back" href="/poradnik/">← Wróć do poradnika</a><p class="meta"><span>${x.tag}</span><span>Autor: Adam Dąbrówka</span><span>${minutes(x)} min czytania</span></p><h1>${x.title}</h1><p class="lead">${x.lead}</p></div><img src="/img/${x.img}.webp" alt=""></section>
<section class="art"><nav class="toc" aria-label="Spis treści"><p>spis treści</p>${toc.map(([id, t]) => `<a href="#${id}">${t}</a>`).join("")}</nav><article class="prose2">${html}<p class="art-cta"><a class="btn gold" href="#kontakt">Umów bezpłatną konsultację</a><a class="btn ghost" href="/kalkulator-refinansowania-kredytu/">Kalkulator refinansowania</a></p></article></section>
<section class="blk">${sec("czytaj dalej", "Zobacz też")}<div class="g3">${articles.filter((y) => y.slug !== x.slug).slice(0, 3).map(card).join("")}</div></section>
${contact({ topic: "Refinansowanie kredytu hipotecznego", heading: "Chcesz to przeliczyć dla swojego kredytu?", source: "poradnik" })}`,
  };
  return p;
});

// ───────────────────────── Katalog nieruchomości (dane: data/offers.json) ─────────────────────────
const rooms = (n) => `${n} ${n === 1 ? "pokój" : n < 5 ? "pokoje" : "pokoi"}`;
const cityFilter = (list) => {
  const cities = [...new Set(list.map((o) => o.city))].sort((a, b) => a.localeCompare(b, "pl"));
  if (cities.length < 2) return "";
  return `<div class="ofl-f" role="group" aria-label="Miasto"><button type="button" class="on" data-city="">Wszystkie</button>${cities.map((c) => `<button type="button" data-city="${esc(c)}">${esc(c)}</button>`).join("")}</div>`;
};
const offerCard = (o) => {
  const cover = o.images?.[0];
  return `<article class="ofc" data-city="${esc(o.city)}"><a href="/nieruchomosci/${o.slug}/" data-ev="property_card_click">${cover ? `<div class="ofc-i"><img src="${cover.src}" alt="${esc(cover.alt)}" loading="lazy">${o.demo ? '<span class="ofc-d">dane testowe</span>' : ""}</div>` : ""}
<div class="ofc-b"><small>${esc(o.city)} · ${esc(o.district)}</small><h3>${esc(o.title)}</h3><p class="ofc-p">${o.price ? pln(o.price) : "cena na zapytanie"}</p><p class="ofc-m">${String(o.area).replace(".", ",")} m² · ${rooms(o.rooms)}</p></div></a></article>`;
};
const katalog = {
  path: "/nieruchomosci/",
  title: "Nieruchomości na sprzedaż w Trójmieście — aktualne oferty | Adam Dąbrówka",
  description: "Aktualne mieszkania na sprzedaż w Gdańsku, Gdyni i Sopocie z oferty Adama Dąbrówki. Zapytaj o szczegóły i umów oglądanie.",
  nav: "/nieruchomosci/",
  crumbs: [["/nieruchomosci/", "Nieruchomości"]],
  noindex: site.env === "production" ? false : true,
  html: () => `${pageHero({ eyebrow: "nieruchomości", title: "Nieruchomości na sprzedaż w Trójmieście.", lead: "Aktualne mieszkania i domy z mojej oferty w Gdańsku i okolicach. Zapytaj o szczegóły i umów oglądanie.", cta: false, chips: ["Gdańsk", "Gdynia", "Sopot"] })}
<section class="blk">${cityFilter(activeOffers)}<div class="ofl" data-offers>${activeOffers.map(offerCard).join("")}</div></section>
<section class="blk who2"><div><p class="eyebrow">nie widzisz odpowiedniego mieszkania?</p><h2>Napisz, czego szukasz.</h2></div><div><p>Nie wszystkie nieruchomości trafiają od razu do publicznych ogłoszeń. Napisz, czego szukasz — dam znać, gdy pojawi się coś odpowiedniego.</p><p>Zobacz też, <a href="/oferta/zakup-mieszkania/">jak wygląda zakup mieszkania ze mną</a>.</p></div></section>
${contact({ topic: "Chcę omówić swoją sytuację", heading: "Zapytaj o nieruchomość.", source: "katalog" })}`,
};
const OFP_GROUPS = [
  ["Podstawowe informacje", ["Rynek", "Własność", "Stan", "Piętro", "Piętra", "Działka", "Czynsz", "Cena za m²", "Planowany rok ukończenia", "Rok budowy", "Adres"]],
  ["Budynek i wyposażenie", ["Budynek", "Okna", "Dach", "Ogrzewanie", "Balkon", "Garaż", "Garderoby"]],
];
const OFP_CHIPS = [["Bezpieczeństwo", "Bezpieczeństwo"], ["Media", "Media"], ["Okolica", "Okolica"]];
const offerPage = (o) => {
  const path = `/nieruchomosci/${o.slug}/`;
  const c = [["/nieruchomosci/", "Nieruchomości"], [path, o.title]];
  const f = Object.fromEntries(o.features || []);
  const num = (n) => String(n).replace(".", ",");
  const tel = adam.phone ? adam.phone.replace(/\s/g, "") : "";
  const imgs = o.images || [];
  const N = imgs.length;
  const facts = [
    [num(o.area) + " m²", "powierzchnia"],
    [String(o.rooms), o.rooms === 1 ? "pokój" : o.rooms < 5 ? "pokoje" : "pokoi"],
    f["Działka"] ? [f["Działka"], "działka"] : null,
    f["Piętra"] || f["Piętro"] ? [(f["Piętra"] || f["Piętro"]).replace(/ \(.*\)/, ""), f["Piętra"] ? "kondygnacje" : "piętro"] : null,
    f["Rok budowy"] || f["Planowany rok ukończenia"] ? [f["Rok budowy"] || f["Planowany rok ukończenia"], f["Rok budowy"] ? "rok budowy" : "ukończenie"] : null,
  ].filter(Boolean);
  const groups = OFP_GROUPS.map(([t, keys]) => {
    const rows = keys.filter((k) => f[k]).map((k) => `<div><dt>${esc(k)}</dt><dd>${esc(f[k])}</dd></div>`).join("");
    return rows ? `<section class="ofp-s"><h3>${t}</h3><dl>${rows}</dl></section>` : "";
  }).join("");
  const chips = OFP_CHIPS.filter(([k]) => f[k]).map(([k, t]) => `<section class="ofp-s"><h3>${t}</h3><ul class="ofp-chips">${f[k].split(/,\s*/).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>`).join("");
  const tile = (im, i, cls = "") => `<button type="button" class="ofp-t ${cls}" data-lb="${i}" aria-label="Powiększ zdjęcie ${i + 1} z ${N}"><img src="${im.src}" alt="${esc(im.alt)}"${i ? ' loading="lazy"' : ' fetchpriority="high"'}></button>`;
  const gallery = `<div class="ofp-g" data-gal>${imgs.map((im, i) => tile(im, i, i === 0 ? "big" : i < 3 ? "sm" : "more")).join("")}<span class="ofp-cnt" aria-hidden="true">1 / ${N}</span>${N > 3 ? `<button type="button" class="ofp-all" data-lb="0">Wszystkie zdjęcia (${N})</button>` : ""}</div>`;
  const paras = o.description.split(/\n\n+/).map((x) => `<p>${esc(x)}</p>`).join("");
  return {
    path, nav: "/nieruchomosci/", crumbs: c, noindex: Boolean(o.demo),
    title: `${o.title} — ${o.city}, ${o.district} | Adam Dąbrówka`,
    description: `${o.type[0].toUpperCase() + o.type.slice(1)} ${num(o.area)} m², ${rooms(o.rooms)}, ${o.city} ${o.district}. ${o.price ? pln(o.price) + "." : ""} Zapytaj o ofertę i umów oglądanie.`,
    ogImage: o.images?.[0]?.src,
    html: () => `${crumbs(c)}
<article class="ofp"><header class="ofp-h"><p class="eyebrow">${esc(o.city)} · ${esc(o.district)}${o.demo ? " · dane testowe" : ""}</p><h1>${esc(o.title)}</h1>${f["Adres"] ? `<p class="ofp-a">${esc(f["Adres"])}, ${esc(o.district)}, ${esc(o.city)}</p>` : ""}</header>
${gallery}
<ul class="ofp-f">${facts.map(([v, l]) => `<li><b>${esc(v)}</b><span>${l}</span></li>`).join("")}</ul>
<div class="ofp-c"><div class="ofp-m"><section class="ofp-s ofp-d"><h2>Opis</h2>${paras}</section>${groups}${chips}<p class="ofp-n">Ofertę prowadzi Adam Dąbrówka. Aktualizacja: ${esc(o.updated)}. Informacje mają charakter orientacyjny i nie stanowią oferty handlowej w rozumieniu Kodeksu cywilnego.</p></div>
<aside class="ofp-side"><div class="ofp-box"><p class="ofp-pl">cena</p><p class="ofp-pr">${o.price ? pln(o.price) : "na zapytanie"}</p>${o.price && f["Cena za m²"] ? `<p class="ofp-pm">${esc(f["Cena za m²"])} / m²</p>` : ""}
${tel ? `<a class="btn gold" href="tel:${tel}" data-ev="phone_click">Zadzwoń: ${esc(adam.phone)}</a>` : ""}<a class="btn ghost" href="#kontakt" data-ev="consultation_cta_click">Napisz w sprawie oferty</a>
${o.otodom ? `<a class="ofp-ot" href="${esc(o.otodom)}" target="_blank" rel="noopener">Zobacz ogłoszenie na Otodom →</a>` : ""}
<p class="ofp-ag"><img src="/img/adam-portret.webp" alt="Adam Dąbrówka" width="48" height="48"><span><b>Adam Dąbrówka</b>agent nieruchomości</span></p></div></aside></div></article>
${contact({ topic: "Pytanie o ofertę", heading: "Zapytaj o tę ofertę.", source: `oferta ${o.id}`, propertySlug: o.slug, lead: "Zostaw numer — oddzwonię, opowiem o szczegółach i umówimy oglądanie.", button: "Chcę omówić ofertę" })}`,
  };
};

// ───────────────────────── Kalkulatory ─────────────────────────
const chips3 = ["Bezpłatne narzędzie", "Wynik od razu", "Bez zobowiązań"];
const calcHero = (eyebrow, title, lead) => `<section class="ch"><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p class="lead">${lead}</p><ul class="chips2">${chips3.map((c) => `<li>${c}</li>`).join("")}</ul></section>`;
const CALCFAQ = {
  refi: ["Refinansowanie kredytu hipotecznego — co warto sprawdzić", [
    ["Czy refinansowanie zawsze obniża ratę?", "Nie. Nowa rata zależy od salda kredytu, pozostałego okresu, oprocentowania i warunków nowej umowy. Może być niższa także dlatego, że okres spłaty został wydłużony — dlatego wynik warto oceniać razem z całkowitym kosztem."],
    ["Jak sprawdzić, czy refinansowanie się opłaca?", "Porównaj miesięczną różnicę w racie z jednorazowymi kosztami zmiany: prowizją, wyceną nieruchomości i ewentualną opłatą za wcześniejszą spłatę. Im szybciej oszczędność pokryje koszty, tym większy sens ma zmiana."],
    ["Lepiej obniżyć ratę czy skrócić okres spłaty?", "To zależy od celu. Niższa rata daje większy luz w budżecie, krótszy okres zwykle mocniej zmniejsza łączny koszt odsetek. Warto policzyć oba warianty."],
    ["Czy przy stałym oprocentowaniu można refinansować kredyt?", "Zasadniczo tak, ale warunki zależą od umowy i banku. Przy stałej stawce sprawdź zapisy dotyczące wcześniejszej spłaty."],
    ["Jakie dane przygotować do symulacji?", "Pozostały kapitał, pozostały okres spłaty, obecne oprocentowanie i — opcjonalnie — obecną ratę z harmonogramu."]]],
  rata: ["Rata kredytu — najczęstsze pytania", [
    ["Czym różnią się raty równe i malejące?", "Raty równe mają stałą wysokość przez cały okres (przy niezmiennym oprocentowaniu). Raty malejące są na początku wyższe i z czasem maleją, a łączna suma odsetek bywa niższa."],
    ["Dlaczego suma odsetek jest tak wysoka?", "Przy długim okresie spłaty odsetki naliczane są od salda przez wiele lat. Im dłuższy okres i wyższe oprocentowanie, tym większy koszt całkowity."],
    ["Czy wynik to ostateczna rata w banku?", "Nie. To wyliczenie orientacyjne. Bank może uwzględnić ubezpieczenia, prowizje i inne elementy, a przy oprocentowaniu zmiennym rata może się zmieniać."],
    ["Jak zmiana okresu wpływa na ratę?", "Dłuższy okres obniża ratę, ale zwiększa łączny koszt odsetek. Krótszy okres działa odwrotnie."]]],
  zdolnosc: ["Zdolność kredytowa — najczęstsze pytania", [
    ["Co wpływa na zdolność kredytową?", "Przede wszystkim dochody, obecne zobowiązania, liczba osób na utrzymaniu oraz historia spłat. Znaczenie mają też okres kredytowania i wymagania konkretnego banku."],
    ["Czy kalkulator sprawdza BIK?", "Nie. To proste, orientacyjne wyliczenie oparte na podanych przez Ciebie danych. Nie łączy się z żadnymi rejestrami."],
    ["Dlaczego bank może oszacować zdolność inaczej?", "Każdy bank stosuje własne zasady oceny dochodów i kosztów utrzymania oraz zapas bezpieczeństwa. Dlatego wynik kalkulatora jest tylko punktem wyjścia."],
    ["Co zrobić, żeby zdolność była wyższa?", "Warto ograniczyć niepotrzebne zobowiązania i limity, uporządkować dokumenty dochodowe i sprawdzić, czy nie ma błędów w historii kredytowej."]]],
};
const calcFaq = (k) => faq(CALCFAQ[k][1], CALCFAQ[k][0]);

const calcNote = `<p class="note">Wyniki są orientacyjne i zakładają stałe parametry przez cały okres. Nie są ofertą banku ani decyzją kredytową. Obliczenia wykonują się w Twojej przeglądarce — nic nie jest wysyłane. Aktualizacja założeń: ${site.calcUpdated}.</p>`;
const field = (name, label, value, attrs = "", suffix = "") =>
  `<div class="cf"><label for="c-${name}">${label}</label><div class="inp"><input id="c-${name}" name="${name}" inputmode="decimal" value="${value}" ${attrs}>${suffix ? `<span>${suffix}</span>` : ""}</div></div>`;
const calcCta = (topic, text) =>
  `<div class="calc-cta"><p>${text}</p><a class="btn o" href="#kontakt" data-topic="${topic}" data-ev="calculator_consultation_click">Porozmawiaj o wyniku</a><p class="small muted">Twoje wyliczenia nie są przesyłane — w formularzu zostawiasz tylko kontakt.</p></div>`;

const zakupFaq = [
  ["Ile kosztuje pomoc przy zakupie mieszkania?", "Warunki współpracy ustalamy indywidualnie przed rozpoczęciem pracy — dokładnie wiesz, za co i kiedy płacisz. Pierwsza rozmowa jest bezpłatna i do niczego nie zobowiązuje."],
  ["Czy muszę mieć gotowe dokumenty?", "Na pierwszą rozmowę nie. Wystarczy, że opowiesz, jakiego mieszkania szukasz i jaki masz budżet. Listę dokumentów omówimy, gdy zdecydujesz się iść dalej."],
  ["Czy mogę kupić mieszkanie na kredyt?", "Tak, większość osób kupuje z kredytem. Decyzję kredytową zawsze podejmuje bank — warto wcześniej sprawdzić swoją zdolność kredytową, np. w kalkulatorze na stronie."],
  ["Jakie są koszty dodatkowe przy zakupie?", "Do ceny mieszkania dochodzą m.in. podatek od czynności cywilnych (przy rynku wtórnym), taksa notarialna i opłaty sądowe. Omówimy je przed podjęciem decyzji, a ostateczne kwoty potwierdzi notariusz."],
  ["Czy działasz tylko w Trójmieście?", "Moim głównym obszarem są Gdańsk, Gdynia i Sopot oraz okolice. Pierwszą rozmowę możemy odbyć zdalnie."],
];
const zakupSteps = [
  ["Rozmowa", "Opowiadasz, jakiego mieszkania szukasz: lokalizacja, metraż, budżet i termin."],
  ["Dobór ofert", "Pokazuję mieszkania z aktualnej oferty, które pasują do Twoich kryteriów."],
  ["Oglądanie", "Umawiam oglądanie i odpowiadam na pytania o mieszkanie, budynek i okolicę."],
  ["Warunki transakcji", "Omawiamy cenę, termin i kolejne kroki, tak aby warunki były jasne."],
  ["Formalności", "Wyjaśniam drogę do umowy przedwstępnej i aktu notarialnego."],
];
const offerZakup = {
  path: "/oferta/zakup-mieszkania/",
  title: "Zakup mieszkania w Trójmieście — Gdańsk, Gdynia, Sopot | Adam Dąbrówka",
  description: "Szukasz mieszkania w Gdańsku, Gdyni lub Sopocie? Pokażę aktualne oferty i przeprowadzę Cię przez kolejne kroki zakupu. Bezpłatna rozmowa.",
  nav: "/oferta/",
  crumbs: [["/oferta/", "Oferta"], ["/oferta/zakup-mieszkania/", "Zakup mieszkania"]],
  html: () => `${pageHero({ eyebrow: "zakup mieszkania", title: "Zakup mieszkania w Trójmieście — od oglądania do aktu notarialnego.", lead: "Jestem agentem nieruchomości w Gdańsku, Gdyni i Sopocie. Pokażę mieszkania z mojej oferty i wyjaśnię, jak krok po kroku wygląda zakup.", img: "/img/adam-portret.webp", imgAlt: "Adam Dąbrówka", ctaHtml: catalogOn ? `<a class="btn ghost" href="/nieruchomosci/">Zobacz aktualne mieszkania</a>` : `<a class="btn ghost" href="/oferta/refinansowanie-kredytu-hipotecznego/">Masz też kredyt? Sprawdź refinansowanie</a>`, chips: ["Bezpłatna rozmowa", "Bez zobowiązań", "Gdańsk · Gdynia · Sopot"] })}
<section class="blk who2"><div><p class="eyebrow">jak pracuję</p><h2>Mieszkania w Trójmieście znam z codziennej pracy.</h2></div><div><p>Jako agent nieruchomości pracuję z mieszkaniami w Gdańsku, Gdyni i Sopocie. Pokażę Ci oferty, które pasują do Twoich kryteriów, i wyjaśnię różnice między dzielnicami — ceny, komunikację i charakter okolicy.</p><p>Jeśli kupujesz na kredyt, pomogę zaplanować kolejne kroki. Decyzję kredytową zawsze podejmuje bank — warto wcześniej sprawdzić swoją zdolność w kalkulatorze.</p></div></section>
<section class="dark proc"><div class="dk-in"><div class="sh"><div><p class="eyebrow lt">proces</p><h2>Od pierwszej rozmowy do aktu notarialnego</h2></div><p class="sh-r">Nie musisz mieć dokumentów na start. Zaczynamy od rozmowy.</p></div><ol class="steps5">${zakupSteps.map(([t, d], k) => `<li><span class="pill">Etap 0${k + 1}</span><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol></div></section>
${faq(zakupFaq, "Zakup mieszkania — najczęstsze pytania")}
${contact({ topic: "Zakup mieszkania", heading: "Porozmawiajmy o zakupie mieszkania.", source: "oferta zakup" })}`,

};

// ——— Strony reklamowe / lokalne (Trójmiasto, Gdańsk, Gdynia, Sopot): jedna szablonowa, z odmianą miasta ———
const CITY = {
  trojmiasto: {
    path: "/refinansowanie-kredytu-hipotecznego-trojmiasto/", name: "Trójmiasto", in: "w Trójmieście", kw: "Trójmiasto",
    places: "Gdańsk, Gdynia, Sopot i okolice",
    lead: "Spłacasz kredyt na mieszkanie w Gdańsku, Gdyni, Sopocie albo w okolicy? Porównam Twoje warunki z aktualnymi ofertami banków, policzę koszt zmiany i powiem wprost, czy to się opłaca.",
    cards: [
      ["Rata mocno ciąży budżetowi", "Oprocentowanie lub marża z dnia podpisania umowy mogą dziś wyglądać inaczej niż oferty banków. Sprawdzę, czy da się obniżyć ratę."],
      ["Masz kredyt od kilku lat", "Starsze umowy bywają droższe niż obecne oferty. Porównam warunki i policzę, ile realnie można zyskać po uwzględnieniu kosztów zmiany."],
      ["Chcesz skrócić kredyt lub zmienić warunki", "Niższa rata, krótszy okres albo bezpieczniejsze oprocentowanie — ustalimy, na czym Ci zależy, i dopasujemy rozwiązanie."],
    ],
    localTitle: "Trzy miasta, jedna rozmowa",
    localIntro: "Pracuję z osobami z całego Trójmiasta. Rynek mieszkaniowy każdego z miast wygląda trochę inaczej, więc przygotowałem osobne opisy — wybierz to, które dotyczy Twojego mieszkania.",
    local: [
      ["Gdańsk", "Największy rynek: bloki z wielkiej płyty, kamienice, duże nowe osiedla. Dużo kredytów z lat 2021–2023.", "/refinansowanie-kredytu-hipotecznego-gdansk/"],
      ["Gdynia", "Mieszanka kamienic, osiedli blokowych i nowych inwestycji na obrzeżach — często większe kwoty i dłuższe okresy.", "/refinansowanie-kredytu-hipotecznego-gdynia/"],
      ["Sopot", "Najdroższe metry w Trójmieście, wyższe kwoty kredytów i mieszkania kupowane także pod wynajem.", "/refinansowanie-kredytu-hipotecznego-sopot/"],
    ],
    ex: { balance: 400000, years: 25, from: 8, to: 6.5 },
    faq: [
      ["Czy działasz tylko w Trójmieście?", "Moim głównym obszarem jest Trójmiasto, ale pierwszą rozmowę możemy odbyć zdalnie — również jeśli mieszkasz poza Trójmiastem."],
      ["Gdzie możemy się spotkać?", "Rozmowa telefoniczna lub online w zupełności wystarcza. Jeśli wolisz spotkanie, umówimy je w Sopocie, gdzie mam biuro, albo ustalimy inne dogodne miejsce w Trójmieście."],
    ],
  },
  gdansk: {
    path: "/refinansowanie-kredytu-hipotecznego-gdansk/", name: "Gdańsk", in: "w Gdańsku", kw: "Gdańsk",
    places: "Wrzeszcz, Oliwa, Przymorze, Zaspa, Śródmieście i inne dzielnice Gdańska",
    lead: "Masz kredyt na mieszkanie we Wrzeszczu, na Przymorzu, w Oliwie, na Jasieniu albo na nowym osiedlu na południu miasta? Porównam Twoje warunki z aktualnymi ofertami banków i powiem, czy zmiana kredytu w Gdańsku ma sens.",
    cards: [
      ["Kredyt z lat 2021–2023", "Umowy zawarte tuż przed podwyżkami stóp często mają dziś wyraźnie wyższą ratę, niż zakładałeś. Sprawdzę, czy aktualne oferty banków dają realną różnicę."],
      ["Mieszkanie z rynku pierwotnego", "Przy zakupie od dewelopera kredyt bywa sprzedawany z dodatkowymi produktami, np. ubezpieczeniami. Zweryfikuję, co w Twojej umowie nadal podnosi koszt."],
      ["Masz już sporo spłacone", "Po kilku latach spłaty spada wskaźnik LTV, a to często oznacza niższą marżę w nowej ofercie. Warto to policzyć."],
    ],
    localTitle: "Kredyty hipoteczne w Gdańsku — co widzę w praktyce",
    localIntro: "Gdańsk to największy rynek mieszkaniowy w Trójmieście: bloki z wielkiej płyty na Przymorzu i Zaspie, kamienice we Wrzeszczu i Śródmieściu, a do tego duże nowe osiedla na południu miasta i w rejonie Letnicy. Każdy z tych typów mieszkań to trochę inna historia kredytu.",
    local: [
      ["Kredyty sprzed podwyżek stóp", "W Gdańsku jest dużo umów zawartych w okresie niskich stóp. Po wzroście WIBOR część z nich ma dziś ratę, która mocno obciąża budżet — i to najczęstszy powód, dla którego klienci do mnie piszą."],
      ["Nowe osiedla i wycena", "Przy kredycie na nowe mieszkanie ważna jest wycena nieruchomości w nowym banku. Pomagam ocenić, czy po zmianie wycena nie zniweluje korzyści z niższej marży."],
      ["Starsze budownictwo", "Mieszkania w kamienicach i blokach z wielkiej płyty są dla banków równie dobrym zabezpieczeniem, ale mogą wymagać dodatkowych dokumentów. Sprawdzam to na początku, żeby nic Cię nie zaskoczyło."],
    ],
    ex: { balance: 450000, years: 28, from: 8, to: 6.5 },
    faq: [
      ["Czy refinansowanie jest możliwe przy mieszkaniu w kamienicy lub bloku z wielkiej płyty?", "Tak, rodzaj budynku sam w sobie nie wyklucza refinansowania. Banki mogą inaczej oceniać wartość lokalu i prosić o dodatkowe dokumenty, dlatego sprawdzam to jeszcze przed złożeniem wniosku."],
      ["Czy muszę być w Gdańsku, żeby porozmawiać?", "Nie. Rozmowa telefoniczna lub online w zupełności wystarcza. Jeśli wolisz spotkanie, umówimy je w Sopocie, gdzie mam biuro, albo ustalimy inne dogodne miejsce w Trójmieście."],
    ],
  },
  gdynia: {
    path: "/refinansowanie-kredytu-hipotecznego-gdynia/", name: "Gdynia", in: "w Gdyni", kw: "Gdynia",
    places: "Orłowo, Redłowo, Chylonia, Mały Kack, Witomino i inne dzielnice Gdyni",
    lead: "Spłacasz kredyt na mieszkanie w Orłowie, na Chyloni, w Małym Kacku, Witominie albo na nowym osiedlu na obrzeżach? Sprawdzę, czy w Gdyni da się spłacać Twój kredyt taniej, i policzę koszt zmiany banku.",
    cards: [
      ["Kończy się stałe oprocentowanie", "Jeśli okres stałej stopy dobiega końca, warto porównać oferty zanim bank ustali nowe warunki. Pokażę, ile możesz zyskać lub stracić."],
      ["Kredyt na większe mieszkanie lub dom", "Przy wyższych kwotach nawet niewielka różnica w marży przekłada się na odczuwalną różnicę w racie. To sytuacja, w której refinansowanie opłaca się najczęściej."],
      ["Zmieniła się Twoja sytuacja", "Nowy dochód, wyższe wydatki albo inne plany niż przy zakupie — sprawdzimy, jakie opcje zmiany kredytu daje rynek."],
    ],
    localTitle: "Kredyty hipoteczne w Gdyni — na co zwracam uwagę",
    localIntro: "Gdynia to miasto o mocno zróżnicowanej zabudowie: modernistyczne kamienice w Śródmieściu, osiedla blokowe na Chyloni i Witominie, a także domy i nowe inwestycje w Orłowie, Redłowie oraz na Chwarznie-Wiczlinie. Od typu nieruchomości zależy to, co bank bierze pod uwagę.",
    local: [
      ["Nowe osiedla na obrzeżach", "Przy mieszkaniach na nowych osiedlach kwoty kredytu bywają wyższe, a okres spłaty dłuższy. Wtedy różnica w marży daje największy efekt w skali całego kredytu."],
      ["Stała stopa na finiszu", "Wiele osób w Gdyni wybierało na początku stałe oprocentowanie. Gdy ten okres się kończy, to dobry moment, żeby sprawdzić ofertę innych banków."],
      ["Wycena i LTV", "Jeśli wartość Twojego mieszkania wzrosła, a kredyt jest już częściowo spłacony, wskaźnik LTV mógł się poprawić — a z nim warunki, które możesz dostać w nowym banku."],
    ],
    ex: { balance: 400000, years: 25, from: 8, to: 6.5 },
    faq: [
      ["Co się dzieje, gdy kończy się okres stałego oprocentowania?", "Bank proponuje nowe warunki, zwykle ze stopą zmienną lub nowym okresem stałej stopy. To dobry moment, żeby porównać je z ofertami innych banków — chętnie to dla Ciebie policzę."],
      ["Czy mogę porozmawiać zdalnie, jeśli mieszkam w Gdyni?", "Tak. Rozmowa telefoniczna lub online w zupełności wystarcza. Jeśli wolisz spotkanie, umówimy je w Sopocie, gdzie mam biuro, albo ustalimy inne dogodne miejsce w Trójmieście."],
    ],
  },
  sopot: {
    path: "/refinansowanie-kredytu-hipotecznego-sopot/", name: "Sopot", in: "w Sopocie", kw: "Sopot",
    places: "Dolny i Górny Sopot, Kamienny Potok, Brodwino",
    lead: "Masz kredyt na mieszkanie w Dolnym Sopocie, Górnym Sopocie, na Kamiennym Potoku albo w okolicy? W Sopocie kwoty kredytów bywają wyższe, więc nawet drobna różnica w marży ma znaczenie. Sprawdzę, czy zmiana banku Ci się opłaci.",
    cards: [
      ["Kredyt o wyższej kwocie", "Przy większych kwotach nawet 0,5 p.p. różnicy w oprocentowaniu przekłada się na wyraźną oszczędność w skali roku. Policzymy to dla Twojego kredytu."],
      ["Mieszkanie pod wynajem", "Jeśli wynajmujesz mieszkanie lub planujesz to robić, bank inaczej ocenia dochody. Sprawdzę, co to oznacza przy zmianie kredytu."],
      ["Kamienica lub apartament", "Starsze budownictwo i apartamenty mają swoją specyfikę przy wycenie i dokumentach. Sprawdzam ją na początku, żeby uniknąć niespodzianek."],
    ],
    localTitle: "Kredyty hipoteczne w Sopocie — co jest inne",
    localIntro: "Sopot jest najmniejszym z trzech miast, ale zwykle ma najwyższe ceny mieszkań za metr kwadratowy. Mieszkania są tu często mniejsze i droższe, a część kupowana jest również z myślą o wynajmie. To przekłada się na kredyty o wyższych kwotach.",
    local: [
      ["Wyższe kwoty, większa stawka", "Im większy kredyt, tym więcej znaczy każda dziesiąta część punktu procentowego marży. To dlatego przy droższych mieszkaniach refinansowanie częściej daje odczuwalny efekt."],
      ["Wynajem i dochody", "Mieszkania pod wynajem krótkoterminowy lub długoterminowy bywają inaczej traktowane przez banki. Omówię z Tobą, jak może to wpłynąć na ocenę kredytu."],
      ["Dolny Sopot i kamienice", "W starszym budownictwie ważne jest uregulowanie stanu prawnego lokalu i aktualna wycena. Sprawdzam te rzeczy jeszcze przed złożeniem wniosku."],
    ],
    ex: { balance: 700000, years: 25, from: 8, to: 6.5 },
    faq: [
      ["Czy refinansowanie ma sens przy wyższej kwocie kredytu?", "Zwykle tak, bo przy większej kwocie nawet niewielka różnica w marży daje wyraźną różnicę w racie. Mimo to zawsze liczę pełny koszt zmiany banku — czasem odpowiedź brzmi „jeszcze nie”."],
      ["Gdzie mogę się z Tobą spotkać w Sopocie?", "Mam biuro w Sopocie i tam chętnie umówię spotkanie. Rozmowa telefoniczna lub online również w zupełności wystarcza."],
    ],
  },
};
const lpFaq = (c) => [
  [`Czy refinansowanie kredytu ${c.in} zawsze się opłaca?`, "Nie. Zależy to od różnicy w oprocentowaniu, pozostałego kapitału, okresu spłaty i kosztów zmiany. Dlatego najpierw liczymy — czasem uczciwa odpowiedź brzmi „na razie nie”."],
  ["Ile kosztuje Twoja pomoc?", "Moja pomoc w kontakcie i organizacji procesu refinansowania jest bezpłatna. W niektórych przypadkach potrzebna jest osobna wycena nieruchomości (orientacyjnie około 800 zł), płatna osobie wykonującej wycenę."],
  ["Czy muszę mieć dokumenty na pierwszą rozmowę?", "Nie. Wystarczy, że opowiesz o kredycie: ile zostało do spłaty, jakie masz oprocentowanie i co chcesz osiągnąć."],
  ["Kto podejmuje decyzję kredytową?", "Zawsze bank. Ja przygotowuję porównanie i prowadzę Cię przez proces, a Ty decydujesz, czy z niego skorzystać."],
  ...c.faq,
];
const cityLp = (key) => {
  const c = CITY[key];
  const e = c.ex, eF = annuity(e.balance, e.from, e.years * 12), eT = annuity(e.balance, e.to, e.years * 12);
  const h1 = key === "trojmiasto" ? "Płacisz za kredyt hipoteczny? Sprawdź za darmo, czy możesz płacić mniej." : `Refinansowanie kredytu hipotecznego ${c.in} — sprawdź, czy możesz płacić mniej.`;
  const desc = {
    trojmiasto: "Refinansowanie kredytu hipotecznego w Trójmieście. Bezpłatna rozmowa z Adamem Dąbrówką: porównam warunki, policzę koszty i powiem wprost, czy zmiana banku ma sens.",
    gdansk: "Refinansowanie kredytu hipotecznego w Gdańsku: Wrzeszcz, Oliwa, Przymorze, nowe osiedla. Sprawdzę, czy rata może być niższa, i policzę koszt zmiany banku. Rozmowa bezpłatna.",
    gdynia: "Refinansowanie kredytu hipotecznego w Gdyni: Orłowo, Chylonia, Mały Kack, nowe osiedla. Porównam oferty banków i powiem, czy zmiana kredytu się opłaci. Rozmowa bezpłatna.",
    sopot: "Refinansowanie kredytu hipotecznego w Sopocie: wyższe kwoty, mieszkania pod wynajem, kamienice. Sprawdzę, czy zmiana banku obniży koszt kredytu. Rozmowa bezpłatna.",
  }[key];
  const localHtml = key === "trojmiasto"
    ? `<div class="g3">${c.local.map(([t, d, u]) => `<a class="cic" href="${u}"><h3>${t}</h3><p>${d}</p><i>Zobacz stronę: ${t} ${arrow}</i></a>`).join("")}</div>`
    : `<div class="g3">${c.local.map(([t, d], i) => `<article class="sc c${i + 1}"><h3>${t}</h3><p>${d}</p></article>`).join("")}</div>`;
  return {
    path: c.path,
    bare: true,
    title: `Refinansowanie kredytu hipotecznego ${c.in} — bezpłatna rozmowa | Adam Dąbrówka`,
    description: desc,
    crumbs: [["/oferta/refinansowanie-kredytu-hipotecznego/", "Refinansowanie kredytu hipotecznego"], [c.path, c.name]],
    html: () => `<section class="lp-hero"><div class="lp-hero-t"><p class="badge"><i></i>Refinansowanie kredytu · ${c.name}</p>
<h1>${h1}</h1>
<p class="lead">${c.lead}</p>
<ul class="lp-ticks"><li>Bezpłatna rozmowa, bez zobowiązań</li><li>Nie potrzebujesz dokumentów na start</li><li>Uczciwa odpowiedź — także gdy zmiana nie ma sensu</li></ul>
<div class="lp-by"><img src="/img/adam-portret.webp" width="52" height="52" alt="Adam Dąbrówka" loading="lazy"><p><b>Adam Dąbrówka</b><span>Pomagam ${c.kw === "Trójmiasto" ? "w całym Trójmieście" : c.in} · biuro w Sopocie</span></p></div>
<div class="lp-phone-row">${adam.phone ? `<a class="btn ghost" href="tel:${adam.phone.replace(/\s/g, "")}" data-ev="phone_click">Zadzwoń: ${esc(adam.phone)}</a>` : ""}<a class="btn ghost" href="/kalkulator-refinansowania-kredytu/">Policz, ile możesz zyskać</a></div></div>
<aside class="lp-card" id="kontakt"><h2>Zostaw numer — oddzwonię</h2><p>Opowiesz o swoim kredycie, a ja sprawdzę, czy zmiana warunków ma sens.</p>${quickForm("hero")}</aside></section>
<section class="lp-proof"><div><b>5 lat</b><span>doświadczenia w branży</span></div><div><b>0 zł</b><span>za pierwszą rozmowę</span></div><div><b>${c.kw}</b><span>i okolice</span></div></section>
<section class="blk lp-for">${sec("dla kogo", `Kiedy warto sprawdzić refinansowanie ${c.in}`)}<div class="g3">${c.cards.map(([t, d], i) => `<article class="sc c${i + 1}"><h3>${t}</h3><p>${d}</p></article>`).join("")}</div></section>
<section class="blk lp-local">${sec(key === "trojmiasto" ? "obszar działania" : `rynek ${c.in}`, c.localTitle)}<p class="lp-local-i">${c.localIntro}</p>${localHtml}</section>
<section class="dark proc"><div class="dk-in"><div class="sh"><div><p class="eyebrow lt">jak to działa</p><h2>Trzy kroki, bez dokumentów na start</h2></div></div><ol class="steps5 steps3"><li><span class="pill">Krok 01</span><h3>Zostawiasz numer</h3><p>Wystarczy telefon. Oddzwonię i omówimy Twoją sytuację.</p></li><li><span class="pill">Krok 02</span><h3>Porównuję warunki</h3><p>Zestawiam Twój kredyt z ofertami banków i liczę pełny koszt zmiany.</p></li><li><span class="pill">Krok 03</span><h3>Ty decydujesz</h3><p>Dostajesz jasną odpowiedź. Jeśli się zdecydujesz — prowadzę Cię przez proces.</p></li></ol></div></section>
<section class="blk lp-ex">${sec("przykład", `Przykład: kredyt ${pln(e.balance)} ${c.in}`)}<div class="lp-ex-b"><p>Kredyt <b>${pln(e.balance)}</b> na <b>${e.years} ${e.years < 5 ? "lata" : "lat"}</b>, oprocentowanie ${String(e.from).replace(".", ",")}% → ${String(e.to).replace(".", ",")}%:</p><p class="lp-ex-r"><s>${pln(eF)}</s> <b>${pln(eT)}</b> <span>rata miesięcznie</span></p><p class="lp-ex-d">Różnica ok. <strong>${pln(eF - eT)} miesięcznie</strong>. To przykład orientacyjny, nie oferta banku — Twoja sytuacja może wyglądać inaczej.</p><a class="btn gold" href="/kalkulator-refinansowania-kredytu/">Policz dla swojego kredytu ${arrow}</a></div></section>
${reviewsBlock()}
<section class="blk">${sec("poradnik", "Przeczytaj, zanim zdecydujesz")}${guideCards(["czy-refinansowanie-kredytu-sie-oplaca", "koszty-zmiany-kredytu-hipotecznego", `refinansowanie-kredytu-hipotecznego-${key === "trojmiasto" ? "gdansk" : key}`])}</section>
${faq(lpFaq(c), "Najczęstsze pytania")}
<section class="end end-cta lp-end"><div class="end-t"><p class="lbl lbl-light">oddzwonię</p><h2>Sprawdźmy, czy możesz płacić mniej.</h2><p>Zostaw numer telefonu. Oddzwonię i bezpłatnie omówimy Twój kredyt.</p></div><div class="end-a lp-card lp-card-d">${quickForm("end")}</div></section>
<div class="lp-bar"><a class="btn ghost" href="${adam.phone ? "tel:" + adam.phone.replace(/\s/g, "") : "#kontakt"}" data-ev="phone_click">Zadzwoń</a><a class="btn gold" href="#kontakt" data-open="goal" data-ev="consultation_cta_click">Bezpłatna konsultacja</a></div>`,
  };
};
const lpPages = Object.keys(CITY).map(cityLp);

const kalkulatory = {
  path: "/kalkulatory/",
  title: "Kalkulatory kredytu hipotecznego — rata, nadpłata, zdolność, refinansowanie",
  description: "Bezpłatne kalkulatory: rata kredytu hipotecznego, nadpłata i symulacja refinansowania. Wyniki od razu, bez podawania telefonu.",
  nav: "/kalkulatory/",
  crumbs: [["/kalkulatory/", "Kalkulatory"]],
  html: () => `${calcHero("kalkulatory", "Policz, zanim podejmiesz decyzję", "Proste narzędzia do pierwszych wyliczeń. Wynik zobaczysz od razu — bez zostawiania danych kontaktowych.")}
<section class="blk calcs-idx"><div class="g3 g4">${[
    ["/kalkulator-refinansowania-kredytu/", "Kalkulator refinansowania", "Zobacz, czy zmiana warunków naprawdę się opłaca. Porównaj ratę i różnicę w kosztach.", ICONS.trend],
    ["/kalkulator-nadplat-kredytu-hipotecznego/", "Kalkulator nadpłat", "Sprawdź, ile zaoszczędzisz na odsetkach i o ile skrócisz kredyt.", ICONS.coins],
    ["/kalkulator-raty-kredytu-hipotecznego/", "Kalkulator raty kredytu", "Raty równe i malejące, suma odsetek, harmonogram roczny.", ICONS.calc],
    ["/kalkulator-zdolnosci-kredytowej/", "Kalkulator zdolności kredytowej", "Orientacyjny zakres kwoty kredytu przy Twoich dochodach i kosztach.", ICONS.coins],
  ].map(([u, t, d, i]) => `<a class="cic" href="${u}"><span class="gi">${i}</span><h3>${t}</h3><p>${d}</p><i>Otwórz kalkulator ${arrow}</i></a>`).join("")}</div></section>
${contact({ topic: "Refinansowanie kredytu hipotecznego", heading: "Wolisz porozmawiać?", source: "kalkulatory" })}`,
};

const kZdolnosc = {
  path: "/kalkulator-zdolnosci-kredytowej/",
  title: "Kalkulator zdolności kredytowej — orientacyjna kwota kredytu",
  description: "Sprawdź orientacyjny zakres kredytu hipotecznego przy Twoich dochodach, kosztach i zobowiązaniach. Scenariusz z buforem stopy, bez podawania danych kontaktowych.",
  nav: "/kalkulatory/",
  crumbs: [["/kalkulatory/", "Kalkulatory"], ["/kalkulator-zdolnosci-kredytowej/", "Zdolność kredytowa"]],
  html: () => `${calcHero("kalkulator", "Kalkulator zdolności kredytowej", "Orientacyjny zakres kwoty kredytu. To scenariusz oparty na prostych założeniach — każdy bank ocenia zdolność według własnych zasad.")}
<section class="calc" data-calc="zdolnosc"><form class="calc-in" novalidate>
${field("income", "Dochód netto gospodarstwa (miesięcznie)", "10 000", "", "zł")}${field("obligations", "Raty i inne zobowiązania (miesięcznie)", "0", "", "zł")}
${field("people", "Liczba osób w gospodarstwie", "2", 'inputmode="numeric"')}${field("living", "Koszty życia na osobę (założenie)", "1 500", "", "zł")}
${field("rate", "Oprocentowanie (rocznie)", "7", "", "%")}${field("years", "Okres kredytu", "30", "", "lat")}
${field("own", "Wkład własny", "100 000", "", "zł")}
<details class="adv"><summary>Założenia</summary>${field("dsti", "Maks. udział rat w dochodzie", "40", "", "%")}${field("buffer", "Bufor stopy (ostrożny scenariusz)", "2,5", "", "p.p.")}</details></form>
<div class="calc-out" aria-live="polite"><p class="big" data-out="range">—</p><p class="muted">orientacyjna kwota kredytu</p>
<dl><dt>Maksymalna rata w scenariuszu</dt><dd data-out="payment">—</dd><dt>Cena nieruchomości z wkładem</dt><dd data-out="price">—</dd></dl><p class="err" data-out="error"></p></div>
${calcNote}${calcCta("Chcę omówić swoją sytuację", "Rzeczywistą zdolność ocenia bank na podstawie Twoich dokumentów.")}</section>
${calcFaq("zdolnosc")}
${contact({ topic: "Chcę omówić swoją sytuację", heading: "Porozmawiajmy o Twoim kredycie.", source: "kalkulator zdolności" })}`,
};

const kRata = {
  path: "/kalkulator-raty-kredytu-hipotecznego/",
  title: "Kalkulator raty kredytu hipotecznego — raty równe i malejące",
  description: "Oblicz ratę kredytu hipotecznego: raty równe lub malejące, suma odsetek i harmonogram. Wynik od razu, obliczenia w przeglądarce.",
  nav: "/kalkulatory/",
  crumbs: [["/kalkulatory/", "Kalkulatory"], ["/kalkulator-raty-kredytu-hipotecznego/", "Rata kredytu"]],
  html: () => `${calcHero("kalkulator", "Kalkulator raty kredytu hipotecznego", "Podaj cenę, wkład własny, oprocentowanie i okres — zobaczysz ratę, sumę odsetek i harmonogram spłaty.")}
<section class="calc" data-calc="rata"><form class="calc-in" novalidate>
${field("price", "Cena nieruchomości", "600 000", "", "zł")}${field("own", "Wkład własny", "120 000", "", "zł")}
${field("rate", "Oprocentowanie (rocznie)", "7", "", "%")}${field("years", "Okres kredytu", "30", "", "lat")}
<fieldset class="pills"><legend>Rodzaj rat</legend><label><input type="radio" name="type" value="rowne" checked><span>raty równe</span></label><label><input type="radio" name="type" value="malejace"><span>raty malejące</span></label></fieldset>
<p class="small muted">Stopa zmienna może się zmieniać — kalkulator nie prognozuje jej zmian.</p></form>
<div class="calc-out" aria-live="polite"><p class="big" data-out="first">—</p><p data-out="firstLabel" class="muted">pierwsza rata</p>
<dl><dt>Kwota kredytu</dt><dd data-out="loan">—</dd><dt>Wkład własny</dt><dd data-out="ownPct">—</dd><dt>Ostatnia rata</dt><dd data-out="last">—</dd><dt>Suma odsetek</dt><dd data-out="interest">—</dd><dt>Łącznie do spłaty</dt><dd data-out="total">—</dd></dl>
<p class="err" data-out="error"></p></div>
<details class="table"><summary>Harmonogram roczny</summary><table><thead><tr><th>Rok</th><th>Spłacone</th><th>Kapitał</th><th>Odsetki</th><th>Pozostało</th></tr></thead><tbody data-out="years"></tbody></table></details>
${calcNote}${calcCta("Chcę omówić swoją sytuację", "Chcesz sprawdzić, czy Twój kredyt można poprawić? Wspólnie to przeliczymy.")}</section>
${calcFaq("rata")}
${contact({ topic: "Chcę omówić swoją sytuację", heading: "Porozmawiajmy o Twoim kredycie.", source: "kalkulator raty" })}`,
};

const kRefi = {
  path: "/kalkulator-refinansowania-kredytu/",
  title: "Kalkulator refinansowania kredytu hipotecznego — symulacja raty",
  description: "Zobacz, jak zmieniłaby się rata kredytu hipotecznego przy oprocentowaniu niższym o 0,5, 1 i 1,5 punktu procentowego. Ten sam kapitał i okres, obliczenia w przeglądarce.",
  nav: "/kalkulatory/",
  crumbs: [["/kalkulatory/", "Kalkulatory"], ["/kalkulator-refinansowania-kredytu/", "Refinansowanie"]],
  html: () => `${calcHero("kalkulator", "Kalkulator refinansowania kredytu", "Podaj pozostały kapitał, okres i obecne oprocentowanie — pokażemy, jak zmieniłaby się rata przy trzech przykładowych obniżkach oprocentowania.")}
<section class="calc" data-calc="refi"><form class="calc-in" novalidate>
${field("balance", "Pozostały kapitał", "400 000", "", "zł")}${field("months", "Pozostały okres", "300", 'inputmode="numeric"', "mies.")}
${field("cur", "Obecne oprocentowanie", "8", "", "%")}${field("pay", "Obecna rata z harmonogramu (opcjonalnie)", "", "", "zł")}</form>
<div class="calc-out" aria-live="polite"><p class="big" data-out="current">—</p><p class="muted" data-out="currentLabel">obecna rata</p>
<table class="scen"><thead><tr><th>Oprocentowanie</th><th>Rata</th><th>Różnica / mies.</th><th>Różnica / 12 mies.</th></tr></thead><tbody data-out="rows"></tbody></table>
<p class="err" data-out="error"></p></div>
<p class="note">To symulacja matematyczna, a nie oferta banku. Rzeczywista rata i dostępne warunki zależą od indywidualnej oceny banku. Symulacja zakłada niezmienne oprocentowanie i ten sam pozostały okres spłaty. Przedstawione obniżki oprocentowania są wyłącznie przykładowymi scenariuszami. Obliczenia wykonują się w Twojej przeglądarce. Aktualizacja: ${site.calcUpdated}.</p>
${calcCta("Refinansowanie kredytu hipotecznego", "Chcesz wiedzieć, jakie warunki są realne w Twojej sytuacji? Porozmawiaj z Adamem — sprawdzę to z Tobą.")}</section>
${calcFaq("refi")}
${contact({ topic: "Refinansowanie kredytu hipotecznego", heading: "Porozmawiajmy o Twoim kredycie.", source: "kalkulator refinansowania", button: "Porozmawiaj z Adamem o refinansowaniu" })}`,
};

const polityka = {
  path: "/polityka-prywatnosci/",
  title: "Polityka prywatności | Adam Dąbrówka",
  description: "Polityka prywatności: jakie dane zbieramy, w jakich celach, komu je przekazujemy (Google, Meta, CRM), jak działają cookies i jakie masz prawa.",
  noindex: true,
  html: () => `${intro("informacje", "Polityka prywatności", "Jak przetwarzamy dane osobowe i korzystamy z plików cookies na tej stronie.")}
<section class="prose"><h2>1. Administrator danych</h2><p>Administratorem Twoich danych osobowych jest <strong>Adam Dąbrówka${adam.company ? `, prowadzący działalność pod nazwą ${esc(adam.company)}` : ""}</strong>${adam.address ? `, ${esc(adam.address)}` : ""}${adam.nip ? `, NIP: ${esc(adam.nip)}` : ""}${adam.regon ? `, REGON: ${esc(adam.regon)}` : ""}. Kontakt w sprawach danych osobowych: ${adam.email ? `e-mail <a href="mailto:${esc(adam.email)}">${esc(adam.email)}</a>` : "formularz kontaktowy"}${adam.phone ? `, telefon ${esc(adam.phone)}` : ""}.</p>
<h2>2. Jakie dane zbieramy</h2><ul><li><strong>dane z formularzy i okienka „oddzwonię”:</strong> imię, numer telefonu, opcjonalnie adres e-mail, treść wiadomości oraz — w formularzu wielokrokowym — orientacyjne informacje o kredycie lub nieruchomości (np. kwota, rata, oprocentowanie, bank, miasto, liczba kredytobiorców, plan zakupu). Prosimy, aby nie podawać numerów dokumentów, haseł ani danych logowania do bankowości;</li><li><strong>dane kontaktowe</strong>, gdy dzwonisz lub piszesz do nas bezpośrednio;</li><li><strong>dane techniczne:</strong> adres IP, typ przeglądarki i urządzenia, strona, z której przychodzisz, odwiedzane podstrony, parametry kampanii (UTM) — zbierane przez serwer i narzędzia analityczne.</li></ul>
<h2>3. Cele i podstawy prawne</h2><ul><li>odpowiedź na zapytanie i kontakt w sprawie refinansowania kredytu lub zakupu mieszkania — art. 6 ust. 1 lit. a RODO (zgoda) oraz lit. b (działania przed zawarciem umowy);</li><li>statystyki odwiedzin i ulepszanie strony — art. 6 ust. 1 lit. a RODO (zgoda na cookies analityczne);</li><li>pomiar skuteczności i kierowanie reklam (Google Ads, Meta Ads), w tym remarketing — art. 6 ust. 1 lit. a RODO (zgoda na cookies marketingowe);</li><li>zapewnienie bezpieczeństwa strony, ochrona przed nadużyciami i spamem oraz ustalenie, dochodzenie lub obrona roszczeń — art. 6 ust. 1 lit. f RODO (prawnie uzasadniony interes administratora).</li></ul>
<h2>4. Odbiorcy danych i podmioty przetwarzające</h2><p>Dane mogą być powierzone lub udostępnione następującym kategoriom podmiotów:</p><ul><li><strong>dostawca hostingu i infrastruktury</strong> (Railway) — przechowywanie strony i bazy zgłoszeń;</li><li><strong>system CRM</strong> (OWO CRM) — rejestrowanie i obsługa zgłoszeń z formularzy;</li><li><strong>Google Ireland Limited / Google LLC</strong> — Google Analytics (statystyki odwiedzin), Google Ads (pomiar konwersji i kampanie reklamowe), Google Fonts (wczytywanie czcionek);</li><li><strong>Meta Platforms Ireland Limited</strong> — Meta Pixel i Meta Ads (pomiar skuteczności i kierowanie reklam na Facebooku i Instagramie);</li><li>dostawcy poczty e-mail i telefonii, z których korzysta administrator w celu kontaktu z Tobą;</li><li>podmioty uprawnione z mocy prawa oraz — w razie potrzeby — doradcy prawni i księgowi administratora.</li></ul><p>Niektórzy z tych dostawców (w szczególności Google, Meta i dostawcy infrastruktury) mogą przetwarzać dane poza Europejskim Obszarem Gospodarczym, w tym w USA. Odbywa się to na podstawie decyzji Komisji Europejskiej o odpowiednim stopniu ochrony lub standardowych klauzul umownych.</p>
<h2 id="cookies">5. Pliki cookies i podobne technologie</h2><p>Strona korzysta z plików cookies i podobnych technologii. Niezbędne do działania strony zapisują Twój wybór dotyczący zgody. Cookies analityczne (Google Analytics) i marketingowe (Google Ads, Meta Pixel) uruchamiamy <strong>wyłącznie po Twojej zgodzie</strong>, wyrażonej w oknie na dole strony. Do czasu zgody narzędzia Google działają w trybie ograniczonym (Consent Mode), a Meta Pixel nie jest ładowany.</p><p>Zgodę możesz w każdej chwili zmienić lub wycofać, klikając „Cookies” w stopce strony, a także usunąć cookies w ustawieniach przeglądarki. Wycofanie zgody nie wpływa na zgodność z prawem przetwarzania przed jej wycofaniem.</p>
<h2>6. Jak długo przechowujemy dane</h2><ul><li>dane ze zgłoszeń — do czasu załatwienia sprawy, a następnie do wycofania zgody lub przedawnienia ewentualnych roszczeń, nie dłużej niż 3 lata od ostatniego kontaktu, chyba że przepisy wymagają dłuższego okresu;</li><li>dane z cookies — zgodnie z okresami określonymi przez dostawców (Google, Meta), zwykle do 24 miesięcy.</li></ul>
<h2>7. Twoje prawa</h2><p>Masz prawo dostępu do swoich danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, przenoszenia, sprzeciwu wobec przetwarzania opartego na prawnie uzasadnionym interesie oraz wycofania zgody w dowolnym momencie. Masz też prawo wnieść skargę do Prezesa Urzędu Ochrony Danych Osobowych (ul. Stawki 2, 00-193 Warszawa).</p>
<h2>8. Dobrowolność podania danych</h2><p>Podanie danych w formularzu jest dobrowolne, ale niezbędne, abyśmy mogli się z Tobą skontaktować. Nie podejmujemy wobec Ciebie decyzji w sposób wyłącznie zautomatyzowany. Narzędzia reklamowe Google i Meta mogą — po Twojej zgodzie — dopasowywać reklamy na podstawie Twojej aktywności.</p>
<h2>9. Kalkulatory</h2><p>Dane wpisywane do kalkulatorów nie są nigdzie wysyłane — obliczenia wykonują się w Twojej przeglądarce. Wynik nie jest ofertą banku.</p>
<h2>10. Zmiany polityki</h2><p>Politykę możemy aktualizować, np. po zmianie narzędzi używanych na stronie. Aktualna wersja jest zawsze dostępna na tej stronie. Zobacz też <a href="/rodo/">klauzulę informacyjną RODO</a>.</p></section>`,
};

export const notFound = {
  path: "/404.html",
  title: "Nie znaleziono strony | Adam Dąbrówka",
  description: "Strona nie istnieje.",
  noindex: true,
  html: () => `${intro("404", "Tej strony nie ma", "Mogła zostać przeniesiona albo oferta jest już nieaktualna.")}<section class="cta"><a class="btn" href="/">Strona główna</a> <a class="btn o" href="/kalkulatory/">Kalkulatory</a></section>`,
};

export const pages = [home, offerIndex, offerRefi, consult, aboutPage, guideIndex, ...articlePages, kalkulatory, kRefi, kNadplata, kRata, kZdolnosc, offerZakup, ...lpPages, ...(catalogOn ? [katalog, ...activeOffers.map(offerPage)] : []), polityka, rodo];

export const render = (p) => page(p, p.html());
