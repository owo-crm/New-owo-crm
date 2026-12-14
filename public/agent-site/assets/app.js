// Formularz kontaktowy, kalkulatory i warstwa zdarzeń (dataLayer — bez identyfikatorów narzędzi).
import { schedule, capacity, refinanceScenarios, overpayment } from "./calc.mjs?v=7091919886";
import { initWizard } from "./wizard.mjs?v=7091919886";

window.dataLayer = window.dataLayer || [];
const track = (event, data = {}) => (window.owoTrack ? window.owoTrack(event, data) : window.dataLayer.push({ event, ...data }));

// UTM z pierwszego wejścia zapamiętujemy na czas sesji, żeby dotarły do CRM także z podstron.
const UTM_KEY = "adam_utm";
const params = new URLSearchParams(location.search);
const utmNow = Object.fromEntries([...params].filter(([k]) => k.startsWith("utm_")));
try { if (Object.keys(utmNow).length) sessionStorage.setItem(UTM_KEY, JSON.stringify({ ...utmNow, landing: location.pathname })); } catch {}
const utm = () => { try { return JSON.parse(sessionStorage.getItem(UTM_KEY) || "{}"); } catch { return {}; } };

// Okno „Wybierz cel kontaktu” + formularz wielokrokowy (wizard.mjs): otwiera się z przycisków konsultacji, gdy na stronie jest formularz kontaktowy.
const wizard = typeof HTMLDialogElement === "function" ? initWizard(document.getElementById("goal")) : null;
document.addEventListener("click", (e) => {
  const op = e.target.closest("[data-open=goal],a[href=\"#kontakt\"]");
  if (op && wizard) { e.preventDefault(); wizard.open(true); }
});
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-ev],[data-topic]");
  if (!el) return;
  if (el.dataset.ev) track(el.dataset.ev, { href: el.getAttribute("href") });
  if (el.dataset.topic) {
    const r = document.querySelector(`form.lead input[name=temat][value="${el.dataset.topic}"]`);
    if (r) r.checked = true;
  }
});

// Kliknięcia w e-mail i profile zewnętrzne (Otodom, Instagram, Mapy) oraz filtr miast w katalogu.
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (a) {
    const h = a.getAttribute("href") || "";
    if (h.startsWith("mailto:")) track("email_click", { href: h });
    else if (/^https?:/.test(h)) {
      let host = ""; try { host = new URL(h).hostname; } catch {}
      const net = /otodom\.pl$/.test(host) ? "otodom" : /instagram\.com$/.test(host) ? "instagram" : /(^|\.)(share\.google|google\.com|goo\.gl)$/.test(host) ? "maps" : "";
      if (net) track("social_click", { network: net, href: h });
    }
  }
  const f = e.target.closest("[data-city]");
  if (f && f.closest(".ofl-f")) track("catalog_filter", { city: f.dataset.city || "all" });
});

