// Makiety OWO Hub (etap 0): statyczny HTML z ikonami lucide → makiety.html; zrzuty robi Playwright.
// node docs/hub/makiety/build.mjs   (dane przykładowe, nie prawdziwe liczby klientów)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as L from "lucide-react";

const DIR = fileURLToPath(new URL(".", import.meta.url));
const i = (name, size = 18, extra = "") => {
  const svg = renderToStaticMarkup(createElement(L[name], { size, strokeWidth: 1.75 }));
  return extra ? svg.replace("<svg", `<svg ${extra}`) : svg;
};

const MASCOT = readFileSync(new URL("../../brand/logo/owo_mascot_white.svg", import.meta.url), "utf8").replace("<svg", '<svg height="20"');
const CSS = `
@font-face{font-family:Inter;src:url(../../../app/fonts/InterVariable.woff2);font-weight:100 900}
@font-face{font-family:GS;src:url(../../brand/fonts/general-sans-600.woff2);font-weight:600}
:root{--bg:#09090C;--panel:#111116;--raised:#18181E;--hover:#1E1E25;--line:#24242C;--line2:#2E2E38;--ink:#EDEDE8;--ink2:#B4B4BE;--mut:#7C7C88;--el:#2B2BFF;--ell:#7B7BFF;--elbg:rgba(43,43,255,.14);
--ok:#3DD68C;--okbg:rgba(61,214,140,.12);--warn:#F5B544;--warnbg:rgba(245,181,68,.12);--bad:#FF6B6B;--badbg:rgba(255,107,107,.12)}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#3a3a44;font:13.5px/1.45 Inter,system-ui,sans-serif;color:var(--ink);-webkit-font-smoothing:antialiased;font-feature-settings:"cv11","ss01"}
.frame{width:1440px;height:900px;background:var(--bg);display:flex;overflow:hidden;position:relative;margin:40px}
.h{font-family:GS,Inter,sans-serif;font-weight:600;letter-spacing:-.01em}
svg{flex:none;display:block}
/* szyna modułów */
.rail{width:64px;background:var(--bg);border-right:1px solid var(--line);display:flex;flex-direction:column;align-items:center;padding:14px 0;gap:4px}
.rail .logo{width:34px;height:34px;border-radius:9px;background:var(--el);display:grid;place-items:center;margin-bottom:14px;font:700 15px Inter;color:var(--ink)}
.rail a{width:40px;height:40px;border-radius:10px;display:grid;place-items:center;color:var(--mut);position:relative}
.rail a.on{background:var(--raised);color:var(--ink)}
.rail a.on::before{content:"";position:absolute;left:-12px;top:10px;width:3px;height:20px;border-radius:2px;background:var(--el)}
.rail .dot{position:absolute;top:7px;right:7px;min-width:16px;height:16px;border-radius:8px;background:var(--el);font:600 10px/16px Inter;color:#fff;text-align:center;padding:0 4px}
.rail .sp{flex:1}
.av{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font:600 11px Inter;color:#fff;flex:none}
.av.n{background:#4B3FD6}.av.i{background:#0E8F6A}.av.a{background:#B5532E}.av.s{width:22px;height:22px;font-size:9.5px}
/* górny pasek */
.main{flex:1;display:flex;flex-direction:column;min-width:0}
.top{height:56px;border-bottom:1px solid var(--line);display:flex;align-items:center;gap:12px;padding:0 20px}
.search{flex:1;max-width:560px;height:36px;border-radius:9px;background:var(--panel);border:1px solid var(--line);display:flex;align-items:center;gap:10px;padding:0 12px;color:var(--mut)}
.kbd{margin-left:auto;font:500 11px Inter;color:var(--mut);border:1px solid var(--line2);border-radius:5px;padding:1px 6px}
.btn{height:34px;border-radius:9px;padding:0 13px;display:inline-flex;align-items:center;gap:7px;font-weight:550;background:var(--raised);border:1px solid var(--line2);color:var(--ink);white-space:nowrap}
.btn.pri{background:var(--el);border-color:var(--el);color:#fff}
.btn.ghost{background:none;border-color:transparent;color:var(--ink2)}
.crumbs{color:var(--mut);display:flex;gap:8px;align-items:center}
.body{flex:1;display:flex;min-height:0}
.col{border-right:1px solid var(--line);display:flex;flex-direction:column;min-height:0}
.sec{font:600 11px Inter;letter-spacing:.06em;text-transform:uppercase;color:var(--mut);display:flex;align-items:center;gap:8px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:12px}
.tag{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 8px;border-radius:6px;background:var(--raised);color:var(--ink2);font:500 12px Inter;white-space:nowrap}
.tag.el{background:var(--elbg);color:var(--ell)}.tag.ok{background:var(--okbg);color:var(--ok)}.tag.warn{background:var(--warnbg);color:var(--warn)}.tag.bad{background:var(--badbg);color:var(--bad)}
.hd{width:8px;height:8px;border-radius:50%;flex:none}.hd.ok{background:var(--ok)}.hd.warn{background:var(--warn)}.hd.bad{background:var(--bad)}
.row{display:flex;align-items:center;gap:12px}
.mut{color:var(--mut)}.ink2{color:var(--ink2)}
.chk{width:18px;height:18px;border-radius:6px;border:1.5px solid var(--line2);flex:none}
.chk.done{background:var(--el);border-color:var(--el);display:grid;place-items:center}
.prog{width:44px;height:4px;border-radius:2px;background:var(--line2);overflow:hidden}.prog b{display:block;height:100%;background:var(--ell)}
.list>div{padding:11px 16px;border-top:1px solid var(--line)}
.list>div:first-child{border-top:0}
.cmdk{position:absolute;left:50%;top:120px;transform:translateX(-50%);width:640px;background:#15151B;border:1px solid var(--line2);border-radius:14px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.shade{position:absolute;inset:0;background:rgba(5,5,8,.62)}
/* klient na 100%: zielona linia przelewa się po ramce */
@property --a{syntax:"<angle>";inherits:false;initial-value:0deg}
.pc{position:relative}
.pc.live{border-color:rgba(61,214,140,.25);box-shadow:0 0 0 1px rgba(61,214,140,.08),0 10px 40px rgba(61,214,140,.06)}
.pc.live::before,.pc.live::after{content:"";position:absolute;inset:-1px;border-radius:12px;background:conic-gradient(from var(--a),transparent 0deg,transparent 190deg,rgba(61,214,140,.55) 250deg,#D2FFE8 300deg,#3DD68C 325deg,transparent 360deg)}
.pc.live::after{inset:-2px;filter:blur(10px);opacity:.55;z-index:-1;animation:spin 3s linear infinite}
.pc.live::before{padding:2px;
-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;animation:spin 3s linear infinite;pointer-events:none}
@keyframes spin{to{--a:360deg}}
@media (prefers-reduced-motion:reduce){.pc.live::before{animation:none;background:rgba(61,214,140,.6)}.pc.live::after{display:none}}
/* telefon */
.phone{width:390px;height:844px;background:var(--bg);border-radius:44px;overflow:hidden;position:relative;margin:40px;border:10px solid #1b1b20;display:flex;flex-direction:column}
`;

