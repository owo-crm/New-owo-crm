"use client";
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ChevronLeft, ChevronRight, Megaphone, Plug } from "lucide-react";
import type { AdBalanceRow, Campaign, Platform, Stats } from "@/lib/crm/queries";
import { CampaignDetails, SiteView } from "./campaign-details";
import { Count, Delta, EXPO, IN_OUT, InfoDot, Land, Segmented, num, useSize, zl, zl2 } from "./kit";

const MONTHS = ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"];
const MON3 = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];
const PLATFORM: Record<Platform, string> = { meta: "Meta Ads", google: "Google Ads", manual: "Ręcznie" };
type Filter = "all" | "meta" | "google" | "strona";
type Period = "7" | "31" | "m";

const shift = (month: string, d: number) => {
  const [y, m] = month.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + d, 1));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
};
const ratio = (a: number, b: number) => (b > 0 ? (a - b) / b : 0);
const sum = (c: Campaign[], k: keyof Campaign) => c.reduce((s, x) => s + Number(x[k] || 0), 0);
const fillY = (v: number, max: number) => (1 - Math.min(1, max ? v / max : 0)) * 100;

function Tile({ i, tone, label, tip, value, format, delta, invert = false, foot }: {
  i: number; tone: "sky" | "mint" | "lemon" | "coral"; label: string; tip: string; value: number; format: (n: number) => string; delta: number | null; invert?: boolean; foot: string;
}) {
  return (
    <motion.article
      className={`cb-tile cb-${tone} grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.2 + i * 0.08 }}
      whileHover={{ y: -3 }}
    >
      <h2 className="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">{label} <InfoDot text={tip} /></h2>
      <p className="whitespace-nowrap text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[21px]">
        <Count value={value} format={format} duration={1.3} delay={0.35} />
      </p>
      <p className="cb-faint flex flex-wrap items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-[12.5px]">
        {delta !== null && <Delta v={invert ? -delta : delta} />}
        <span className="max-sm:hidden">{foot}</span>
      </p>
    </motion.article>
  );
}

/** Заявки по дням: столбики со штриховкой и «линза», которая едет за курсором. */
function DailyChart({ from, to, daily }: { from: string; to: string; daily: { day: string; n: number }[] }) {
  const span = Math.round((Date.parse(to) - Date.parse(from)) / 864e5);
  const keys = Array.from({ length: span }, (_, i) => new Date(Date.parse(`${from}T00:00:00Z`) + i * 864e5).toISOString().slice(0, 10));
  const days = keys.length;
  const data = keys.map((k) => daily.find((d) => d.day === k)?.n ?? 0);
  const label = (i: number) => {
    const k = keys[Math.max(0, Math.min(days - 1, i))] ?? from;
    return `${Number(k.slice(8))} ${MON3[Number(k.slice(5, 7)) - 1]}`;
  };
  const max = Math.max(4, ...data);
  const top = Math.ceil(max / 4) * 4;
  const todayKey = new Date().toISOString().slice(0, 10);
  const lastDay = Math.max(1, keys.filter((k) => k <= todayKey).length);
  const best = data.reduce((b, v, i) => (v > (data[b] ?? 0) ? i : b), 0);
  const [shown, setShown] = useState(Math.max(0, lastDay - 1));
  const colsRef = useRef<HTMLDivElement>(null);
  const [plotRef, plot] = useSize<HTMLDivElement>();
  const H = plot.h || 220;
  const v = data[shown] ?? 0;
  const tipY = Math.max(-6, (H * fillY(v, top)) / 100 - 74);
  const pick = (x: number) => {
    const box = colsRef.current?.getBoundingClientRect();
    if (!box?.width) return;
    setShown(Math.max(0, Math.min(days - 1, Math.floor(((x - box.left) / box.width) * days))));
  };
  const total = data.reduce((a, b) => a + b, 0);
  return (
    <>
      <header className="mb-3.5 flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">Zgłoszenia dzień po dniu <InfoDot text="Wszystkie zgłoszenia z formularzy, także te bez kampanii." /></h2>
        <span className="cb-faint text-[12.5px]">{num(total)} w okresie · najlepszy dzień: {label(best)}</span>
      </header>
      <div className="relative pb-7">
        <div ref={plotRef} className="relative h-[220px] max-sm:h-[190px]">
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="relative h-0 pl-8">
                <motion.i className="block origin-left border-t border-dashed border-[var(--cb-line-2)]" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 1.1, ease: EXPO, delay: 0.4 + i * 0.06 }} />
                <span className="cb-faint absolute -top-2 left-0 w-6 text-right text-[11px]">{Math.round(top * (1 - i / 4))}</span>
              </div>
            ))}
          </div>
          <div
            ref={colsRef}
            role="img"
            aria-label={`Zgłoszenia w okresie: ${total}`}
            className="absolute inset-y-0 left-8 right-0 grid"
            style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}
            onPointerMove={(e) => pick(e.clientX)}
            onClick={(e) => pick(e.clientX)}
          >
            <motion.div
              className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center"
              style={{ width: `calc(100% / ${days})` }}
              initial={false}
              animate={{ x: `${shown * 100}%` }}
              transition={{ duration: 0.45, ease: EXPO }}
              aria-hidden="true"
            >
              <span className="relative h-full w-[min(14px,72%)] overflow-hidden rounded-full">
                <motion.span className="cb-lens absolute inset-0 rounded-full" initial={{ y: "100%" }} animate={{ y: `${fillY(v, top)}%` }} transition={{ duration: 0.55, ease: EXPO }} />
              </span>
            </motion.div>
            {data.map((n, i) => (
              <span key={i} className="relative flex h-full justify-center">
                <span className="relative h-full w-[min(14px,72%)] overflow-hidden rounded-full">
                  <motion.span className="cb-hatch absolute inset-0 rounded-full" initial={{ y: "100%" }} animate={{ y: `${fillY(n, top)}%` }} transition={{ duration: 1, ease: EXPO, delay: 0.45 + i * 0.015 }} />
                </span>
                {(days <= 7 || i === 0 || (i + 1) % 5 === 0) && <span className={`absolute -bottom-[25px] whitespace-nowrap text-[11px] ${i === shown ? "font-semibold" : "cb-faint"}`}>{days <= 7 ? label(i) : Number(keys[i]!.slice(8))}</span>}
              </span>
            ))}
            <motion.div className="pointer-events-none absolute left-0 top-0 z-[3]" style={{ width: `calc(100% / ${days})` }} initial={false} animate={{ x: `${shown * 100}%`, y: tipY }} transition={{ duration: 0.45, ease: EXPO }} aria-hidden="true">
              <motion.div className="cb-tip absolute left-1/2 top-0 min-w-[120px] rounded-xl px-3 py-2 text-xs" initial={false} animate={{ x: `-${10 + (shown / Math.max(1, days - 1)) * 80}%` }} transition={{ duration: 0.45, ease: EXPO }}>
                <p className="font-semibold">{label(shown)}</p>
                <p className="opacity-75">{v} {v === 1 ? "zgłoszenie" : v > 1 && v < 5 ? "zgłoszenia" : "zgłoszeń"}</p>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </div>
    </>
  );
}

const GAP = 1.4;
function Sources({ sources }: { sources: { label: string; n: number }[] }) {
  const total = sources.reduce((a, b) => a + b.n, 0);
  const [focus, setFocus] = useState(-1);
  const segs = sources.reduce<{ start: number; len: number }[]>((out, p) => {
    const last = out[out.length - 1];
    out.push({ start: last ? last.start + last.len : 0, len: total ? (p.n / total) * 100 : 0 });
    return out;
  }, []);
  const k = focus < 0 ? 0 : focus;
  const p = sources[k];
  return (
    <>
      <header className="mb-3.5 flex min-h-8 items-center">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">Skąd przychodzą <InfoDot text="Źródło z linku reklamy (utm_source) albo nazwa formularza." /></h2>
      </header>
      {!total ? (
        <p className="cb-faint py-10 text-center text-[13px]">Brak zgłoszeń w tym okresie.</p>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_150px] items-center gap-[18px] max-sm:grid-cols-1">
          <ul className="m-0 grid list-none gap-0.5 p-0">
            {sources.map((s, i) => (
              <li key={s.label}>
                <button
                  type="button"
                  onPointerEnter={() => setFocus(i)}
                  onPointerLeave={() => setFocus(-1)}
                  onFocus={() => setFocus(i)}
                  onBlur={() => setFocus(-1)}
                  className={`-ml-2 flex w-full items-center gap-[9px] rounded-[9px] px-2 py-1.5 transition-[background-color,opacity] hover:bg-[var(--cb-well)] ${focus >= 0 && focus !== i ? "opacity-40" : ""}`}
                >
                  <i className="h-2.5 w-2.5 flex-none rounded-[3px]" style={{ background: `var(--cb-c${(i % 5) + 1})` }} />
                  <span className="cb-muted flex-1 truncate text-left text-[12.5px]">{s.label}</span>
                  <b className="text-[12.5px] font-semibold">{s.n}</b>
                </button>
              </li>
            ))}
          </ul>
          <div className="relative aspect-square w-[150px] max-sm:row-start-1 max-sm:justify-self-center">
            <svg viewBox="0 0 160 160" className="block h-full w-full overflow-visible" role="img" aria-label="Źródła zgłoszeń">
              <circle cx="80" cy="80" r="62" fill="none" stroke="var(--cb-well)" strokeWidth={20} />
              {segs.map((s, i) => (
                <motion.circle
                  key={i}
                  cx="80"
                  cy="80"
                  r="62"
                  fill="none"
                  strokeWidth={20}
                  stroke={`var(--cb-c${(i % 5) + 1})`}
                  initial={{ pathLength: 0, rotate: -90 }}
                  animate={{ pathLength: Math.max(0, s.len - (segs.length > 1 ? GAP : 0)) / 100, rotate: -90 + (s.start + GAP / 2) * 3.6, opacity: focus < 0 || focus === i ? 1 : 0.32 }}
                  transition={{ pathLength: { duration: 1.1, ease: IN_OUT, delay: 0.6 + i * 0.15 }, rotate: { duration: 1.1, ease: IN_OUT, delay: 0.6 + i * 0.15 }, default: { duration: 0.4 } }}
                  style={{ originX: "50%", originY: "50%" }}
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
              <b className="text-[24px] font-semibold leading-[1.1]">{p ? Math.round((p.n / total) * 100) : 0}%</b>
              <small className="cb-faint mx-auto block max-w-[76px] truncate text-xs">{p?.label}</small>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function CampaignTable({ rows }: { rows: Campaign[] }) {
  return (
    <div className="cb-scroll overflow-x-auto">
      <table className="w-full border-collapse text-[13.5px]">
        <thead>
          <tr className="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
            <th scope="col" className="border-b border-[var(--cb-line)] py-2.5 pl-5 pr-3.5 font-semibold max-sm:pl-4">Kampania</th>
            <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold">Wydatki</th>
            <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold max-md:hidden">Kliknięcia</th>
            <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold">Leady</th>
            <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold max-sm:hidden">Koszt leada</th>
            <th scope="col" className="border-b border-[var(--cb-line)] py-2.5 pl-3.5 pr-5 text-right font-semibold max-md:hidden">Klienci</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c, i) => (
            <motion.tr key={`${c.platform}-${c.campaign_id}`} className="cb-row border-b border-[var(--cb-line)] last:border-b-0" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 + Math.min(i, 10) * 0.035 }}>
              <td className="h-[52px] py-1.5 pl-5 pr-3.5 max-sm:pl-4">
                <b className="block max-w-[260px] truncate font-semibold">{c.campaign_name || c.campaign_id}</b>
                <small className="cb-faint inline-flex items-center gap-1.5 text-xs">
                  <span className="h-2 w-2 rounded-full" style={{ background: c.platform === "meta" ? "var(--cb-c1)" : c.platform === "google" ? "var(--cb-c4)" : "var(--cb-c2)" }} aria-hidden="true" />
                  {PLATFORM[c.platform]}
                </small>
              </td>
              <td className="whitespace-nowrap px-3.5 py-1.5 text-right font-semibold">{zl(c.spend_grosze)}</td>
              <td className="cb-muted whitespace-nowrap px-3.5 py-1.5 text-right max-md:hidden">{num(c.clicks)}</td>
              <td className="whitespace-nowrap px-3.5 py-1.5 text-right">{c.crm_leads}</td>
              <td className="whitespace-nowrap px-3.5 py-1.5 text-right max-sm:hidden">{c.crm_leads ? zl2(c.spend_grosze / c.crm_leads) : "—"}</td>
              <td className="whitespace-nowrap py-1.5 pl-3.5 pr-5 text-right max-md:hidden">{c.won}</td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Karta „Konto reklamowe”: ile zostało na koncie Meta (przedpłata), ile do zapłaty i limit. */
function BalanceCard({ rows }: { rows: AdBalanceRow[] }) {
  if (!rows.length) return null;
  const money = (g: number) => zl2(g);
  return (
    <section aria-label="Konto reklamowe" className="grid gap-3 px-1">
      {rows.map((r) => {
        const b = r.balance;
        const when = r.balance_at ? new Date(r.balance_at).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" }) : "";
        if (!b || "error" in b && b.error)
          return <p key={r.name} className="cb-muted text-[13px]"><b>{r.name}</b>: nie udało się pobrać balansu z Meta.</p>;
        const ok = b as Exclude<typeof b, { error: string }>;
        const main = ok.prepaid
          ? ok.availableGrosze !== null ? { label: "Zostało na koncie", value: money(ok.availableGrosze) } : { label: "Środki na koncie", value: ok.funding ?? "—" }
          : { label: "Do zapłaty (od ostatniego obciążenia)", value: money(ok.unbilledGrosze) };
        const low = ok.prepaid && ok.availableGrosze !== null && ok.availableGrosze < 10000;
        return (
          <div key={r.name} className="flex flex-wrap items-end justify-between gap-3">
            <span className="grid gap-0.5">
              <span className="cb-muted text-[12.5px]">{r.name} · Meta · {main.label}</span>
              <b className={`text-[28px] font-semibold leading-none tracking-tight ${low ? "text-[#c0392b]" : ""}`}>{main.value}</b>
              {low && <span className="text-[12.5px] text-[#c0392b]">Mało środków — doładuj konto, żeby reklamy się nie zatrzymały.</span>}
            </span>
            <span className="cb-muted grid gap-0.5 text-right text-[12.5px]">
              {when && <span>Aktualizacja: {when}</span>}
            </span>
          </div>
        );
      })}
    </section>
  );
}

export function CampaignsView({ stats, accounts, balances = [] }: { stats: Stats; accounts: number; balances?: AdBalanceRow[] }) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<"main" | "more">("main");
  const { report, prev, month } = stats;
  const isMonth = month.includes("-");
  const [y, m] = (isMonth ? month : new Date().toISOString().slice(0, 7)).split("-").map(Number);
  const prevLabel = isMonth ? "vs poprzedni miesiąc" : `vs poprzednie ${month} dni`;
  const pick = (c: Campaign[]) => (filter === "all" || filter === "strona" ? c : c.filter((x) => x.platform === filter));
  const platformName = filter === "meta" ? "Meta" : filter === "google" ? "Google" : null;
  const cur = useMemo(() => pick(report.campaigns), [report, filter]); // eslint-disable-line react-hooks/exhaustive-deps
  const old = useMemo(() => pick(prev.campaigns), [prev, filter]); // eslint-disable-line react-hooks/exhaustive-deps
  const spend = sum(cur, "spend_grosze");
  const leads = sum(cur, "crm_leads");
  const won = sum(cur, "won");
  const clicks = sum(cur, "clicks");
  const pSpend = sum(old, "spend_grosze");
  const pLeads = sum(old, "crm_leads");
  const cpl = leads ? spend / leads : 0;
  const pCpl = pLeads ? pSpend / pLeads : 0;
  const nowMonth = new Date().toISOString().slice(0, 7);
  const curMonth = isMonth ? month : nowMonth;
  const go = (d: number) => router.push(`/crm?m=${shift(curMonth, d)}`, { scroll: false });
  const setPeriod = (p: Period) => router.push(p === "m" ? `/crm?m=${nowMonth}` : `/crm?p=${p}`, { scroll: false });

  return (
    <div className="flex flex-col gap-4">
      <motion.div className="flex flex-wrap items-center justify-between gap-2.5" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }}>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>div]:flex-1">
          {filter !== "strona" && <Segmented<"main" | "more"> label="Widok" value={view} onChange={setView} items={[{ id: "main", label: "Przegląd" }, { id: "more", label: "Szczegóły" }]} />}
          <Segmented<Filter> label="Platforma" value={filter} onChange={setFilter} items={[{ id: "all", label: "Wszystkie" }, { id: "meta", label: "Meta" }, { id: "google", label: "Google" }, { id: "strona", label: "Strona" }]} />
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          <Segmented<Period> label="Okres" value={isMonth ? "m" : (month as Period)} onChange={setPeriod} items={[{ id: "7", label: "7 dni" }, { id: "31", label: "31 dni" }, { id: "m", label: "Miesiąc" }]} />
        {isMonth && <div className="flex items-center gap-1 max-sm:w-full max-sm:justify-between">
          <button type="button" className="cb-btn cb-btn-sm w-[34px] px-0" onClick={() => go(-1)} aria-label="Poprzedni miesiąc"><ChevronLeft size={16} aria-hidden="true" /></button>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={month} className="min-w-[140px] text-center text-[13.5px] font-semibold" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
              {MONTHS[m - 1]} {y}
            </motion.span>
          </AnimatePresence>
          <button type="button" className="cb-btn cb-btn-sm w-[34px] px-0" onClick={() => go(1)} disabled={month >= nowMonth} aria-label="Następny miesiąc"><ChevronRight size={16} aria-hidden="true" /></button>
        </div>}
        </div>
      </motion.div>

      {accounts === 0 && (
        <Land i={0} className="cb-ocean flex flex-wrap items-center gap-4 p-5" label="Podłącz reklamy">
          <span className="grid h-11 w-11 flex-none place-items-center rounded-[13px] bg-white/15"><Plug size={20} aria-hidden="true" /></span>
          <span className="grid min-w-0 flex-1 basis-[240px] gap-0.5">
            <b className="text-[15px] font-semibold">Podłącz Meta Ads i Google Ads</b>
            <span className="cb-muted text-[13px]">Dodaj konta reklamowe w ustawieniach — wydatki i kliknięcia będą się pobierać same, a zgłoszenia przypiszą się do kampanii po utm_campaign.</span>
          </span>
          <Link href="/crm/ustawienia" className="cb-btn bg-white text-[#121212] shadow-none hover:bg-white/90">Ustawienia <ArrowRight size={15} aria-hidden="true" /></Link>
        </Land>
      )}

      {(filter === "all" || filter === "meta") && <BalanceCard rows={balances} />}

      {filter === "strona" ? <SiteView stats={stats} /> : view === "more" ? <CampaignDetails stats={stats} rows={cur} /> : <>
      <section aria-label="Najważniejsze liczby" className="grid grid-cols-2 gap-4 max-sm:gap-2.5 xl:grid-cols-4">
        <Tile i={0} tone="sky" label="Wydatki" tip="Ile kosztowały reklamy w tym miesiącu." value={spend} format={zl} delta={pSpend ? ratio(spend, pSpend) : null} foot={prevLabel} />
        <Tile i={1} tone="mint" label="Leady z reklam" tip="Zgłoszenia, które przyszły z linku kampanii." value={leads} format={num} delta={pLeads ? ratio(leads, pLeads) : null} foot={prevLabel} />
        <Tile i={2} tone="lemon" label="Koszt leada" tip="Wydatki podzielone przez liczbę leadów. Im mniej, tym lepiej." value={cpl} format={zl2} delta={pCpl && cpl ? ratio(cpl, pCpl) : null} invert foot="mniej = lepiej" />
        <Tile i={3} tone="coral" label="Klienci" tip="Leady z reklam, które zostały klientami." value={won} format={num} delta={null} foot={leads ? `${Math.round((won / leads) * 100)}% leadów` : "brak leadów"} />
      </section>

      <div className="grid grid-cols-12 gap-4 max-sm:gap-3">
        {/* Wykres i źródła liczą wszystkie zgłoszenia — w zakładce Meta/Google ich nie pokazujemy. */}
        {!platformName && (
        <Land i={2} className="cb-pane col-span-12 p-5 max-sm:p-4 xl:col-span-8" label="Zgłoszenia dzień po dniu">
          <DailyChart key={`${stats.from}-${stats.to}`} from={stats.from} to={stats.to} daily={stats.daily} />
        </Land>
        )}
        <Land i={3} className={`cb-ocean col-span-12 flex flex-col gap-4 p-5 max-sm:p-4 xl:col-span-4 ${platformName ? "xl:order-last" : ""}`} label="W skrócie">
          <h2 className="text-[15px] font-semibold">{isMonth ? "Miesiąc" : `${month} dni`} w skrócie</h2>
          <div>
            {platformName ? (
              <>
                <p className="text-[40px] font-semibold leading-none tracking-[-0.035em]"><Count value={leads} format={num} /></p>
                <p className="cb-muted mt-1.5 flex items-center gap-1.5 text-[12.5px]">leadów z {platformName} {pLeads ? <Delta v={ratio(leads, pLeads)} /> : null}</p>
              </>
            ) : (
              <>
                <p className="text-[40px] font-semibold leading-none tracking-[-0.035em]"><Count value={stats.leadsTotal} format={num} /></p>
                <p className="cb-muted mt-1.5 flex items-center gap-1.5 text-[12.5px]">wszystkich zgłoszeń {stats.leadsPrev ? <Delta v={ratio(stats.leadsTotal, stats.leadsPrev)} /> : null}</p>
              </>
            )}
          </div>
          <dl className="m-0 mt-auto grid grid-cols-2 gap-3 border-t border-[var(--cb-line)] pt-4 text-[12.5px]">
            <div><dt className="cb-muted">Kliknięcia</dt><dd className="m-0 text-[17px] font-semibold">{num(clicks)}</dd></div>
            <div><dt className="cb-muted">Koszt kliknięcia</dt><dd className="m-0 text-[17px] font-semibold">{clicks ? zl2(spend / clicks) : "—"}</dd></div>
            <div><dt className="cb-muted">Grosze zarobione</dt><dd className="m-0 text-[17px] font-semibold">{zl(stats.earned)}</dd></div>
            <div><dt className="cb-muted">Kampanie</dt><dd className="m-0 text-[17px] font-semibold">{cur.length}</dd></div>
          </dl>
        </Land>
        <Land i={4} className="cb-pane col-span-12 overflow-hidden xl:col-span-8" label="Kampanie">
          <header className="flex items-center gap-2 px-5 pb-3 pt-5 max-sm:px-4"><h2 className="text-[15px] font-semibold">Kampanie</h2><span className="cb-faint text-[12.5px]">{cur.length}</span></header>
          {cur.length ? (
            <CampaignTable rows={cur} />
          ) : (
            <div className="cb-muted grid place-items-center gap-2 px-4 pb-12 pt-6 text-center">
              <span className="cb-well grid h-11 w-11 place-items-center rounded-full"><Megaphone size={18} aria-hidden="true" /></span>
              <b className="font-semibold text-[var(--cb-text)]">Brak kampanii w tym okresie</b>
              <span className="text-[13px]">Wydatki pojawią się po synchronizacji kont albo po wpisaniu ich ręcznie.</span>
            </div>
          )}
        </Land>
        {!platformName && (
        <Land i={5} className="cb-pane col-span-12 p-5 max-sm:p-4 xl:col-span-4" label="Źródła">
          <Sources sources={stats.sources} />
        </Land>
        )}
      </div>
      </>}
    </div>
  );
}