// ───── Formularz ─────
for (const form of document.querySelectorAll("form.lead")) {
  const msg = form.querySelector(".msg");
  let started = false;
  form.addEventListener("input", () => { if (!started) { started = true; track("lead_form_start", { source: form.dataset.source }); } });
  form.addEventListener("change", (e) => { if (e.target.value === "Refinansowanie kredytu hipotecznego") track("refinance_topic_select"); });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    msg.className = "msg"; msg.textContent = "";
    form.querySelectorAll(".fl").forEach((f) => f.classList.remove("bad"));
    const d = new FormData(form);
    const name = String(d.get("name") || "").trim(), phone = String(d.get("phone") || "").trim();
    const bad = (id, text) => { form.querySelector(id).closest(".fl")?.classList.add("bad"); form.querySelector(id).focus(); msg.className = "msg err"; msg.textContent = text; };
    if (!name) return bad("#f-name", "Podaj imię.");
    if (phone.replace(/\D/g, "").length < 9) return bad("#f-phone", "Podaj poprawny numer telefonu.");
    if (!d.get("consent")) { msg.className = "msg err"; msg.textContent = "Zaznacz zgodę na kontakt."; return; }
    if (!form.dataset.endpoint) { msg.className = "msg err"; msg.textContent = "Formularz jest w przygotowaniu — spróbuj później."; return; }
    const btn = form.querySelector("button");
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = "Wysyłanie…";
    const temat = String(d.get("temat"));
    const u = utm();
    const body = {
      name, phone, email: String(d.get("email") || "").trim() || undefined, website: d.get("website"),
      message: [`Temat: ${temat}`, String(d.get("message") || "").trim()].filter(Boolean).join("\n"),
      topic: temat, consent: true, page_url: location.href, referrer: document.referrer || undefined,
      submission_id: crypto.randomUUID?.(),
      property_slug: form.dataset.propertySlug || undefined,
      custom_fields: { temat, zrodlo: `strona Adama — ${form.dataset.source}`, strona_wejscia: u.landing, ...(form.dataset.propertySlug ? { oferta: (document.querySelector("h1")?.textContent || "").trim().slice(0, 160), oferta_link: location.origin + location.pathname } : {}) },
      utm: Object.fromEntries(Object.entries(u).filter(([k]) => k.startsWith("utm_"))),
    };
    try {
      const res = await fetch(form.dataset.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) throw new Error(String(res.status));
      track(form.dataset.propertySlug ? "property_inquiry_submit" : "lead_form_submit", { source: form.dataset.source, topic: temat });
      form.querySelector(".fields").innerHTML = '<div class="ok"><h3>Dziękuję!</h3><p>Zapytanie dotarło. Skontaktuję się z Tobą najszybciej, jak to możliwe.</p></div>';
    } catch {
      btn.disabled = false; btn.textContent = label;
      msg.className = "msg err"; msg.textContent = "Nie udało się wysłać. Sprawdź połączenie i spróbuj ponownie.";
    }
  });
}

// ───── Kalkulatory ─────
const n = (v) => Number(String(v ?? "").replace(/\s/g, "").replace(",", "."));
const zl = (v) => new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 0 }).format(Math.round(v)) + " zł";
const zl2 = (v) => new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v) + " zł";