const rail = (on) => {
  const items = [
    ["Sun", "dzis"], ["Building2", "firmy"], ["SquareCheckBig", "zadania"], ["Mail", "poczta", 3], ["MessagesSquare", "czat", 2],
    ["ChartNoAxesColumn", "raporty"], ["Activity", "sygnaly"],
  ];
  return `<nav class="rail"><div class="logo">${MASCOT}</div>${items
    .map(([ic, k, n]) => `<a class="${k === on ? "on" : ""}">${i(ic, 20)}${n ? `<span class="dot">${n}</span>` : ""}</a>`)
    .join("")}<div class="sp"></div><a>${i("Bell", 20)}<span class="dot">5</span></a><a>${i("Settings", 20)}</a><div class="av n" style="margin-top:8px">N</div></nav>`;
};
const top = (left) => `<header class="top">${left}<div class="search">${i("Search", 16)}<span>Szukaj klienta, zadania, maila… albo wpisz polecenie</span><span class="kbd">Ctrl K</span></div><div style="flex:1"></div><button class="btn pri">${i("Plus", 16)} Nowe</button></header>`;

// ---------- 1. Dziś ----------
const task = (done, title, client, due, dueCls, sub, who) => `<div class="row">
<span class="chk ${done ? "done" : ""}">${done ? i("Check", 12) : ""}</span>
<span style="flex:1;min-width:0${done ? ";color:var(--mut);text-decoration:line-through" : ""}">${title}</span>
${sub ? `<span class="row mut" style="gap:6px;font-size:12px"><span class="prog"><b style="width:${sub[0] / sub[1] * 100}%"></b></span>${sub[0]}/${sub[1]}</span>` : ""}
<span class="tag">${client}</span><span class="tag ${dueCls}" style="min-width:74px;justify-content:center">${due}</span><span class="av s ${who}">${who.toUpperCase()}</span></div>`;
const mailRow = (who, from, client, subj, state, stCls) => `<div class="row"><span class="av s ${who}">${who.toUpperCase()}</span>
<span style="width:150px" class="ink2">${from}</span><span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${subj}</span><span class="tag">${client}</span><span class="tag ${stCls}">${state}</span></div>`;
const signal = (cls, icon, title, client, text, action) => `<div class="card" style="padding:14px 16px;display:flex;gap:12px">
<span style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center;background:var(--${cls}bg);color:var(--${cls})">${i(icon, 17)}</span>
<div style="flex:1"><div class="row" style="justify-content:space-between"><b style="font-weight:600">${title}</b><span class="mut" style="font-size:12px">${client}</span></div>
<div class="mut" style="margin:3px 0 10px">${text}</div><button class="btn" style="height:28px;font-size:12.5px">${action}</button></div></div>`;

const dzis = `<section class="frame">${rail("dzis")}<div class="main">${top("")}
<div class="body" style="padding:28px 32px;gap:28px;overflow:hidden">
<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:22px">
<div><div class="mut">Wtorek, 23 grudnia</div><div class="h" style="font-size:30px;margin-top:2px">Dzień dobry, Nikon</div>
<div class="row" style="margin-top:12px;gap:8px"><span class="tag el">${i("SquareCheckBig", 13)} 6 zadań na dziś</span><span class="tag warn">${i("Mail", 13)} 3 maile czekają na odpowiedź</span><span class="tag bad">${i("Activity", 13)} 2 sygnały</span></div></div>
<div class="card"><div class="row" style="padding:14px 16px;border-bottom:1px solid var(--line)"><span class="sec">${i("SquareCheckBig", 14)} Do zrobienia</span><span style="flex:1"></span><span class="tag">Moje</span><span class="tag" style="background:none">Wszyscy</span></div>
<div class="list">
${task(false, "Przygotować kampanię świąteczną, kreacje i teksty", "Barowo", "Dziś", "warn", [3, 5], "n")}
${task(false, "Podpiąć formularz ze strony do CRM klienta", "Agent w Kapeluszu", "Dziś", "warn", [1, 3], "n")}
${task(false, "Miesięczny raport Meta Ads, grudzień", "Studio Fala", "Spóźnione 1 d", "bad", null, "i")}
${task(false, "Zdjęcia produktowe, wybrać 12 ujęć", "Kwiaciarnia Lila", "Jutro", "", [0, 2], "a")}
${task(true, "Odnowić domenę owoads.pl", "OWO Ads", "Zrobione", "ok", null, "n")}
</div></div>
<div class="card"><div class="row" style="padding:14px 16px;border-bottom:1px solid var(--line)"><span class="sec">${i("MailQuestion", 14)} Czeka na odpowiedź</span></div>
<div class="list">
${mailRow("i", "Marta Wiśniewska", "Barowo", "Re: Oferta na styczeń, pytanie o budżet", "Klient czeka 1 d", "warn")}
${mailRow("a", "Paweł Nowicki", "Studio Fala", "Kiedy możemy zacząć z kampanią?", "Klient czeka 3 h", "")}
${mailRow("n", "Ty → Kwiaciarnia Lila", "Kwiaciarnia Lila", "Oferta: strona + reklama", "Otwarte 3×, bez odpowiedzi 4 d", "el")}
</div></div></div>
<div style="width:380px;display:flex;flex-direction:column;gap:14px">
<div class="sec">${i("Activity", 14)} Sygnały</div>
${signal("bad", "TrendingDown", "Brak leadów od 3 dni", "Agent w Kapeluszu", "Ostatni lead w CRM klienta: sobota. Reklama działa, formularz?", "Sprawdź formularz")}
${signal("warn", "Wallet", "Budżet Meta kończy się", "Barowo", "Przy obecnym tempie wystarczy na ok. 2 dni.", "Napisz do klienta")}
<div class="sec" style="margin-top:10px">${i("CalendarDays", 14)} Dziś</div>
<div class="card list" style="padding:4px 0">
<div class="row"><b style="width:46px">11:00</b><span style="flex:1">Rozmowa: nowa strona</span><span class="tag">Studio Fala</span></div>
<div class="row"><b style="width:46px">15:30</b><span style="flex:1">Nagranie rolki</span><span class="tag">Barowo</span></div></div>
<div class="sec" style="margin-top:10px">${i("AtSign", 14)} Wzmianki</div>
<div class="card" style="padding:12px 16px"><div class="row" style="gap:10px"><span class="av s i">I</span><b style="font-weight:600">Ivan</b><span class="mut">#barowo · 12 min</span></div>
<div class="ink2" style="margin-top:6px">@Nikon wrzuciłem nowe zdjęcia, możesz podmienić na stronie?</div></div>
</div></div></div></section>`;

