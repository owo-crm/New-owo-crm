// Wielokrokowy formularz w oknie „Wybierz cel kontaktu”: karty celu → kroki z paskiem postępu → podziękowanie.
// Wysyła zgłoszenie na ten sam endpoint co krótki formularz (form.lead[data-endpoint]); dane kredytu trafiają do custom_fields.
import { refinanceScenarios } from "./calc.mjs?v=667fde28b4";

const DRAFT = "adam_wizard_v1";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const num = (v) => Number(String(v ?? "").replace(/\s/g, "").replace(",", "."));
const fmt = (v) => { const d = String(v).replace(/[^\d]/g, ""); return d.replace(/\B(?=(\d{3})+(?!\d))/g, " "); };
const zl = (v) => new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 0 }).format(Math.round(v)) + " zł";

const BANKS = ["PKO Bank Polski", "mBank", "ING Bank Śląski", "Santander Bank Polska", "Pekao S.A.", "Bank Millennium", "BNP Paribas", "Credit Agricole", "Alior Bank", "Inny bank"];
const CITIES = ["Gdańsk", "Gdynia", "Sopot", "Inne miasto Trójmiasta", "Poza Trójmiastem"];

const FLOWS = {
  refi: {
    topic: "Refinansowanie kredytu hipotecznego",
    steps: [
      { title: "Obecny kredyt", sub: "Zacznijmy od kwoty, która została Ci do spłaty.", fields: [
        { n: "balance", l: "Pozostały kapitał do spłaty", t: "money", ph: "np. 380 000", req: 1, min: 10000, max: 20000000 },
        { n: "payment", l: "Obecna rata miesięczna (opcjonalnie)", t: "money", ph: "np. 2 950", hint: "Z harmonogramu lub z ostatniego wyciągu." },
      ] },
      { title: "Warunki i okres", sub: "Dzięki temu policzę, ile realnie możesz zyskać.", fields: [
        { n: "rate", l: "Obecne oprocentowanie", t: "pct", ph: "np. 7,2", req: 1, min: 0.1, max: 30 },
        { n: "months", l: "Pozostały okres spłaty", t: "years", ph: "np. 22", req: 1, min: 1, max: 50, hint: "W latach — wystarczy przybliżona wartość." },
        { n: "ratetype", l: "Rodzaj oprocentowania", t: "pills", opts: ["Zmienne", "Stałe", "Nie wiem"], req: 1 },
        { n: "goal", l: "Na czym Ci zależy?", t: "select", opts: ["Obniżyć ratę i zachować okres", "Skrócić okres spłaty", "Zmniejszyć całkowity koszt kredytu", "Przejść ze zmiennego na stałe oprocentowanie", "Nie wiem — chcę się zorientować"], req: 1 },
        { n: "extra", l: "Chcę dobrać dodatkowe środki w ramach refinansowania", t: "check", rr: 1 },
        { n: "extra_amount", l: "Ile dodatkowych środków? (maks. 30% wartości nieruchomości)", t: "money", ph: "np. 50 000", min: 1000, max: 5000000, showIf: (d) => d.extra === "1", req: 1 },
      ], estimate: true },
      { title: "Nieruchomość i bank", sub: "Wartość mieszkania i bank wpływają na dostępne oferty.", fields: [
        { n: "value", l: "Szacunkowa wartość nieruchomości", t: "money", ph: "np. 650 000", req: 1, min: 50000, max: 50000000 },
        { n: "city", l: "Gdzie jest nieruchomość?", t: "select", opts: CITIES, req: 1 },
        { n: "bank", l: "Obecny bank kredytu", t: "select", opts: BANKS, req: 1 },
      ] },
      { title: "Kredytobiorcy", sub: "Kilka informacji o osobach i dochodach — bez dokumentów.", dyn: (d) => {
        const cnt = d.borrowers === "3 lub więcej" ? 3 : d.borrowers === "2 osoby" ? 2 : d.borrowers ? 1 : 0;
        const f = [{ n: "borrowers", l: "Ilu jest kredytobiorców?", t: "pills", opts: ["1 osoba", "2 osoby", "3 lub więcej"], req: 1, rr: 1 }];
        for (let i = 1; i <= cnt; i++) f.push(
          { n: `age${i}`, l: `Kredytobiorca ${i}: wiek`, t: "years", ph: "np. 38", req: 1, min: 18, max: 85, half: 1 },
          { n: `income${i}`, l: `Kredytobiorca ${i}: główne źródło dochodu`, t: "select", opts: ["Umowa o pracę", "Działalność gospodarcza (B2B)", "Umowa o pracę i działalność", "Emerytura lub renta", "Inne"], req: 1, half: 1 });
        if (cnt) f.push({ n: "other", l: "Czy macie inne kredyty, raty lub limity?", t: "pills", opts: ["Nie", "Tak, kredyt ratalny", "Tak, karta lub limit", "Kilka zobowiązań"], req: 1 });
        return f;
      } },
      { title: "Jak się z Tobą skontaktować?", sub: "Oddzwonię i omówimy wyniki. Konsultacja jest bezpłatna.", contact: true },
    ],
  },
  sale: {
    topic: "Sprzedaż mieszkania",
    steps: [
      { title: "Twoja nieruchomość", sub: "Zacznijmy od podstaw — co i gdzie chcesz sprzedać.", fields: [
        { n: "ptype", l: "Rodzaj nieruchomości", t: "pills", opts: ["Mieszkanie", "Dom", "Działka", "Inna"], req: 1 },
        { n: "city", l: "Gdzie jest nieruchomość?", t: "select", opts: CITIES, req: 1 },
        { n: "district", l: "Dzielnica lub ulica (opcjonalnie)", t: "text", ph: "np. Gdańsk Przymorze" },
        { n: "area", l: "Powierzchnia w m² (opcjonalnie)", t: "text", ph: "np. 54" },
      ] },
      { title: "Plan sprzedaży", sub: "Dzięki temu przygotuję się do rozmowy.", fields: [
        { n: "price", l: "Oczekiwana cena (opcjonalnie)", t: "money", ph: "np. 650 000", min: 10000, max: 50000000 },
        { n: "mortgage", l: "Czy nieruchomość jest obciążona kredytem hipotecznym?", t: "pills", opts: ["Tak", "Nie", "Nie wiem"], req: 1 },
        { n: "timing", l: "Kiedy chcesz sprzedać?", t: "select", opts: ["Jak najszybciej", "W ciągu 1–3 miesięcy", "W ciągu 3–6 miesięcy", "Na razie chcę poznać wycenę"], req: 1 },
        { n: "note", l: "Dodatkowe informacje (opcjonalnie)", t: "text", ph: "Stan, piętro, parking, szczególne okoliczności" },
      ] },
      { title: "Jak się z Tobą skontaktować?", sub: "Oddzwonię i omówimy sprzedaż. Rozmowa jest bezpłatna.", contact: true },
    ],
  },
};const CARDS = [
  { k: "refi", kick: "Masz już kredyt hipoteczny", title: "Refinansowanie kredytu hipotecznego", text: "Sprawdzę, czy zmiana banku rzeczywiście poprawi Twoją sytuację — z uwzględnieniem raty, kosztów i całego okresu kredytowania.", ico: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>' },
  { k: "sale", kick: "Chcę sprzedać nieruchomość", title: "Sprzedaż mieszkania", text: "Opowiedz o nieruchomości i planach — przygotuję się do rozmowy i omówimy kolejne kroki sprzedaży.", ico: '<path d="M4 8l8-5 8 5v12H4z"/><path d="M4 8h16M9 13h6"/><circle cx="12" cy="16" r="0.6"/>' },
];

export function initWizard(dlg) {
  if (!dlg) return null;
  const body = dlg.querySelector("[data-goal-body]");
  const state = { view: "choose", flow: null, step: 0, data: {}, sent: false };

  const save = () => { try { sessionStorage.setItem(DRAFT, JSON.stringify({ flow: state.flow, step: state.step, data: state.data })); } catch {} };
  const clear = () => { try { sessionStorage.removeItem(DRAFT); } catch {} };
  const load = () => { try { return JSON.parse(sessionStorage.getItem(DRAFT) || "null"); } catch { return null; } };
  const track = (e, d = {}) => (window.owoTrack ? window.owoTrack(e, d) : (window.dataLayer = window.dataLayer || []).push({ event: e, ...d }));

  const steps = () => FLOWS[state.flow].steps;
  const dirty = () => state.view === "step" && Object.keys(state.data).some((k) => state.data[k]);

  function fieldHtml(f) {
    const v = state.data[f.n] ?? "";
    const id = `w-${f.n}`;
    const hint = f.hint ? `<small>${esc(f.hint)}</small>` : "";
    const req = f.req ? "*" : "";
    if (f.t === "pills") return `<fieldset class="w-f w-pills${f.half ? " w-half" : ""}" data-f="${f.n}"><legend>${esc(f.l)}${req}</legend><div>${f.opts.map((o) => `<label><input type="radio" name="${f.n}" value="${esc(o)}"${v === o ? " checked" : ""}${f.rr ? " data-rr" : ""}><span>${esc(o)}</span></label>`).join("")}</div>${hint}<em class="w-err" role="alert"></em></fieldset>`;
    if (f.t === "check") return `<label class="w-chk" data-f="${f.n}"><input type="checkbox" name="${f.n}"${v === "1" ? " checked" : ""}${f.rr ? " data-rr" : ""}><span>${esc(f.l)}</span></label>`;
    if (f.t === "select") return `<div class="w-f${f.half ? " w-half" : ""}" data-f="${f.n}"><label for="${id}">${esc(f.l)}${req}</label><select id="${id}" name="${f.n}"><option value="">Wybierz z listy</option>${f.opts.map((o) => `<option${v === o ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>${hint}<em class="w-err" role="alert"></em></div>`;
    const suffix = { money: "zł", pct: "%", years: "lat" }[f.t];
    const mode = f.t === "money" ? "numeric" : f.t === "pct" || f.t === "years" ? "decimal" : f.t === "tel" ? "tel" : "text";
    const type = f.t === "email" ? "email" : f.t === "tel" ? "tel" : "text";
    return `<div class="w-f${f.half ? " w-half" : ""}" data-f="${f.n}"><label for="${id}">${esc(f.l)}${req}</label><div class="w-in"><input id="${id}" name="${f.n}" type="${type}" inputmode="${mode}" placeholder="${esc(f.ph || "")}" value="${esc(v)}" autocomplete="${f.ac || "off"}" data-t="${f.t}">${suffix ? `<b>${suffix}</b>` : ""}</div>${hint}<em class="w-err" role="alert"></em></div>`;
  }

  const CONTACT = [
    { n: "name", l: "Imię", t: "text", req: 1, ac: "given-name", ph: "Twoje imię" },
    { n: "phone", l: "Numer telefonu", t: "tel", req: 1, ac: "tel", ph: "np. 500 600 700" },
    { n: "email", l: "E-mail (opcjonalnie)", t: "email", ac: "email", ph: "np. imie@poczta.pl" },
    { n: "mode", l: "Jak wolisz prowadzić rozmowę?", t: "pills", opts: ["Telefon", "Wideorozmowa", "Spotkanie w Trójmieście", "Mail / wiadomość"] },
    { n: "when", l: "Kiedy najlepiej zadzwonić?", t: "pills", opts: ["Rano (8–12)", "Popołudniu (12–17)", "Wieczorem (17–20)", "Obojętnie"] },
    { n: "source", l: "Skąd o mnie wiesz?", t: "select", opts: ["Google", "Facebook / Instagram", "Polecenie znajomych", "Kalkulator na stronie", "Inne"] },
    { n: "extra_info", l: "Informacje dodatkowe (opcjonalnie)", t: "text", ph: "Jeśli jest coś ważnego, napisz tutaj" },
  ];
  const fieldsOf = (st) => (st.contact ? CONTACT : st.dyn ? st.dyn(state.data) : st.fields).filter((f) => !f.showIf || f.showIf(state.data));

  const shell = (inner) => `<div class="w-top"><button class="goal-x" type="button" data-w="close" aria-label="Zamknij">×</button></div>${inner}`;

  function renderChoose() {
    state.view = "choose";
    body.innerHTML = shell(`<p class="eyebrow">Formularz kontaktowy</p><h2 id="goal-t">Wybierz cel kontaktu</h2><p class="w-lead">Każdy formularz ma zakres dopasowany do rodzaju sprawy.</p>
<div class="w-cards">${CARDS.map((c, i) => `<button type="button" class="w-card" data-w="pick" data-k="${c.k}"><span class="w-num">${String(i + 1).padStart(2, "0")}</span><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${c.ico}</svg><small>${esc(c.kick)}</small><strong>${esc(c.title)}</strong><span class="w-txt">${esc(c.text)}</span><span class="w-open">Otwórz formularz →</span></button>`).join("")}</div>`);
  }

  function estimateHtml() {
    const r = refinanceScenarios({ balance: num(state.data.balance), ratePct: num(state.data.rate), months: Math.round(num(state.data.months) * 12), currentPayment: state.data.payment ? num(state.data.payment) : undefined });
    if (!r || !r.scenarios.length) return "";
    const s = r.scenarios[1] || r.scenarios[0];
    const pct = (x) => String(x).replace(".", ",");
    return `<div class="w-est" aria-live="polite"><b>Orientacyjnie</b><p>Przy obniżce oprocentowania do <strong>${pct(s.rate)}%</strong> rata spadłaby z ${zl(r.current)} do <strong>${zl(s.payment)}</strong> — około <strong>${zl(Math.max(0, s.monthly))}</strong> miesięcznie mniej. To przykład, nie oferta: dokładne wyliczenie zrobimy na rozmowie.</p></div>`;
  }

  function renderStep() {
    state.view = "step";
    const list = steps(), st = list[state.step], total = list.length;
    const fields = fieldsOf(st);
    const last = state.step === total - 1;
    const pct = Math.round(((state.step + 1) / total) * 100);
    body.innerHTML = shell(`<div class="w-head"><span class="w-badge">${String(state.step + 1).padStart(2, "0")}</span><h2 id="goal-t">${esc(st.title)}</h2><p class="w-lead">${esc(st.sub)}</p>
<p class="w-prog"><span>Krok ${state.step + 1} z ${total}</span></p><div class="w-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${state.step + 1}"><i style="width:${pct}%"></i></div></div>
<form class="w-form" novalidate><div class="w-grid">${fields.map(fieldHtml).join("")}</div>${st.estimate ? `<div data-w-est>${estimateHtml()}</div>` : ""}
${last ? `<label class="w-cs"><input type="checkbox" name="consent"${state.data.consent ? " checked" : ""}><span>Wyrażam zgodę na kontakt telefoniczny lub mailowy w sprawie mojego zapytania i na przetwarzanie podanych danych w tym celu. Szczegóły w <a href="/polityka-prywatnosci/" target="_blank" rel="noopener">polityce prywatności</a>.</span></label><em class="w-err w-cerr" role="alert"></em><input name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">` : ""}
<p class="w-msg" role="status" aria-live="polite"></p>
<div class="w-nav">${state.step > 0 ? '<button type="button" class="btn ghost" data-w="back">Wstecz</button>' : '<button type="button" class="btn ghost" data-w="home">Zmień cel</button>'}<button type="submit" class="btn gold">${last ? "Wyślij zgłoszenie" : "Następny krok →"}</button></div></form>`);
    const first = body.querySelector("input:not([type=radio]):not([type=checkbox]):not(.hp), select");
    if (first && (!document.activeElement || document.activeElement === document.body || !body.contains(document.activeElement))) first.focus({ preventScroll: true });
  }

  function readStep() {
    const f = body.querySelector(".w-form");
    for (const el of f.elements) {
      if (!el.name || el.name === "website") continue;
      if (el.type === "radio") { if (el.checked) state.data[el.name] = el.value; }
      else if (el.type === "checkbox") state.data[el.name] = el.checked ? "1" : "";
      else state.data[el.name] = el.value.trim();
    }
  }

  function validate() {
    const st = steps()[state.step];
    const fields = fieldsOf(st);
    let ok = true, firstBad = null;
    for (const f of fields) {
      if (f.t === "check") continue;
      const box = body.querySelector(`[data-f="${f.n}"]`), err = box.querySelector(".w-err");
      const v = String(state.data[f.n] || "");
      let m = "";
      if (f.req && !v) m = f.t === "pills" || f.t === "select" ? "Wybierz jedną z opcji." : "To pole jest wymagane.";
      else if (v && ["money", "pct", "years"].includes(f.t)) {
        const x = num(v);
        if (!Number.isFinite(x) || x <= 0) m = "Podaj liczbę większą od zera.";
        else if (f.min != null && x < f.min) m = `Wartość wydaje się zbyt niska (min. ${fmt(f.min)}).`;
        else if (f.max != null && x > f.max) m = `Wartość wydaje się zbyt wysoka (max. ${fmt(f.max)}).`;
      } else if (f.n === "phone" && v.replace(/\D/g, "").length < 9) m = "Podaj poprawny numer telefonu.";
      else if (f.n === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) m = "Sprawdź adres e-mail.";
      box.classList.toggle("bad", Boolean(m)); err.textContent = m;
      if (m) { ok = false; firstBad ||= box; }
    }
    if (st.contact && !state.data.consent) { body.querySelector(".w-cerr").textContent = "Zaznacz zgodę, aby wysłać zgłoszenie."; ok = false; firstBad ||= body.querySelector(".w-cs"); }
    else if (st.contact) body.querySelector(".w-cerr").textContent = "";
    if (firstBad) (firstBad.querySelector("input,select") || firstBad).focus?.({ preventScroll: false });
    return ok;
  }

  function summary() {
    const d = state.data, L = [];
    const add = (k, v) => v && L.push(`${k}: ${v}`);
    if (state.flow === "sale") { add("Rodzaj", d.ptype); add("Lokalizacja", d.city); add("Dzielnica / ulica", d.district); add("Powierzchnia", d.area && `${d.area} m²`); add("Oczekiwana cena", d.price && zl(num(d.price))); add("Kredyt hipoteczny", d.mortgage); add("Termin sprzedaży", d.timing); add("Dodatkowe informacje", d.note); }
    else {
      add("Kapitał do spłaty", d.balance && zl(num(d.balance))); add("Rata", d.payment && zl(num(d.payment)));
      add("Cel", d.goal); add("Dodatkowe środki", d.extra === "1" ? zl(num(d.extra_amount)) : ""); add("Oprocentowanie", d.rate && `${d.rate}% (${(d.ratetype || "").toLowerCase()})`); add("Pozostały okres", d.months && `${d.months} lat`);
      add("Wartość nieruchomości", d.value && zl(num(d.value))); add("Lokalizacja", d.city); add("Obecny bank", d.bank);
      add("Kredytobiorcy", d.borrowers); for (let i = 1; i <= 3; i++) if (d[`age${i}`]) add(`Kredytobiorca ${i}`, `${d[`age${i}`]} lat, ${d[`income${i}`] || "—"}`); add("Inne zobowiązania", d.other);
    }
    add("Forma rozmowy", d.mode); add("Preferowana pora", d.when); add("Skąd wie o Adamie", d.source); add("Dodatkowe informacje", d.extra_info);
    return L;
  }

  async function submit() {
    const btn = body.querySelector("button[type=submit]"), msg = body.querySelector(".w-msg"), label = btn.textContent;
    const honey = body.querySelector("input[name=website]")?.value || "";
    const endpoint = dlg.dataset.endpoint;
    if (!endpoint) { msg.className = "w-msg err"; msg.textContent = "Formularz jest w przygotowaniu — spróbuj później."; return; }
    btn.disabled = true; btn.textContent = "Wysyłanie…";
    const d = state.data, topic = FLOWS[state.flow].topic, lines = summary();
    let utm = {}; try { utm = JSON.parse(sessionStorage.getItem("adam_utm") || "{}"); } catch {}
    const custom = { temat: topic, zrodlo: "strona Adama — formularz wielokrokowy", strona_wejscia: utm.landing };
    const digits = (x) => (x ? String(x).replace(/\s/g, "") : x);
    for (const [k, v] of Object.entries({ kapital: digits(d.balance), rata: digits(d.payment), oprocentowanie: d.rate, typ_oprocentowania: d.ratetype, okres_lat: d.months, wartosc_nieruchomosci: digits(d.value || d.price), rodzaj_nieruchomosci: d.ptype, termin_sprzedazy: d.timing, miasto: d.city, bank: d.bank, cel: d.goal, dodatkowe_srodki: d.extra === "1" ? digits(d.extra_amount) : undefined, kredytobiorcy: d.borrowers, kredytobiorca_1: d.age1 && `${d.age1} lat, ${d.income1}`, kredytobiorca_2: d.age2 && `${d.age2} lat, ${d.income2}`, kredytobiorca_3: d.age3 && `${d.age3} lat, ${d.income3}`, inne_zobowiazania: d.other, forma_rozmowy: d.mode, zrodlo_wiedzy: d.source, sytuacja: d.situation, kontakt_pora: d.when })) if (v) custom[k] = v;
    const payload = { name: d.name, phone: d.phone, email: d.email || undefined, website: honey,
      message: [`Temat: ${topic}`, ...lines].join("\n"), topic, consent: true, page_url: location.href, referrer: document.referrer || undefined,
      submission_id: crypto.randomUUID?.(), custom_fields: custom, utm: Object.fromEntries(Object.entries(utm).filter(([k]) => k.startsWith("utm_"))) };
    try {
      const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error(String(res.status));
      track("lead_form_submit", { source: "wizard", topic }); clear(); state.sent = true; renderDone();
    } catch {
      btn.disabled = false; btn.textContent = label; msg.className = "w-msg err"; msg.textContent = "Nie udało się wysłać. Sprawdź połączenie i spróbuj ponownie.";
    }
  }

  function renderDone() {
    state.view = "done";
    const lines = summary();
    body.innerHTML = shell(`<div class="w-done"><span class="w-check" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><h2 id="goal-t">Dziękuję, zgłoszenie dotarło.</h2><p class="w-lead">Odezwę się najszybciej, jak to możliwe — zwykle w ciągu jednego dnia roboczego.</p>
${lines.length ? `<div class="w-sum"><b>Co przekazałeś</b><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul></div>` : ""}
<ol class="w-next"><li><b>1.</b> Zapoznam się z Twoją sytuacją.</li><li><b>2.</b> Zadzwonię i omówimy możliwe scenariusze.</li><li><b>3.</b> Dostaniesz konkretną rekomendację — bez zobowiązań.</li></ol>
<button type="button" class="btn gold" data-w="finish">Zamknij</button></div>`);
  }

  function askClose() {
    if (!dirty()) return dlg.close();
    const ov = document.createElement("div");
    ov.className = "w-confirm"; ov.setAttribute("role", "alertdialog");
    ov.innerHTML = `<div><h3>Zamknąć formularz?</h3><p>Dane wpisane w formularzu zostaną wyczyszczone i nie zostaną wysłane.</p><div class="w-nav"><button type="button" class="btn ghost" data-w="stay">Wróć do formularza</button><button type="button" class="btn gold" data-w="discard">Zamknij i wyczyść</button></div></div>`;
    dlg.appendChild(ov); ov.querySelector("[data-w=stay]").focus();
  }

  function open(resume) {
    state.sent = false;
    const d = resume ? load() : null;
    if (d && FLOWS[d.flow]) { Object.assign(state, { flow: d.flow, step: d.step, data: d.data }); renderStep(); }
    else { Object.assign(state, { flow: null, step: 0, data: {} }); renderChoose(); }
    if (!dlg.open) dlg.showModal();
    track("goal_dialog_open");
  }

  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) return askClose();
    const b = e.target.closest("[data-w]"); if (!b) return;
    const a = b.dataset.w;
    if (a === "pick") { state.flow = b.dataset.k; state.step = 0; state.data = {}; track("goal_select", { goal: state.flow }); save(); renderStep(); }
    else if (a === "home") { renderChoose(); }
    else if (a === "back") { readStep(); state.step -= 1; save(); renderStep(); }
    else if (a === "close") askClose();
    else if (a === "finish") dlg.close();
    else if (a === "stay") dlg.querySelector(".w-confirm")?.remove();
    else if (a === "discard") { dlg.querySelector(".w-confirm")?.remove(); clear(); state.data = {}; dlg.close(); }
  });
  dlg.addEventListener("cancel", (e) => { if (dirty()) { e.preventDefault(); if (!dlg.querySelector(".w-confirm")) askClose(); } });
  dlg.addEventListener("input", (e) => {
    const el = e.target;
    if (el.matches("input[data-t=money]")) { const s = el.selectionStart, before = el.value.length; el.value = fmt(el.value); const p = Math.max(0, (s || 0) + el.value.length - before); el.setSelectionRange?.(p, p); }
    if (el.matches("input[data-t=pct],input[data-t=years]")) el.value = el.value.replace(/[^\d.,]/g, "");
    const box = el.closest(".w-f"); if (box) { box.classList.remove("bad"); box.querySelector(".w-err").textContent = ""; }
    if (state.view === "step") { readStep(); save(); const slot = body.querySelector("[data-w-est]"); if (slot) slot.innerHTML = estimateHtml(); }
  });
  dlg.addEventListener("change", (e) => { if (state.view === "step" && e.target.matches("[data-rr]")) { readStep(); save(); const y = body.scrollTop; renderStep(); body.scrollTop = y; } });
  dlg.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!e.target.classList.contains("w-form")) return;
    readStep();
    if (!validate()) return;
    if (state.step < steps().length - 1) { state.step += 1; save(); track("goal_step", { goal: state.flow, step: state.step + 1 }); renderStep(); body.scrollTop = 0; dlg.scrollTop = 0; }
    else submit();
  });
  return { open, hasDraft: () => Boolean(load()) };
}