const calcs = {
  nadplata(v, out) {
    const r = overpayment({ balance: n(v.balance), ratePct: n(v.rate), months: n(v.months), oneOff: n(v.oneoff) || 0, monthly: n(v.monthly) || 0, mode: v.mode });
    if (!r) return "Uzupełnij kapitał, oprocentowanie i okres. Nadpłata jednorazowa musi być mniejsza niż saldo.";
    const dur = (m) => `${Math.floor(m / 12)} lat ${m % 12} mies.`;
    out({ saved: zl(Math.max(0, r.saved)), savedLabel: v.mode === "rata" ? `rata niższa o ${zl2(Math.max(0, r.paymentDrop))} miesięcznie` : `kredyt krócej o ${dur(Math.max(0, r.monthsSaved))}`,
      basePay: zl2(r.base.payment), nowPay: zl2(r.now.payment), baseTime: dur(r.base.months), nowTime: dur(r.now.months), baseInt: zl(r.base.interest), nowInt: zl(r.now.interest) });
  },
  rata(v, out) {
    const price = n(v.price), own = n(v.own), loan = price - own;
    if (!(price > 0) || !(own >= 0) || !(loan > 0)) return "Wkład własny musi być mniejszy niż cena nieruchomości.";
    const s = schedule({ principal: loan, ratePct: n(v.rate), months: n(v.years) * 12, type: v.type });
    if (!s) return "Sprawdź oprocentowanie (0–50%) i okres (1–50 lat).";
    out({ first: zl2(s.first), firstLabel: v.type === "rowne" ? "miesięczna rata (stała)" : "pierwsza rata (potem maleje)", loan: zl(loan), ownPct: `${zl(own)} (${((own / price) * 100).toFixed(1).replace(".", ",")}%)`,
      last: zl2(s.last), interest: zl(s.interest), total: zl(s.total),
      years: s.years.map((y) => `<tr><td>${y.year}</td><td>${zl(y.paid)}</td><td>${zl(y.capital)}</td><td>${zl(y.interest)}</td><td>${zl(y.balance)}</td></tr>`).join("") });
  },
  zdolnosc(v, out) {
    const r = capacity({ income: n(v.income), obligations: n(v.obligations) || 0, people: n(v.people), livingCost: n(v.living), dstiPct: n(v.dsti), ratePct: n(v.rate), months: n(v.years) * 12, bufferPct: n(v.buffer), ownContribution: n(v.own) || 0 });
    if (!r || !(n(v.years) > 0)) return "Uzupełnij dochód, oprocentowanie i okres.";
    if (r.maxPayment <= 0) { out({ range: "0 zł", payment: "0 zł", price: "—" }); return "Przy tych założeniach koszty i zobowiązania przewyższają dostępny dochód."; }
    out({ range: `${zl(r.low)} – ${zl(r.high)}`, payment: zl2(r.maxPayment), price: `${zl(r.priceLow)} – ${zl(r.priceHigh)}` });
  },
  refi(v, out) {
    const r = refinanceScenarios({ balance: n(v.balance), ratePct: n(v.cur), months: n(v.months), currentPayment: v.pay ? n(v.pay) : undefined });
    if (!r) return "Uzupełnij pozostały kapitał, okres (w miesiącach) i obecne oprocentowanie.";
    const pct = (x) => x.toFixed(2).replace(".", ",").replace(/,?0+$/, "") + "%";
    const sign = (x) => (x >= 0 ? "−" : "+") + zl2(Math.abs(x));
    out({ current: zl2(r.current), currentLabel: r.usedGiven ? "obecna rata (z harmonogramu)" : "obecna rata (wyliczona)",
      rows: r.scenarios.length
        ? r.scenarios.map((x) => `<tr><td data-l="Oprocentowanie">${pct(x.rate)}</td><td data-l="Rata">${zl2(x.payment)}</td><td data-l="Różnica / mies.">${sign(x.monthly)}</td><td data-l="Różnica / 12 mies.">${sign(x.year)}</td></tr>`).join("")
        : '<tr><td colspan="4">Przy tak niskim oprocentowaniu nie pokazujemy scenariuszy obniżki.</td></tr>' });
  },
};

for (const box of document.querySelectorAll("[data-calc]")) {
  const kind = box.dataset.calc, form = box.querySelector("form");
  const set = (k, html) => { const el = box.querySelector(`[data-out="${k}"]`); if (el) el[k === "years" || k === "rows" ? "innerHTML" : "textContent"] = html; };
  let started = false, done = false;
  const run = () => {
    const values = Object.fromEntries(new FormData(form));
    set("error", "");
    const err = calcs[kind](values, (o) => Object.entries(o).forEach(([k, v]) => set(k, v)));
    if (err) set("error", err);
    else if (started && !done) { done = true; track("calculator_complete", { calculator: kind }); }
  };
  form.addEventListener("input", () => { if (!started) { started = true; track("calculator_start", { calculator: kind }); } run(); });
  form.addEventListener("submit", (e) => e.preventDefault());
  run();
}