// ---------- 2. Firma ----------
const clientItem = (on, h, name, sub, n) => `<div class="row" style="padding:9px 12px;border-radius:9px;${on ? "background:var(--raised)" : ""}">
<span class="hd ${h}"></span><span style="flex:1"><span style="display:block;font-weight:${on ? 600 : 500}">${name}</span><span class="mut" style="font-size:12px">${sub}</span></span>${n ? `<span class="mut" style="font-size:12px">${n}</span>` : ""}</div>`;
const qlink = (icon, name, sub) => `<div class="card" style="padding:12px 14px;display:flex;gap:10px;align-items:center;flex:1;min-width:0">
<span style="width:30px;height:30px;border-radius:8px;background:var(--raised);display:grid;place-items:center;color:var(--ink2)">${i(icon, 16)}</span>
<span style="min-width:0"><b style="display:block;font-weight:600;white-space:nowrap">${name}</b><span class="mut" style="font-size:12px;white-space:nowrap">${sub}</span></span><span class="mut" style="margin-left:auto">${i("ArrowUpRight", 15)}</span></div>`;
const kpi = (label, v, d, cls) => `<div class="card" style="padding:14px 16px;flex:1"><div class="mut" style="font-size:12.5px">${label}</div><div class="h" style="font-size:24px;margin:4px 0 2px">${v}</div><span class="tag ${cls}" style="height:20px;font-size:11.5px">${d}</span></div>`;
const ev = (icon, cls, who, text, meta, extra = "") => `<div class="row" style="align-items:flex-start;padding:12px 0;border-top:1px solid var(--line)">
<span style="width:28px;height:28px;border-radius:8px;display:grid;place-items:center;background:var(--${cls || "raised"}${cls ? "bg" : ""});color:var(--${cls || "ink2"})">${i(icon, 15)}</span>
<div style="flex:1"><div><b style="font-weight:600">${who}</b> <span class="ink2">${text}</span></div><div class="mut" style="font-size:12px;margin-top:2px">${meta}</div>${extra}</div></div>`;

