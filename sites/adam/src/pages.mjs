// Treść i kompozycja stron. Każda strona: { path, title, description, nav, crumbs, noindex, html }.
import { site, adam, reviews } from "./config.mjs";
import { esc, page, crumbs, contact, faq } from "./layout.mjs";
import { annuity } from "./calc.mjs";
import { articles } from "./articles.mjs";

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
  clock: ico('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  coins: ico('<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>'),
  trend: ico('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'),
  shield: ico('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>'),
  calc: ico('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M16 12h0M8 16h2M12 16h2M16 16h0"/>'),
  home: ico('<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>'),
  phone: ico('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>'),
  doc: ico('<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>'),
};
const faqItems = [
  ["Czy refinansowanie zawsze się opłaca?", "Nie. Wszystko zależy od różnicy w oprocentowaniu, pozostałego kapitału i okresu oraz indywidualnej oceny banku. Bywa, że zmiana nie ma sensu — i to też warto wiedzieć."],
  ["Ile to kosztuje?", "Moja pomoc w kontakcie i organizacji procesu refinansowania jest bezpłatna. W niektórych przypadkach potrzebna jest osobna wycena nieruchomości — jej orientacyjny koszt to około 800 zł. Opłatę klient przekazuje bezpośrednio osobie wykonującej wycenę, nie mnie. Dokładny koszt i konieczność wyceny są potwierdzane indywidualnie."],
  ["Czy muszę zmieniać bank?", "Niekoniecznie. Czasem wystarczy renegocjacja warunków w obecnym banku. Porównamy obie drogi."],
  ["Kto podejmuje decyzję?", "Decyzję kredytową podejmuje bank. Ja przygotowuję porównanie i prowadzę Cię przez proces, Ty decydujesz, czy z niego skorzystać."],
  ["Jakie dane muszę podać w formularzu?", "Tylko imię i telefon (e-mail opcjonalnie). Danych o kredycie nie podajesz na stronie — omówimy je w rozmowie."],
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
const tiles = [
  ["Kiedy", "warto sprawdzić refinansowanie", "Sygnały, że warto policzyć"],
  ["Koszty", "zmiany banku", "Co realnie wchodzi w rachunek"],
  ["Rozmowa", "czy renegocjacja?", "Dwie drogi do niższej raty"],
  ["Mały", "pozostały kapitał", "Czy zmiana ma wtedy sens"],
  ["3 pytania", "przed decyzją", "Zanim cokolwiek podpiszesz"],
];
const home = {
  path: "/",
  title: "Refinansowanie kredytu hipotecznego — Trójmiasto | Adam",
  description:
    "Masz kredyt hipoteczny w Trójmieście? Sprawdź z Adamem, czy jego warunki można poprawić. Bezpłatna rozmowa, kalkulatory raty i refinansowania.",
  nav: "/",
  ogImage: "/img/adam-laptop.webp",
  html: () => `
<section class="hero2"><div class="hero2-t"><p class="badge"><i></i>Refinansowanie kredytu · Trójmiasto i online</p>
<h1>Płacisz za kredyt hipoteczny? Sprawdźmy, czy możesz płacić <u>mniej</u>.</h1>
<p class="lead">Zanim podpiszesz cokolwiek nowego, sprawdzę Twoją sytuację i porównam warunki. Powiem wprost, czy zmiana ma sens — spokojnie, krok po kroku i bez zobowiązań.</p>
<div class="cta"><a class="btn gold" href="#kontakt" data-ev="consultation_cta_click">${calIco}Bezpłatna konsultacja</a><a class="btn ghost" href="/kalkulator-refinansowania-kredytu/">Policz, ile możesz zyskać</a></div>
<div class="facts3"><div><small>Pomoc</small><b>0 zł</b><span>bezpłatna rozmowa</span></div><div><small>Doświadczenie</small><b>5 lat</b><span>pracy z klientami</span></div><div><small>Obszar</small><b>Trójmiasto</b><span>i online w całej Polsce</span></div></div></div>
<div class="hero2-f"><img src="${adam.photo}" alt="Adam — agent nieruchomości" fetchpriority="high">
<aside class="ex" aria-label="Przykład obliczenia"><p class="ex-l">Przykład orientacyjny</p><p class="ex-t">${pln(ex.balance)} · ${ex.years} lat</p>
<p class="ex-r"><s>${pln(exFrom)}</s> <b>${pln(exTo)}</b><span>rata miesięcznie</span></p>
<p class="ex-d">oprocentowanie ${String(ex.from).replace(".", ",")}% → ${String(ex.to).replace(".", ",")}%: <strong>różnica ok. ${pln(exFrom - exTo)} / mies.</strong></p></aside></div></section>

<section id="oferta" class="blk">${sec("w czym mogę Ci pomóc", "Spłacasz już hipotekę <br>i chcesz płacić mniej?", `<a class="btn ghost" href="/oferta/">${arrow}Poznaj pełną ofertę</a>`)}
<div class="svc2">
<article class="sc c1"><div class="sc-h"><div><b>01</b><small>Masz kredyt hipoteczny</small></div>${ICONS.home}</div><h3>Refinansowanie kredytu hipotecznego</h3><p>Sprawdzę, czy zmiana banku rzeczywiście obniży koszt Twojego kredytu — nie tylko ratę widoczną w pierwszym miesiącu.</p><ul><li>niższa rata lub krótszy okres</li><li>pełny koszt zmiany banku</li><li>refinansowanie czy nadpłata</li></ul><a class="sc-l" href="/oferta/refinansowanie-kredytu-hipotecznego/">Sprawdź refinansowanie ${arrow}</a></article>
<article class="sc c2"><div class="sc-h"><div><b>02</b><small>Wolisz zostać w swoim banku</small></div>${ICONS.phone}</div><h3>Renegocjacja warunków</h3><p>Czasem wystarczy rozmowa z obecnym bankiem. Pomogę ocenić, czy to dobra droga, i porównać ją ze zmianą banku.</p><ul><li>rozmowa o marży i oprocentowaniu</li><li>porównanie z ofertą rynkową</li><li>bez zmiany banku</li></ul><a class="sc-l" href="/oferta/#renegocjacja">Sprawdź renegocjację ${arrow}</a></article>
<article class="sc c3"><div class="sc-h"><div><b>03</b><small>Nie wiesz, od czego zacząć</small></div>${ICONS.doc}</div><h3>Bezpłatna rozmowa o kredycie</h3><p>Opowiesz o swoim kredycie, a ja uczciwie powiem, czy zmiana ma sens i jakie są kolejne kroki.</p><ul><li>poznam Twoją sytuację</li><li>uczciwa ocena opłacalności</li><li>jasne kolejne kroki</li></ul><a class="sc-l" href="#kontakt">Umów rozmowę ${arrow}</a></article></div></section>

<section id="proces" class="dark proc"><div class="dk-in"><div class="sh"><div><p class="eyebrow lt">proces</p><h2>Cały proces prowadzę razem z Tobą</h2></div><p class="sh-r">Nie kończę na pierwszej rozmowie. Kredyt hipoteczny bierze się raz, ale pracuje się nad nim przez lata.</p></div>
<ol class="steps5">${proc.map(([t, d], k) => `<li><span class="pill">Etap 0${k + 1}</span><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol></div></section>

<section id="o-mnie" class="blk who"><img src="/img/adam-portret.webp" alt="Adam — agent nieruchomości" loading="lazy" decoding="async">
<div><p class="eyebrow">kto prowadzi Twój proces</p><h2>Bank widzi wniosek. Ja patrzę na całą sytuację.</h2><p class="sub">Adam — pomagam przy refinansowaniu kredytu w Trójmieście</p>
<p>Od pięciu lat pracuję z klientami w Trójmieście. Analizuję Twoją sytuację, porównuję realne warianty i jasno mówię, co ma sens — również wtedy, gdy najlepszą decyzją jest jeszcze poczekać.</p>
<p class="q">„Kredyt to nie wniosek, tylko kilkanaście lat Twojego budżetu. Zanim cokolwiek podpiszesz, chcę, żebyś rozumiał, za co płacisz.”</p>
<div class="stats4"><div><i>${ICONS.shield}</i><b>5 lat</b><span>doświadczenia</span></div><div><i>${ICONS.coins}</i><b>0 zł</b><span>za moją pomoc</span></div><div><i>${ICONS.calc}</i><b>3</b><span>kalkulatory</span></div><div><i>${ICONS.home}</i><b>Trójmiasto</b><span>obszar działania</span></div></div></div></section>

<section id="kalkulatory" class="blk">${sec("przydatne narzędzia — kalkulatory", "Zobacz, czy Twój kredyt może kosztować mniej", `<a class="btn ghost" href="/kalkulatory/">${arrow}Wszystkie kalkulatory</a>`)}
<div class="calc2">
<article class="cc"><div class="cc-t"><span class="gi">${ICONS.trend}</span><h3>Kalkulator refinansowania</h3><p>Zobacz, czy zmiana warunków naprawdę się opłaca. Porównaj ratę i całkowity koszt kredytu.</p><a class="btn gold" href="/kalkulator-refinansowania-kredytu/">Otwórz kalkulator ${arrow}</a></div>
<div class="phone"><div class="scr"><small>Nowa rata</small><b>${pln(exTo)}</b><span class="chip">−${pln(exFrom - exTo)} / mies.</span><div class="row"><span>Obecna rata</span><b>${pln(exFrom)}</b></div><div class="row"><span>Okres</span><b>${ex.years} lat</b></div></div></div></article>
<article class="cc"><div class="cc-t"><span class="gi">${ICONS.calc}</span><h3>Kalkulator raty kredytu</h3><p>Raty równe i malejące, suma odsetek i harmonogram roczny — wynik od razu, w Twojej przeglądarce.</p><a class="btn gold" href="/kalkulator-raty-kredytu-hipotecznego/">Otwórz kalkulator ${arrow}</a></div>
<div class="phone"><div class="scr"><small>Rata miesięczna</small><b>${pln(exFrom)}</b><div class="bar"><i style="width:62%"></i><i style="width:38%"></i></div><div class="row"><span>Kapitał</span><b>62%</b></div><div class="row"><span>Odsetki</span><b>38%</b></div></div></div></article></div></section>

<section class="dark talk"><div class="dk-in"><div class="sh"><div><p class="eyebrow lt">krótkie wskazówki</p><h2>O kredytach normalnym językiem.</h2><p class="sh-p">Tematy, o które klienci pytają najczęściej przed refinansowaniem: kiedy ma sens, ile kosztuje i czym różni się od renegocjacji.</p></div><a class="btn ghost lt" href="/poradnik/">Zobacz poradnik</a></div>
<div class="tiles">${tiles.map(([a, b, c]) => `<a href="/poradnik/"><strong>${a}</strong><em>${b}</em><span>${c}</span></a>`).join("")}</div></div></section>
${shownReviews.length ? `<section class="blk">${sec("opinie klientów", "Co mówią osoby, które przeszły ten proces")}<div class="notes">${shownReviews.map((r) => `<figure><blockquote>${esc(r.text)}</blockquote><figcaption>— ${esc(r.author)}${r.city ? `, ${esc(r.city)}` : ""}</figcaption></figure>`).join("")}</div></section>` : ""}

<section class="blk">${sec("trójmiasto i online", "Zacznij od rozmowy, nie od wniosku.")}<p class="sec-p">Nie musisz mieć przygotowanych dokumentów ani znać wszystkich odpowiedzi. Wybierz wygodną formę pierwszego kontaktu — a ustalimy, co warto sprawdzić w Twojej sytuacji.</p>
<div class="calc2 two">
<article class="cc dk"><div class="cc-t"><span class="pill">01</span><h3>Formularz kontaktowy</h3><p>Zostaw imię i telefon. Dzięki temu wrócę do Ciebie przygotowany do rozmowy.</p><a class="btn gold" href="#kontakt">Wypełnij formularz ${arrow}</a></div><div class="phone"><div class="scr"><small>Formularz</small><b>Imię i telefon</b><div class="row"><span>Imię</span><b>…</b></div><div class="row"><span>Telefon</span><b>…</b></div><span class="chip">Zajmie 1 minutę</span></div></div></article>
<article class="cc"><div class="cc-t"><span class="pill">02</span><h3>Rozmowa telefoniczna</h3><p>Wybierz dogodny termin krótkiej, bezpłatnej rozmowy. Spokojnie omówimy Twoją sytuację i ustalimy, od czego zacząć.</p><a class="btn gold" href="${adam.phone ? "tel:" + adam.phone.replace(/\s/g, "") : "#kontakt"}">Umów rozmowę ${arrow}</a></div><div class="phone"><div class="scr"><small>Rozmowa</small><b>30 minut</b><div class="row"><span>Forma</span><b>telefon</b></div><div class="row"><span>Koszt</span><b>0 zł</b></div><span class="chip">Bez zobowiązań</span></div></div></article></div></section>

<section class="blk">${sec("poradnik", "Wiedza, która oszczędza pieniądze i nerwy", `<a class="btn ghost" href="/poradnik/">Przejdź do poradnika ${arrow}</a>`)}
<div class="g3">${guides.map(([u, t, d], k) => `<a class="gc" href="${u}"><div class="gc-i"><img src="/img/${["wnetrze-proste", "kuchnia-salon", "salon-jasny"][k]}.webp" alt="" loading="lazy"><span>Kredyt hipoteczny</span></div><div class="gc-b"><h3>${t}</h3><p>${d}</p><small>Poradnik · 3 min czytania</small></div></a>`).join("")}</div></section>
${faq(faqItems, "O to pytają najczęściej")}
${contact({ topic: "Refinansowanie kredytu hipotecznego", heading: "Zacznijmy od rozmowy, która nic Cię nie kosztuje", lead: "Zostaw imię i telefon — oddzwonię, poznam Twoją sytuację i wyjaśnię kolejne kroki. Nie podawaj teraz danych o kredycie.", source: "landing refinansowanie", button: "Porozmawiaj z Adamem o refinansowaniu" })}`,
};

// ───────────────────────── Oferta ─────────────────────────
const offerIndex = {
  path: "/oferta/",
  title: "Oferta — refinansowanie kredytu hipotecznego | Adam",
  description: "W czym pomagam: refinansowanie kredytu hipotecznego i renegocjacja warunków w obecnym banku.",
  nav: "/oferta/",
  crumbs: [["/oferta/", "Oferta"]],
  html: () => `${crumbs(offerIndex.crumbs)}
${intro("oferta", "W czym mogę Ci pomóc", "Skupiam się na jednym: sprawdzeniu, czy Twój kredyt hipoteczny można spłacać taniej.")}
<section class="svc"><div class="svc-g two"><a class="svc-c big" href="/oferta/refinansowanie-kredytu-hipotecznego/"><span class="lp-ico">${ICONS.home}</span><h3>Refinansowanie kredytu hipotecznego</h3><p>Przeniesienie kredytu do banku z lepszymi warunkami. Policzymy, czy różnica w racie i kosztach naprawdę się opłaca.</p><i>Dowiedz się więcej →</i></a>
<article id="renegocjacja" class="svc-c"><span class="lp-ico">${ICONS.phone}</span><h3>Renegocjacja warunków</h3><p>Czasem wystarczy rozmowa z obecnym bankiem — o marży, oprocentowaniu lub innych warunkach. Pomogę ocenić, czy to dobra droga, i porównać ją ze zmianą banku.</p></article></div></section>
${contact({ topic: "Refinansowanie kredytu hipotecznego", heading: "Porozmawiajmy o Twoim kredycie.", source: "oferta" })}`,
};
const offerRefi = {
  path: "/oferta/refinansowanie-kredytu-hipotecznego/",
  title: "Refinansowanie kredytu hipotecznego — Trójmiasto | Adam",
  description: "Na czym polega refinansowanie kredytu hipotecznego, kiedy się opłaca i jak wygląda współpraca z Adamem. Bezpłatna rozmowa.",
  nav: "/oferta/",
  crumbs: [["/oferta/", "Oferta"], ["/oferta/refinansowanie-kredytu-hipotecznego/", "Refinansowanie"]],
  html: () => `${crumbs(offerRefi.crumbs)}
${intro("oferta", "Refinansowanie kredytu hipotecznego", "Spłacasz kredyt i chcesz sprawdzić, czy da się to robić taniej? Zacznijmy od rozmowy.")}
<section class="prose"><h2>Na czym to polega</h2><p>Refinansowanie to spłata obecnego kredytu środkami z nowego, zaciągniętego na lepszych warunkach — zwykle w innym banku. Celem jest niższa rata, niższy łączny koszt albo bezpieczniejsze warunki spłaty.</p>
<h2>Kiedy warto to sprawdzić</h2><p>Gdy od uruchomienia kredytu minęło kilka miesięcy, zostało jeszcze sporo kapitału do spłaty, a Twoja marża lub oprocentowanie wyraźnie różnią się od tego, co banki proponują dziś. Pomaga też stabilna sytuacja zawodowa i dochodowa.</p>
<h2>Ile to kosztuje</h2><p>Moja pomoc jest bezpłatna. W niektórych przypadkach potrzebna jest osobna wycena nieruchomości (orientacyjnie ok. 800 zł, płatna osobie wykonującej wycenę). Dokładny koszt potwierdzamy indywidualnie.</p>
<h2>Uczciwie</h2><p>Refinansowanie nie zawsze się opłaca. Jeśli po policzeniu okaże się, że zmiana nie ma sensu — powiem Ci to wprost. Decyzję kredytową zawsze podejmuje bank.</p></section>
${related([["/kalkulator-refinansowania-kredytu/", "Kalkulator refinansowania", "Zobacz orientacyjną różnicę w racie."], ["/poradnik/koszty-zmiany-kredytu-hipotecznego/", "Koszty zmiany kredytu", "O czym pamiętać przed decyzją."], ["/o-mnie/", "O mnie", "Kim jestem i jak pracuję."]])}
${contact({ topic: "Refinansowanie kredytu hipotecznego", heading: "Sprawdźmy Twój kredyt.", source: "oferta refinansowanie" })}`,
};

// ───────────────────────── O mnie ─────────────────────────
const aboutPage = {
  path: "/o-mnie/",
  title: "O mnie — Adam, refinansowanie kredytu w Trójmieście",
  description: "Kim jest Adam i jak pracuje: pięć lat doświadczenia w pracy z klientami w Trójmieście, jedna osoba do kontaktu od początku do końca.",
  nav: "/o-mnie/",
  crumbs: [["/o-mnie/", "O mnie"]],
  html: () => `${crumbs(aboutPage.crumbs)}
<section class="about">${img("adam-portret", "Adam — agent nieruchomości", "arch", false)}
<div><p class="lbl">o mnie</p><h1 class="h2">Poznajmy się.</h1>
<p>Od pięciu lat pracuję w sprzedaży i z klientami w Trójmieście. Zajmuję się nieruchomościami, a dziś pomagam osobom, które spłacają kredyt hipoteczny, sprawdzić, czy da się go poprawić.</p>
<p>Zależy mi na tym, żeby dobrze zrozumieć Twoją sytuację i uczciwie powiedzieć, co jest możliwe — także wtedy, gdy zmiana nie ma sensu. Jedna osoba do kontaktu od pierwszej rozmowy do końca.</p></div></section>
${contact({ topic: "Chcę omówić swoją sytuację", heading: "Porozmawiajmy.", source: "o mnie" })}`,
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
  title: "Poradnik kredytowy: refinansowanie, rata i koszty | Adam",
  description: "Konkretne odpowiedzi o refinansowaniu kredytu hipotecznego, racie, oprocentowaniu i kosztach zmiany. Bez żargonu, z liczbami.",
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
    html: () => `<section class="ah"><div><a class="back" href="/poradnik/">← Wróć do poradnika</a><p class="meta"><span>${x.tag}</span><span>Autor: Adam</span><span>${minutes(x)} min czytania</span></p><h1>${x.title}</h1><p class="lead">${x.lead}</p></div><img src="/img/${x.img}.webp" alt=""></section>
<section class="art"><nav class="toc" aria-label="Spis treści"><p>spis treści</p>${toc.map(([id, t]) => `<a href="#${id}">${t}</a>`).join("")}</nav><article class="prose2">${html}<p class="art-cta"><a class="btn gold" href="#kontakt">Umów bezpłatną konsultację</a><a class="btn ghost" href="/kalkulator-refinansowania-kredytu/">Kalkulator refinansowania</a></p></article></section>
<section class="blk">${sec("czytaj dalej", "Zobacz też")}<div class="g3">${articles.filter((y) => y.slug !== x.slug).slice(0, 3).map(card).join("")}</div></section>
${contact({ topic: "Refinansowanie kredytu hipotecznego", heading: "Chcesz to przeliczyć dla swojego kredytu?", source: "poradnik" })}`,
  };
  return p;
});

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

const kalkulatory = {
  path: "/kalkulatory/",
  title: "Kalkulatory kredytu hipotecznego — rata, zdolność, refinansowanie",
  description: "Bezpłatne kalkulatory: rata kredytu hipotecznego, orientacyjna zdolność kredytowa i symulacja refinansowania. Wyniki od razu, bez podawania telefonu.",
  nav: "/kalkulatory/",
  crumbs: [["/kalkulatory/", "Kalkulatory"]],
  html: () => `${calcHero("kalkulatory", "Policz, zanim podejmiesz decyzję", "Proste narzędzia do pierwszych wyliczeń. Wynik zobaczysz od razu — bez zostawiania danych kontaktowych.")}
<section class="blk calcs-idx"><div class="g3">${[
    ["/kalkulator-refinansowania-kredytu/", "Kalkulator refinansowania", "Zobacz, czy zmiana warunków naprawdę się opłaca. Porównaj ratę i różnicę w kosztach.", ICONS.trend],
    ["/kalkulator-raty-kredytu-hipotecznego/", "Kalkulator raty kredytu", "Raty równe i malejące, suma odsetek, harmonogram roczny.", ICONS.calc],
    ["/kalkulator-zdolnosci-kredytowej/", "Kalkulator zdolności kredytowej", "Orientacyjny zakres kwoty kredytu przy Twoich dochodach i kosztach.", ICONS.coins],
  ].map(([u, t, d, i]) => `<a class="cic" href="${u}"><span class="gi">${i}</span><h3>${t}</h3><p>${d}</p><i>Otwórz kalkulator ${arrow}</i></a>`).join("")}</div></section>
${contact({ topic: "Refinansowanie kredytu hipotecznego", heading: "Wolisz porozmawiać?", source: "kalkulatory" })}`,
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
  title: "Polityka prywatności | Adam — agent nieruchomości",
  description: "Informacje o przetwarzaniu danych osobowych przekazanych przez formularz kontaktowy.",
  noindex: true,
  html: () => `${intro("informacje", "Polityka prywatności", "Jak przetwarzamy dane z formularza kontaktowego.")}
<section class="prose"><h2>Administrator</h2><p>Administratorem danych jest Adam — agent nieruchomości${adam.company ? `, ${esc(adam.company)}` : ""}.${adam.email ? ` Kontakt: ${esc(adam.email)}.` : ""}</p>
<h2>Jakie dane i w jakim celu</h2><p>Imię, numer telefonu, opcjonalnie e-mail i treść wiadomości — wyłącznie w celu kontaktu w sprawie Twojego zapytania (art. 6 ust. 1 lit. a i f RODO). Dane są przechowywane w systemie CRM obsługującym zgłoszenia.</p>
<h2>Przekazanie danych</h2><p>Dane nie są przekazywane osobom trzecim bez Twojej zgody.</p>
<h2>Twoje prawa</h2><p>Masz prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, wycofania zgody w dowolnym momencie oraz wniesienia skargi do Prezesa UODO.</p>
<h2>Kalkulatory</h2><p>Dane wpisywane do kalkulatorów nie są nigdzie wysyłane — obliczenia wykonują się w Twojej przeglądarce.</p></section>`,
};

export const notFound = {
  path: "/404.html",
  title: "Nie znaleziono strony | Adam — agent nieruchomości",
  description: "Strona nie istnieje.",
  noindex: true,
  html: () => `${intro("404", "Tej strony nie ma", "Mogła zostać przeniesiona albo oferta jest już nieaktualna.")}<section class="cta"><a class="btn" href="/">Strona główna</a> <a class="btn o" href="/kalkulatory/">Kalkulatory</a></section>`,
};

export const pages = [home, offerIndex, offerRefi, aboutPage, guideIndex, ...articlePages, kalkulatory, kRata, kZdolnosc, kRefi, polityka];

export const render = (p) => page(p, p.html());