// ───── Ścieżki procesu: przerywana linia rysowana w tempie przewijania ─────
// Geometria liczona z rzeczywistych pozycji kropek (pozioma krzywa na desktopie, pionowa na telefonie),
// przeliczana przy zmianie rozmiaru. Postęp = położenie sekcji względem okna, aktualizacja w requestAnimationFrame.
function initJourneys() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const items = [...document.querySelectorAll("[data-journey]")].map((section) => {
    const wrap = section.querySelector(".j-wrap"), svg = wrap.querySelector(".j-svg");
    return { section, wrap, svg, base: svg.querySelector(".j-base"), line: svg.querySelector(".j-line"), mask: svg.querySelector(".j-mask"),
      steps: [...wrap.querySelectorAll(".j-step")], len: 0, stops: [] };
  });
  if (!items.length) return;
  const measure = document.createElementNS("http://www.w3.org/2000/svg", "path");

  function layout(j) {
    const box = j.wrap.getBoundingClientRect();
    const pts = j.steps.map((st) => {
      const r = st.querySelector(".j-dot").getBoundingClientRect();
      return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
    });
    const vertical = Math.abs(pts.at(-1).x - pts[0].x) < 40;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    const prefixes = [d];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      d += vertical
        ? ` C ${a.x + 22} ${a.y + (b.y - a.y) * 0.35}, ${b.x - 22} ${a.y + (b.y - a.y) * 0.65}, ${b.x} ${b.y}`
        : ` C ${a.x + (b.x - a.x) * 0.5} ${a.y}, ${b.x - (b.x - a.x) * 0.5} ${b.y}, ${b.x} ${b.y}`; // łagodna fala przez kroki
      prefixes.push(d);
    }
    j.svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    for (const p of [j.base, j.line, j.mask]) p.setAttribute("d", d);
    j.len = j.mask.getTotalLength();
    j.stops = prefixes.map((pd) => { measure.setAttribute("d", pd); return pd.includes("C") ? measure.getTotalLength() : 0; });
    j.mask.style.strokeDasharray = `${j.len} ${j.len}`;
  }

  function paint(j) {
    let p = 1;
    if (!reduce.matches) {
      const r = j.wrap.getBoundingClientRect(), vh = window.innerHeight;
      // Linia startuje, gdy początek ścieżki wchodzi w dolną część okna, i kończy się, gdy koniec mija ~60% wysokości.
      p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.25)));
    }
    const drawn = j.len * p;
    j.mask.style.strokeDashoffset = String(j.len - drawn);
    j.steps.forEach((st, i) => st.classList.toggle("is-on", drawn >= j.stops[i] - 1));
  }

  let ticking = false;
  const frame = () => { ticking = false; items.forEach(paint); };
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  const relayout = () => { items.forEach(layout); request(); };

  relayout();
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request, { passive: true });
  if ("ResizeObserver" in window) { const ro = new ResizeObserver(relayout); items.forEach((j) => ro.observe(j.wrap)); }
  else window.addEventListener("resize", relayout);
  reduce.addEventListener?.("change", request);
  document.fonts?.ready.then(relayout); // po wczytaniu fontów zmieniają się wysokości kroków
}
initJourneys();

// ───── Filtr miast w katalogu ─────
for (const bar of document.querySelectorAll(".city-filter")) {
  const cards = document.querySelectorAll("[data-offers] .offer");
  bar.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-city]");
    if (!btn) return;
    bar.querySelectorAll("[data-city]").forEach((b) => b.classList.toggle("on", b === btn));
    cards.forEach((c) => { c.hidden = Boolean(btn.dataset.city) && c.dataset.city !== btn.dataset.city; });
  });
}

// Menu mobilne: hamburger ↔ krzyżyk, panel na całą szerokość.
(() => {
  const btn = document.querySelector(".burger"), panel = document.getElementById("mnav");
  if (!btn || !panel) return;
  const set = (open) => { btn.setAttribute("aria-expanded", open ? "true" : "false"); panel.hidden = !open; document.documentElement.classList.toggle("menu-open", open); };
  btn.addEventListener("click", () => set(btn.getAttribute("aria-expanded") !== "true"));
  panel.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  matchMedia("(min-width:1101px)").addEventListener("change", (m) => { if (m.matches) set(false); });
})();