const firma = `<section class="frame">${rail("firmy")}<div class="main">${top(`<span class="crumbs">Firmy ${i("ChevronRight", 14)} <span style="color:var(--ink)">Barowo</span></span>`)}
<div class="body">
<div class="col" style="width:248px;padding:14px 10px;gap:2px">
<div class="row" style="padding:0 6px 10px"><span class="sec" style="flex:1">Klienci</span><span class="mut">${i("ListFilter", 15)}</span></div>
${clientItem(true, "ok", "Barowo", "Meta Ads · strona", "")}
${clientItem(false, "bad", "Agent w Kapeluszu", "CRM · Google Ads", "1")}
${clientItem(false, "warn", "Studio Fala", "Meta Ads", "2")}
${clientItem(false, "ok", "Kwiaciarnia Lila", "Strona · zdjęcia", "")}
<div class="sec" style="padding:16px 6px 8px">W rozmowach</div>
${clientItem(false, "", "Pracownia Dębowa", "Oferta wysłana", "")}
${clientItem(false, "", "Moto Serwis Rumia", "Pierwszy kontakt", "")}
</div>
<div style="flex:1;min-width:0;padding:24px 28px;display:flex;flex-direction:column;gap:20px;overflow:hidden">
<div class="row" style="gap:16px"><div style="width:52px;height:52px;border-radius:14px;background:#1E1A3D;display:grid;place-items:center" class="h"><span style="font-size:22px;color:var(--ell)">B</span></div>
<div style="flex:1"><div class="row" style="gap:10px"><span class="h" style="font-size:26px">Barowo</span><span class="tag ok">Aktywny</span></div><div class="mut">Mobilny bar · Gdynia · od marca 2026</div></div>
<div class="row" style="gap:8px"><span class="av i">I</span><button class="btn">${i("MessagesSquare", 15)} #barowo</button><button class="btn">${i("Mail", 15)} Napisz</button><button class="btn pri">${i("Plus", 15)} Zadanie</button></div></div>
<div class="row" style="gap:10px">${qlink("Globe", "Strona", "barowo.pl")}${qlink("LayoutDashboard", "CRM", "panel klienta")}${qlink("Megaphone", "Meta Ads", "konto")}${qlink("Search", "Google Ads", "kampanie")}${qlink("FolderOpen", "Dysk", "materiały")}
<div class="card" style="width:44px;align-self:stretch;display:grid;place-items:center;color:var(--mut)">${i("Plus", 16)}</div></div>
<div class="row" style="gap:22px;border-bottom:1px solid var(--line);font-weight:550">${["Przegląd", "Zadania 6", "Poczta 24", "Raporty 9", "Czat", "Finanse", "Pliki"].map((t, k) => `<span style="padding:0 0 10px;${k === 0 ? "border-bottom:2px solid var(--el);color:var(--ink)" : "color:var(--mut)"}">${t}</span>`).join("")}</div>
<div class="row" style="gap:12px">${kpi("Leady · 7 dni", "18", "+5 tydz. do tyg.", "ok")}${kpi("Wydatki Meta · 7 dni", "1 240 zł", "w planie", "")}${kpi("Koszt leada", "69 zł", "−12 zł", "ok")}${kpi("Ostatni raport", "pon. 8:00", "otwarty 2×", "el")}</div>
<div><div class="sec" style="margin-bottom:6px">Historia</div>
${ev("Mail", "el", "Ivan", "wysłał „Oferta na styczeń”", "dziś 10:02 · z ivan@owoads.com · otwarte 2×, klik w ofertę")}
${ev("FileChartColumn", "", "Raport tygodniowy Google Ads", "wysłany automatycznie", "pon. 8:00 · z raporty@owoads.com · dostarczony do 2 osób")}
${ev("SquareCheckBig", "ok", "Artem", "zamknął zadanie „Nowe zdjęcia do kampanii”", "pt. 16:40 · 4/4 podzadań")}
${ev("TriangleAlert", "warn", "Sygnał", "budżet Meta kończy się za ok. 2 dni", "dziś 07:00 · utworzono zadanie dla Ivana")}
</div></div>
<div class="col" style="width:300px;border-right:0;border-left:1px solid var(--line);padding:22px 20px;gap:22px">
<div><div class="sec" style="margin-bottom:10px">Kontakty</div>
<div class="row" style="margin-bottom:10px"><div class="av" style="background:#2A2A33">MW</div><div style="flex:1"><b style="font-weight:600">Marta Wiśniewska</b><div class="mut" style="font-size:12px">właścicielka · decyduje</div></div>${i("Phone", 15, 'style="color:var(--mut)"')}</div>
<div class="row"><div class="av" style="background:#2A2A33">KR</div><div style="flex:1"><b style="font-weight:600">Kamil Rybak</b><div class="mut" style="font-size:12px">obsługa eventów</div></div>${i("Phone", 15, 'style="color:var(--mut)"')}</div></div>
<div><div class="sec" style="margin-bottom:10px">Usługi</div>
<div class="card list"><div class="row"><span style="flex:1">Meta Ads · abonament</span><span class="ink2">2 500 zł / mies.</span></div><div class="row"><span style="flex:1">Strona www · opieka</span><span class="ink2">300 zł / mies.</span></div></div></div>
<div><div class="sec" style="margin-bottom:10px">Otwarte zadania</div>
<div class="card list">${["Kampania świąteczna, kreacje", "Rolka z eventu sylwestrowego", "Zaktualizować cennik na stronie"].map((t, k) => `<div class="row"><span class="chk"></span><span style="flex:1">${t}</span><span class="av s ${["n", "i", "n"][k]}">${["N", "I", "N"][k]}</span></div>`).join("")}</div></div>
<div><div class="sec" style="margin-bottom:10px">Zdrowie klienta</div>
<div class="row ink2" style="gap:8px;margin-bottom:6px">${i("CircleCheck", 15, 'style="color:var(--ok)"')} Leady w normie</div>
<div class="row ink2" style="gap:8px;margin-bottom:6px">${i("CircleCheck", 15, 'style="color:var(--ok)"')} Faktury opłacone</div>
<div class="row ink2" style="gap:8px">${i("CircleAlert", 15, 'style="color:var(--warn)"')} Budżet reklamy, mało</div></div>
</div></div></div></section>`;

// ---------- 3. Poczta ----------
const folder = (icon, name, n, on) => `<div class="row" style="padding:8px 12px;border-radius:8px;gap:10px;${on ? "background:var(--raised);color:var(--ink)" : "color:var(--ink2)"}">${i(icon, 16)}<span style="flex:1">${name}</span>${n ? `<span class="mut" style="font-size:12px">${n}</span>` : ""}</div>`;
const thr = (on, unread, who, from, client, subj, snip, time, tags) => `<div style="padding:13px 16px;border-bottom:1px solid var(--line);${on ? "background:var(--raised);box-shadow:inset 2px 0 0 var(--el)" : ""}">
<div class="row" style="gap:9px"><span class="av s ${who}">${who.toUpperCase()}</span><b style="font-weight:${unread ? 650 : 500};flex:1;${unread ? "" : "color:var(--ink2)"}">${from}</b><span class="mut" style="font-size:12px">${time}</span></div>
<div style="margin:5px 0 2px;font-weight:${unread ? 600 : 450};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${subj}</div>
<div class="mut" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:12.5px">${snip}</div>
<div class="row" style="gap:6px;margin-top:8px"><span class="tag">${client}</span>${tags}</div></div>`;
const step = (cls, t, time) => `<div class="row" style="gap:10px;padding:5px 0"><span class="hd ${cls}" style="${cls ? "" : "background:var(--line2)"}"></span><span style="flex:1" class="${cls ? "" : "mut"}">${t}</span><span class="mut" style="font-size:12px">${time}</span></div>`;

const poczta = `<section class="frame">${rail("poczta")}<div class="main">${top(`<span class="crumbs" style="color:var(--ink)">Poczta</span>`)}
<div class="body">
<div class="col" style="width:220px;padding:14px 10px;gap:2px">
${folder("Inbox", "Wszystkie", "12", true)}${folder("Reply", "Do odpowiedzi", "3")}${folder("Send", "Wysłane", "")}${folder("Clock", "Zaplanowane", "2")}${folder("FileText", "Szkice", "1")}
<div class="sec" style="padding:16px 12px 6px">Skrzynki</div>
<div class="row" style="padding:7px 12px;gap:10px"><span class="av s n">N</span><span style="flex:1" class="ink2">nikon@</span><span class="mut" style="font-size:12px">4</span></div>
<div class="row" style="padding:7px 12px;gap:10px"><span class="av s i">I</span><span style="flex:1" class="ink2">ivan@</span><span class="mut" style="font-size:12px">6</span></div>
<div class="row" style="padding:7px 12px;gap:10px"><span class="av s a">A</span><span style="flex:1" class="ink2">artem@</span><span class="mut" style="font-size:12px">2</span></div>
<div class="row" style="padding:7px 12px;gap:10px"><span class="av s" style="background:var(--el)">${i("Users", 12)}</span><span style="flex:1" class="ink2">kontakt@ <span class="mut">wspólna</span></span><span class="mut" style="font-size:12px">5</span></div>
<div class="sec" style="padding:16px 12px 6px">Systemowe</div>
${folder("FileChartColumn", "Raporty", "")}${folder("BellRing", "Powiadomienia", "")}${folder("TriangleAlert", "Odbite", "1")}
<div class="sec" style="padding:16px 12px 6px">Narzędzia</div>
${folder("LayoutTemplate", "Szablony", "24")}
</div>
<div class="col" style="width:380px">
<div class="row" style="padding:12px 16px;border-bottom:1px solid var(--line);gap:8px"><span class="tag el">Wszystkie</span><span class="tag" style="background:none">Nieprzeczytane</span><span class="tag" style="background:none">Klienci</span><span style="flex:1"></span>${i("ListFilter", 15, 'style="color:var(--mut)"')}</div>
${thr(true, true, "i", "Marta Wiśniewska", "Barowo", "Re: Oferta na styczeń, pytanie o budżet", "Dzień dobry, a czy w pakiecie styczniowym da się dodać…", "10:41", '<span class="tag warn">Czeka 1 d</span>')}
${thr(false, true, "a", "Paweł Nowicki", "Studio Fala", "Kiedy możemy zacząć z kampanią?", "Hej, mamy już zdjęcia, wysyłam link do folderu…", "09:12", "")}
${thr(false, false, "n", "Ty → Kwiaciarnia Lila", "Kwiaciarnia Lila", "Oferta: strona + reklama", "W załączniku oferta, zgodnie z rozmową…", "pt.", '<span class="tag el">Otwarte 3×</span><span class="tag">Bez odpowiedzi 4 d</span>')}
${thr(false, false, "n", "raporty@owoads.com", "Agent w Kapeluszu", "Raport tygodniowy Google Ads · 15-21 gru", "Automatycznie · do 1 osoby", "pon.", '<span class="tag ok">Dostarczony</span><span class="tag el">Otwarty</span>')}
${thr(false, false, "n", "raporty@owoads.com", "Studio Fala", "Raport miesięczny Meta Ads · listopad", "Automatycznie · do 2 osób", "1 gru", '<span class="tag bad">Odbity: zły adres</span>')}
</div>
<div style="flex:1;min-width:0;display:flex;flex-direction:column">
<div style="padding:18px 24px;border-bottom:1px solid var(--line)"><div class="h" style="font-size:19px">Re: Oferta na styczeń, pytanie o budżet</div>
<div class="row mut" style="gap:8px;margin-top:6px">Barowo · 3 wiadomości · skrzynka ivan@</div></div>
<div style="flex:1;padding:18px 24px;display:flex;flex-direction:column;gap:14px;overflow:hidden">
<div class="card" style="padding:14px 16px;opacity:.75"><div class="row"><span class="av s i">I</span><b style="font-weight:600">Ivan</b><span class="mut" style="flex:1">do Marta Wiśniewska</span><span class="mut" style="font-size:12px">wt. 10:02</span></div><div class="ink2" style="margin-top:8px">Dzień dobry Pani Marto, w załączniku propozycja na styczeń: kampania na wesela i eventy firmowe…</div></div>
<div class="card" style="padding:14px 16px"><div class="row"><div class="av s" style="background:#2A2A33">MW</div><b style="font-weight:600">Marta Wiśniewska</b><span class="mut" style="flex:1">do Ivan</span><span class="mut" style="font-size:12px">10:41</span></div>
<div style="margin-top:8px;line-height:1.6">Dzień dobry, a czy w pakiecie styczniowym da się dodać jeszcze nagranie rolki z eventu? I jaki byłby wtedy budżet łącznie? Pozdrawiam, Marta</div></div>
<div class="card" style="margin-top:auto;padding:12px 14px"><div class="mut" style="padding:4px 2px 30px">Odpowiedz jako ivan@owoads.com…</div>
<div class="row" style="gap:8px"><button class="btn" style="height:30px">${i("LayoutTemplate", 15)} Szablon</button><button class="btn" style="height:30px">${i("Paperclip", 15)}</button><button class="btn" style="height:30px">${i("Sparkles", 15)}</button><span style="flex:1"></span><span class="row mut" style="gap:6px;font-size:12.5px">${i("Eye", 14)}</span><button class="btn" style="height:30px">${i("Clock", 15)}</button><button class="btn pri" style="height:30px">Wyślij</button></div></div>
</div></div>
<div class="col" style="width:290px;border-right:0;border-left:1px solid var(--line);padding:20px 18px;gap:20px">
<div class="row" style="gap:12px"><div style="width:40px;height:40px;border-radius:11px;background:#1E1A3D;display:grid;place-items:center" class="h"><span style="color:var(--ell)">B</span></div><div style="flex:1"><b style="font-weight:600">Barowo</b><div class="mut" style="font-size:12px">Aktywny · opiekun Ivan</div></div><span class="hd ok"></span></div>
<div class="row" style="gap:6px;flex-wrap:wrap">${["Globe", "LayoutDashboard", "Megaphone", "Search", "FolderOpen"].map((x) => `<span class="card" style="width:40px;height:36px;display:grid;place-items:center;color:var(--ink2)">${i(x, 16)}</span>`).join("")}</div>
<button class="btn" style="justify-content:center">${i("SquarePlus", 15)} Utwórz zadanie z maila</button>
<div><div class="sec" style="margin-bottom:8px">Twoja wiadomość wt. 10:02</div>
${step("ok", "Wysłana", "10:02")}${step("ok", "Dostarczona", "10:02")}${step("ok", "Otwarta", "10:15")}${step("ok", "Otwarta ponownie", "14:40")}${step("ok", "Klik: oferta.pdf", "14:41")}${step("ok", "Odpowiedź", "dziś 10:41")}</div>
<div><div class="sec" style="margin-bottom:8px">Otwarte zadania · Barowo</div>
<div class="card list">${["Kampania świąteczna, kreacje", "Rolka z eventu sylwestrowego"].map((t) => `<div class="row"><span class="chk"></span><span style="flex:1">${t}</span></div>`).join("")}</div></div>
</div></div></div></section>`;