// Zgoda na cookies (Consent Mode v2) i Meta Pixel — ładowany dopiero po zgodzie.
(() => {
  const box = document.getElementById("ck"), cfg = window.__cfg || {};
  if (!box) return;
  const KEY = "adam_consent";
  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const apply = (yes) => {
    const v = yes ? "granted" : "denied";
    if (typeof gtag === "function") gtag("consent", "update", { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v });
    if (yes && cfg.pixel && !window.fbq) {
      !function (f, b, e, v2, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v2; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
      window.fbq("init", cfg.pixel); window.fbq("track", "PageView");
    }
  };
  const saved = read();
  if (saved) apply(saved === "yes"); else box.hidden = false;
  box.addEventListener("click", (e) => {
    const b = e.target.closest("[data-ck]"); if (!b) return;
    const yes = b.dataset.ck === "yes";
    try { localStorage.setItem(KEY, yes ? "yes" : "no"); } catch {}
    apply(yes); box.hidden = true;
  });
  document.querySelectorAll("[data-ck-open]").forEach((a) => { a.hidden = false; a.addEventListener("click", (e) => { e.preventDefault(); box.hidden = false; }); });
})();

// Lead magnet: po ~60 s na stronie okienko „zostaw numer — oddzwonię”. Raz na 7 dni, nie przy otwartym formularzu.
(() => {
  const box = document.getElementById("cb");
  if (!box || !box.dataset.endpoint) return;
  const KEY = "adam_cb";
  const recent = () => { try { return Date.now() - Number(localStorage.getItem(KEY) || 0) < 7 * 864e5; } catch { return false; } };
  const mark = () => { try { localStorage.setItem(KEY, String(Date.now())); } catch {} };
  const close = () => { box.hidden = true; mark(); };
  const busy = () => { const ck = document.getElementById("ck"); return Boolean(document.getElementById("goal")?.open || (ck && !ck.hidden)); };
  const show = () => {
    if (recent() || !box.hidden) return;
    if (busy()) return setTimeout(show, 5000);
    box.hidden = false; track("callback_popup_view");
  };
  if (!recent()) setTimeout(show, 60000);
  box.addEventListener("click", (e) => { if (e.target.closest("[data-cb-close]")) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !box.hidden) close(); });
  const form = box.querySelector("form"), err = box.querySelector(".cb-e");
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); err.textContent = "";
    const phone = form.phone.value.trim(), digits = phone.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 13) { err.textContent = "Podaj poprawny numer telefonu."; form.phone.focus(); return; }
    if (!form.consent.checked) { err.textContent = "Zaznacz zgodę na kontakt."; return; }
    const btn = form.querySelector("button[type=submit]"); btn.disabled = true; const label = btn.textContent; btn.textContent = "Wysyłanie…";
    let u = {}; try { u = JSON.parse(sessionStorage.getItem("adam_utm") || "{}"); } catch {}
    const payload = { name: "Prośba o telefon (okienko)", phone, website: form.website.value, topic: "Prośba o szybki telefon", consent: true,
      message: "Temat: Prośba o szybki telefon\nKlient zostawił sam numer w okienku — oddzwonić jak najszybciej.", page_url: location.href, referrer: document.referrer || undefined,
      submission_id: crypto.randomUUID?.(), custom_fields: { temat: "Prośba o szybki telefon", zrodlo: "strona Adama — okienko callback", strona_wejscia: u.landing }, utm: Object.fromEntries(Object.entries(u).filter(([k]) => k.startsWith("utm_"))) };
    try {
      const res = await fetch(box.dataset.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error(String(res.status));
      track("lead_form_submit", { source: "callback_popup", topic: "Prośba o szybki telefon" }); mark();
      box.querySelector("[data-cb-body]").innerHTML = '<p class="cb-k">Dziękuję!</p><h3>Numer dotarł. Oddzwonię jak najszybciej.</h3><p class="cb-s">Jeśli chcesz, w międzyczasie sprawdź kalkulator refinansowania.</p><a class="btn gold" href="/kalkulator-refinansowania-kredytu/">Otwórz kalkulator</a>';
    } catch { btn.disabled = false; btn.textContent = label; err.textContent = "Nie udało się wysłać. Spróbuj ponownie lub zadzwoń."; }
  });
})();