// ---------- 4. Ctrl+K ----------
const cmdRow = (on, icon, t, sub, k) => `<div class="row" style="padding:10px 14px;border-radius:9px;margin:0 8px;${on ? "background:var(--raised)" : ""}">${i(icon, 17, 'style="color:var(--ink2)"')}<span style="flex:1">${t}${sub ? ` <span class="mut">· ${sub}</span>` : ""}</span>${k ? `<span class="kbd">${k}</span>` : ""}</div>`;
const cmdk = dzis.replace("</section>", `<div class="shade"></div><div class="cmdk">
<div class="row" style="padding:16px 18px;border-bottom:1px solid var(--line);gap:12px">${i("Search", 18, 'style="color:var(--mut)"')}<span style="font-size:16px">bar</span><span style="width:1.5px;height:20px;background:var(--el);margin-left:-8px"></span></div>
<div style="padding:10px 0"><div class="sec" style="padding:6px 22px">Klienci</div>
${cmdRow(true, "Building2", "Barowo", "Aktywny", "Enter")}
<div class="row" style="gap:6px;padding:4px 22px 10px 48px">${["Strona", "CRM klienta", "Meta Ads", "Google Ads", "Dysk"].map((t) => `<span class="tag">${t} ${i("ArrowUpRight", 12)}</span>`).join("")}</div>
<div class="sec" style="padding:6px 22px">Zadania</div>
${cmdRow(false, "SquareCheckBig", "Kampania świąteczna, kreacje", "Barowo")}
<div class="sec" style="padding:10px 22px 6px">Poczta</div>
${cmdRow(false, "Mail", "Re: Oferta na styczeń, pytanie o budżet", "Marta Wiśniewska")}
<div class="sec" style="padding:10px 22px 6px">Polecenia</div>
${cmdRow(false, "Plus", "Nowe zadanie dla Barowo", "", "Ctrl N")}
${cmdRow(false, "Send", "Napisz do Barowo z szablonu", "", "")}
</div></div></section>`);

// ---------- 5. Telefon ----------
const ptask = (t, c, d, cls) => `<div class="row" style="padding:13px 18px;border-top:1px solid var(--line)"><span class="chk"></span><span style="flex:1"><span style="display:block">${t}</span><span class="mut" style="font-size:12px">${c}</span></span><span class="tag ${cls}">${d}</span></div>`;
const phone = `<section class="phone">
<div class="row" style="padding:14px 26px 0;justify-content:space-between;font-weight:600;font-size:13px"><span>9:41</span><span>${i("Wifi", 14)}</span></div>
<div style="padding:18px 18px 8px"><div class="row" style="justify-content:space-between"><div><div class="mut" style="font-size:12.5px">Wtorek, 23 grudnia</div><div class="h" style="font-size:24px">Dzień dobry, Nikon</div></div><span class="av n">N</span></div>
<div class="search" style="margin-top:14px;max-width:none">${i("Search", 15)}<span>Szukaj…</span></div>
<div class="row" style="gap:6px;margin-top:12px;overflow:hidden"><span class="tag el">6 zadań</span><span class="tag warn">3 maile</span><span class="tag bad">2 sygnały</span></div></div>
<div style="flex:1;overflow:hidden">
<div class="card" style="margin:10px 14px;padding:12px 14px;display:flex;gap:10px"><span style="color:var(--bad)">${i("TrendingDown", 18)}</span><div style="flex:1"><b style="font-weight:600">Brak leadów od 3 dni</b><div class="mut" style="font-size:12.5px">Agent w Kapeluszu · sprawdź formularz</div></div></div>
<div class="sec" style="padding:12px 18px 8px">Do zrobienia</div>
${ptask("Kampania świąteczna, kreacje", "Barowo · 3/5", "Dziś", "warn")}
${ptask("Formularz → CRM klienta", "Agent w Kapeluszu", "Dziś", "warn")}
${ptask("Raport Meta, grudzień", "Studio Fala", "−1 d", "bad")}
<div class="sec" style="padding:16px 18px 8px">Czeka na odpowiedź</div>
<div class="row" style="padding:12px 18px;border-top:1px solid var(--line)"><div class="av s" style="background:#2A2A33">MW</div><span style="flex:1"><span style="display:block">Marta Wiśniewska</span><span class="mut" style="font-size:12px">Re: Oferta na styczeń</span></span><span class="tag warn">1 d</span></div>
</div>
<div style="position:absolute;right:18px;bottom:92px;width:54px;height:54px;border-radius:16px;background:var(--el);display:grid;place-items:center;box-shadow:0 10px 30px rgba(43,43,255,.35)">${i("Plus", 24)}</div>
<nav class="row" style="height:78px;border-top:1px solid var(--line);background:var(--panel);justify-content:space-around;padding-bottom:14px">
${[["Sun", "Dziś", 1], ["SquareCheckBig", "Zadania"], ["Mail", "Poczta"], ["MessagesSquare", "Czat"], ["Ellipsis", "Więcej"]].map(([ic, t, on]) => `<span style="display:flex;flex-direction:column;align-items:center;gap:3px;font-size:11px;color:${on ? "var(--ink)" : "var(--mut)"}">${i(ic, 21)}${t}</span>`).join("")}</nav></section>`;


// ---------- 6. Klienci: postęp od pierwszego spotkania do startu reklamy ----------
// Kroki = zadania z szablonu onboardingu; procent liczy się sam. 100% → ramka „przelewa się” na zielono.
const STEPS = ["Spotkanie", "Oferta", "Akceptacja", "Dostępy", "Materiały", "Kampania gotowa", "Start reklamy"];
const pcard = (name, sub, who, done, next, nextWho, due) => {
  const pct = Math.round((done / STEPS.length) * 100);
  const full = done === STEPS.length;
  return `<div class="card pc${full ? " live" : ""}" style="padding:18px 18px 16px;display:flex;flex-direction:column;gap:14px">
<div class="row" style="gap:12px"><div style="width:40px;height:40px;border-radius:11px;background:${full ? "rgba(61,214,140,.12)" : "#1E1A3D"};display:grid;place-items:center" class="h"><span style="color:${full ? "var(--ok)" : "var(--ell)"}">${name[0]}</span></div>
<div style="flex:1;min-width:0"><b style="font-weight:600;display:block">${name}</b><span class="mut" style="font-size:12.5px">${sub}</span></div><span class="av s ${who}">${who.toUpperCase()}</span></div>
<div><div class="row" style="justify-content:space-between;margin-bottom:8px"><span style="font-weight:600;${full ? "color:var(--ok)" : ""}">${full ? "Reklama działa" : STEPS[done]}</span><span class="h" style="font-size:20px;${full ? "color:var(--ok)" : ""}">${pct}%</span></div>
<div class="row" style="gap:4px">${STEPS.map((_, k) => `<span title="${STEPS[k]}" style="flex:1;height:6px;border-radius:3px;background:${k < done ? (full ? "var(--ok)" : "var(--ell)") : k === done ? "rgba(123,123,255,.35)" : "var(--line2)"}"></span>`).join("")}</div></div>
<div class="row" style="gap:8px;font-size:12.5px;border-top:1px solid var(--line);padding-top:12px">${full ? `${i("CircleCheck", 15, 'style="color:var(--ok)"')}<span class="ink2" style="flex:1">${next}</span>` : `${i("ArrowRight", 15, 'style="color:var(--mut)"')}<span class="ink2" style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${next}</span><span class="av s ${nextWho}">${nextWho.toUpperCase()}</span><span class="tag ${due[1]}">${due[0]}</span>`}</div></div>`;
};
const klienci = `<section class="frame" id="board">${rail("firmy")}<div class="main">${top(`<span class="crumbs" style="color:var(--ink)">Klienci</span>`)}
<div style="padding:24px 32px;display:flex;flex-direction:column;gap:20px;overflow:hidden">
<div class="row" style="gap:10px"><span class="h" style="font-size:26px;flex:1">Klienci</span>
<span class="tag el">Wszyscy 6</span><span class="tag" style="background:none">W drodze do startu 4</span><span class="tag" style="background:none">Reklama działa 2</span>
<span style="width:1px;height:22px;background:var(--line2);margin:0 4px"></span><button class="btn">${i("LayoutGrid", 15)}</button><button class="btn ghost">${i("List", 15)}</button><button class="btn pri">${i("Plus", 15)} Klient</button></div>
<div class="row mut" style="gap:6px;font-size:12.5px">${STEPS.map((t, k) => `<span>${t}</span>${k < STEPS.length - 1 ? i("ChevronRight", 13) : ""}`).join("")}</div>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:16px">
${pcard("Barowo", "Mobilny bar · Gdynia", "i", 7, "Start reklamy 4 marca, kampania na wesela", "i", ["", ""])}
${pcard("Agent w Kapeluszu", "Nieruchomości · Trójmiasto", "n", 7, "Reklama działa od 12 listopada", "n", ["", ""])}
${pcard("Studio Fala", "Szkoła surfingu · Hel", "i", 6, "Zaakceptować kreacje i uruchomić", "i", ["Jutro", "warn"])}
${pcard("Kwiaciarnia Lila", "Kwiaciarnia · Sopot", "a", 4, "Zdjęcia produktów i logo w dobrej jakości", "a", ["pt.", ""])}
${pcard("Moto Serwis Rumia", "Warsztat · Rumia", "a", 2, "Dostać akceptację oferty", "a", ["Spóźnione 2 d", "bad"])}
${pcard("Pracownia Dębowa", "Meble na wymiar · Gdańsk", "a", 1, "Wysłać ofertę po spotkaniu", "n", ["Dziś", "warn"])}
</div></div></div></section>`;

// ---------- 7. Szablon: okno-edytor z podglądem na żywo ----------
// Podgląd to prawdziwy szablon „papier” z sites/owoads/mail/szablon (te same pliki, które idą do Zoho).
const SZ = "../../../sites/owoads/mail/szablon/";
writeFileSync(`${DIR}podglad.html`, readFileSync(new URL(`${SZ}gotowe/papier-list-ivan.html`, import.meta.url), "utf8")
  .replaceAll('src="../img/', `src="${SZ}img/`)
  .replace("[Imię]", "Marto")
  .replace("dziękuję za rozmowę. Zapisuję najważniejsze rzeczy, żeby nic nam nie uciekło.", "dziękuję za szybką odpowiedź. Tak, rolkę z eventu możemy dodać do pakietu styczniowego.")
  .replace("[Tu piszesz normalnie, ile potrzebujesz.]", "Łączny budżet to 2 900 zł netto, w tym nagranie i montaż. Szczegóły są w załączniku.")
  .replace(/<body style="margin:0;background:#EDEDE8">/, '<body style="margin:0;background:#EDEDE8;zoom:.72">'));