// Szybki formularz na stronach reklamowych (imię + telefon + zgoda) → ten sam kanał CRM co okienko „oddzwonię”.
(() => {
  const endpoint = document.getElementById("cb")?.dataset.endpoint || "";
  document.querySelectorAll("form[data-quick]").forEach((form) => {
    const err = form.querySelector(".lp-q-e");
    form.addEventListener("input", () => { if (!form.dataset.started) { form.dataset.started = "1"; track("lead_form_start", { source: "landing_quick" }); } });
    form.addEventListener("submit", async (e) => {
      e.preventDefault(); err.textContent = "";
      const phone = form.phone.value.trim(), digits = phone.replace(/\D/g, "");
      if (digits.length < 9 || digits.length > 13) { err.textContent = "Podaj poprawny numer telefonu."; form.phone.focus(); return; }
      if (!form.consent.checked) { err.textContent = "Zaznacz zgodę na kontakt."; return; }
      if (!endpoint) { err.textContent = "Formularz jest w przygotowaniu — zadzwoń lub spróbuj później."; return; }
      const btn = form.querySelector("button[type=submit]"), label = btn.innerHTML; btn.disabled = true; btn.textContent = "Wysyłanie…";
      let u = {}; try { u = JSON.parse(sessionStorage.getItem("adam_utm") || "{}"); } catch {}
      const topic = form.dataset.prop ? "Pytanie o ofertę" : (form.topic?.value || "Refinansowanie kredytu hipotecznego");
      const src = form.dataset.src === "kontakt" ? "formularz kontaktowy" : "strona reklamowa";
      const payload = { name: form.name.value.trim() || `Prośba o telefon (${src})`, phone, website: form.website.value, topic, consent: true,
        message: `Temat: ${topic}\nZgłoszenie (${src}): ${location.pathname}\nKlient zostawił imię i numer — oddzwonić jak najszybciej.`, property_slug: form.dataset.prop || undefined, page_url: location.href, referrer: document.referrer || undefined,
        submission_id: crypto.randomUUID?.(), custom_fields: { temat: topic, zrodlo: "strona Adama — " + src, strona_wejscia: u.landing || location.pathname, ...(form.dataset.prop ? { oferta: (document.querySelector("h1")?.textContent || "").trim().slice(0, 160), oferta_link: location.origin + location.pathname } : {}) }, utm: Object.fromEntries(Object.entries(u).filter(([k]) => k.startsWith("utm_"))) };
      try {
        const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        if (!res.ok) throw new Error(String(res.status));
        track("lead_form_submit", { source: form.dataset.src === "kontakt" ? "contact_quick" : "landing_quick", topic });
        form.innerHTML = '<div class="lp-q-ok"><b>Dziękuję!</b><p>Numer dotarł. Oddzwonię jak najszybciej.</p></div>';
      } catch { btn.disabled = false; btn.innerHTML = label; err.textContent = "Nie udało się wysłać. Spróbuj ponownie lub zadzwoń."; }
    });
  });
})();

// Lekkie animacje pojawiania się bloków. Treść jest widoczna bez JS; klasy ukrywające dodaje dopiero ten skrypt.
(() => {
  const sel = ".sh, .sc, .cic, .pc, .gc, .rv figure, .steps5 li, .faq > div, .lp-card, .lp-proof > div, .calc2 > *, .end-t, .end-a, .stats4 > *, .tiles > *, .who2 > *, .art .prose2 > h2, .lp-by";
  const els = [...document.querySelectorAll(sel)].filter((e) => !e.closest("dialog, #mnav, #ck, #cb, header"));
  if (!els.length) return;
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const seen = new Map();
  els.forEach((e) => {
    const par = e.parentElement, i = seen.get(par) || 0; seen.set(par, i + 1);
    e.style.setProperty("--d", Math.min(i, 5) * 0.08 + "s");
    e.classList.add("rv-i");
  });
  const io = new IntersectionObserver((list) => list.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { threshold: 0.12, rootMargin: "0px 0px -5% 0px" });
  els.forEach((e) => io.observe(e));
  setTimeout(() => els.forEach((e) => e.classList.add("in")), 6000);
})();

// Filtr miast w katalogu ofert (tylko po stronie przeglądarki).
document.querySelectorAll(".ofl-f").forEach((bar) => {
  const cards = document.querySelectorAll("[data-offers] .ofc");
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-city]"); if (!b) return;
    bar.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    cards.forEach((c) => { c.hidden = Boolean(b.dataset.city) && c.dataset.city !== b.dataset.city; });
  });
});