const tb = (ic) => `<span style="width:30px;height:30px;border-radius:7px;display:grid;place-items:center;color:var(--ink2)">${i(ic, 16)}</span>`;
const lockRow = (t) => `<div class="row" style="gap:10px;padding:12px 14px;border:1px dashed var(--line2);border-radius:10px;color:var(--mut)">${i("Lock", 14)}<span style="flex:1">${t}</span><span style="font-size:12px">tylko w ustawieniach szablonu</span></div>`;
const szablon = poczta.replace("</section>", `<div class="shade"></div>
<div style="position:absolute;left:50%;top:44px;transform:translateX(-50%);width:1240px;height:812px;background:#121218;border:1px solid var(--line2);border-radius:16px;box-shadow:0 30px 90px rgba(0,0,0,.6);display:flex;flex-direction:column;overflow:hidden">
<div class="row" style="padding:14px 18px;border-bottom:1px solid var(--line);gap:12px">${i("LayoutTemplate", 18, 'style="color:var(--ell)"')}<b class="h" style="font-size:16px">Odpowiedź na ofertę</b><span class="tag">Szablon „papier”</span><span class="tag">Barowo</span><span style="flex:1"></span><span class="mut">do: Marta Wiśniewska · jako ivan@owoads.com</span>${i("X", 18, 'style="color:var(--mut)"')}</div>
<div style="flex:1;display:flex;min-height:0">
<div style="width:600px;border-right:1px solid var(--line);display:flex;flex-direction:column;padding:16px 18px;gap:12px">
<div class="row" style="gap:10px"><span class="mut" style="width:56px">Temat</span><div style="flex:1;height:36px;border:1px solid var(--line2);border-radius:9px;display:flex;align-items:center;padding:0 12px">Re: Oferta na styczeń, pytanie o budżet</div></div>
${lockRow("Nagłówek: logo OWO ADS")}
<div style="flex:1;border:1px solid var(--el);border-radius:12px;display:flex;flex-direction:column;box-shadow:0 0 0 3px rgba(43,43,255,.18)">
<div class="row" style="gap:2px;padding:6px 8px;border-bottom:1px solid var(--line)">${["Bold", "Italic", "Link", "List"].map(tb).join("")}<span style="width:1px;height:18px;background:var(--line2);margin:0 6px"></span>${tb("Image")}${tb("Paperclip")}<span style="flex:1"></span><span class="tag el">{imię}</span><span class="tag el">{firma}</span><span class="tag">${i("Plus", 12)} pole</span></div>
<div style="padding:16px 18px;line-height:1.7;font-size:14.5px">
<p>Cześć <span style="background:var(--elbg);color:var(--ell);border-radius:4px;padding:1px 4px;margin-right:-4px">Marto</span>,</p><br>
<p>dziękuję za szybką odpowiedź. Tak, rolkę z eventu możemy dodać do pakietu styczniowego.</p><br>
<p>Łączny budżet to 2 900 zł netto, w tym nagranie i montaż. Szczegóły są w załączniku.<span style="display:inline-block;width:1.5px;height:17px;background:var(--ink);vertical-align:-3px;margin-left:1px"></span></p><br>
<p>Jeśli coś jest niejasne, po prostu odpisz albo zadzwoń.</p><br><p>Pozdrawiam,</p></div></div>
<div class="row" style="gap:8px">
<div class="card row" style="padding:8px 12px;gap:10px">${i("FileText", 16, 'style="color:var(--bad)"')}<span><b style="font-weight:600">oferta-styczen.pdf</b><span class="mut" style="font-size:12px;display:block">240 KB</span></span>${i("X", 14, 'style="color:var(--mut)"')}</div>
<div style="flex:1;height:50px;border:1px dashed var(--line2);border-radius:10px;display:grid;place-items:center;color:var(--mut)">Przeciągnij pliki albo zdjęcia tutaj</div></div>
${lockRow("Podpis i stopka: Ivan Tarasiuk, kontakt")}
</div>
<div style="flex:1;display:flex;flex-direction:column;background:#0D0D12;min-width:0">
<div class="row" style="padding:10px 16px;gap:8px;border-bottom:1px solid var(--line)"><span class="sec" style="flex:1">${i("Eye", 14)} Podgląd na żywo</span><span class="tag el">${i("Monitor", 13)} Komputer</span><span class="tag" style="background:none">${i("Smartphone", 13)} Telefon</span></div>
<div style="flex:1;padding:18px;overflow:hidden;display:flex;justify-content:center"><iframe src="podglad.html" style="width:480px;height:100%;border:0;border-radius:10px;background:#EDEDE8"></iframe></div>
</div></div>
<div class="row" style="padding:12px 18px;border-top:1px solid var(--line);gap:10px"><span class="row mut" style="gap:6px">${i("Eye", 15)} Śledzenie otwarć i kliknięć</span><span style="flex:1"></span><button class="btn">${i("Clock", 15)} Wyślij później</button><button class="btn">Wstaw do odpowiedzi</button><button class="btn pri">${i("Send", 15)} Wyślij</button></div>
</div></section>`);

writeFileSync(
  `${DIR}makiety.html`,
  `<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8"><title>OWO Hub: makiety</title><style>${CSS}</style></head><body>
<div id="dzis">${dzis}</div><div id="firma">${firma}</div><div id="poczta">${poczta}</div><div id="cmdk">${cmdk}</div><div id="telefon">${phone}</div><div id="klienci">${klienci}</div><div id="szablon">${szablon}</div>
</body></html>`,
);
console.log("makiety.html gotowe");