// Pionowe wideo (hero, refinansowanie): odtwarza się bez dźwięku, gdy jest w widoku; przycisk włącza dźwięk.
(() => {
  const boxes = document.querySelectorAll("[data-vid]");
  if (!boxes.length) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        for (const e of entries) {
          const v = e.target.querySelector("video");
          if (e.isIntersecting && !reduce) v.play().catch(() => {});
          else v.pause();
        }
      }, { threshold: 0.35 })
    : null;
  for (const box of boxes) {
    const v = box.querySelector("video"), b = box.querySelector(".vid-snd");
    io?.observe(box);
    b?.addEventListener("click", () => {
      v.muted = !v.muted;
      if (!v.muted) track("video_unmute", { video: box.dataset.vid });
      if (!v.muted) { v.currentTime = 0; v.play().catch(() => {}); }
      b.setAttribute("aria-pressed", String(!v.muted));
      b.querySelector("span").textContent = v.muted ? "Włącz dźwięk" : "Wycisz";
      box.classList.toggle("snd", !v.muted);
    });
  }
})();

// ───── Galeria ofert: powiększenie zdjęć (lightbox) ─────
(() => {
  const gal = document.querySelector("[data-gal]");
  if (!gal) return;
  const items = [...gal.querySelectorAll(".ofp-t img")].map((i) => ({ src: i.currentSrc || i.src, alt: i.alt }));
  const cnt = gal.querySelector(".ofp-cnt");
  const dlg = document.createElement("dialog");
  dlg.className = "lb"; dlg.setAttribute("aria-label", "Galeria zdjęć");
  dlg.innerHTML = '<div class="lb-in"><div class="lb-top"><span class="lb-c"></span><button type="button" class="lb-x" aria-label="Zamknij">✕</button></div><div class="lb-st"><button type="button" class="lb-n lb-p" aria-label="Poprzednie zdjęcie">‹</button><img alt=""><button type="button" class="lb-n lb-nx" aria-label="Następne zdjęcie">›</button></div><p class="lb-cap"></p></div>';
  document.body.appendChild(dlg);
  const img = dlg.querySelector("img"), c = dlg.querySelector(".lb-c"), cap = dlg.querySelector(".lb-cap");
  let i = 0;
  const show = (n) => {
    i = (n + items.length) % items.length;
    img.src = items[i].src; img.alt = items[i].alt;
    c.textContent = `${i + 1} / ${items.length}`; cap.textContent = items[i].alt;
    for (const k of [i + 1, i - 1]) { const m = items[(k + items.length) % items.length]; if (m) new Image().src = m.src; }
  };
  const open = (n) => { show(n); if (!dlg.open) dlg.showModal(); track("gallery_open", { photo: n + 1 }); };
  gal.addEventListener("click", (e) => { const b = e.target.closest("[data-lb]"); if (b) open(Number(b.dataset.lb)); });
  dlg.querySelector(".lb-x").addEventListener("click", () => dlg.close());
  dlg.querySelector(".lb-p").addEventListener("click", () => show(i - 1));
  dlg.querySelector(".lb-nx").addEventListener("click", () => show(i + 1));
  dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.classList.contains("lb-in") || e.target.classList.contains("lb-st")) dlg.close(); });
  dlg.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") show(i - 1); else if (e.key === "ArrowRight") show(i + 1); });
  let x0 = null;
  dlg.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  dlg.addEventListener("touchend", (e) => { if (x0 === null) return; const d = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(d) > 45) show(i + (d < 0 ? 1 : -1)); }, { passive: true });
  // licznik zdjęć w przewijanej galerii na telefonie
  if (cnt && "IntersectionObserver" in window) {
    const tiles = [...gal.querySelectorAll(".ofp-t")];
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) cnt.textContent = `${tiles.indexOf(e.target) + 1} / ${tiles.length}`; }, { root: gal, threshold: 0.6 });
    tiles.forEach((t) => io.observe(t));
  }
})();
