"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { BarChart3, Globe } from "lucide-react";
import type { Campaign, SeoSummary, Stats } from "@/lib/crm/queries";
import { Delta, EXPO, InfoDot, Land, Segmented, num, zl, zl2 } from "./kit";

/** Расширенная аналитика вкладки «Kampanie»: всё, что есть в данных рекламы и заявок. */

type Metric = "impressions" | "clicks" | "spend_grosze";
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toLocaleString("pl-PL", { maximumFractionDigits: 2 })}%` : "—");
const MON3 = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];
const dayLabel = (k: string) => `${Number(k.slice(8))} ${MON3[Number(k.slice(5, 7)) - 1]}`;

function Kpi({ label, value, tip }: { label: string; value: string; tip: string }) {
  return (
    <div className="grid gap-1">
      <dt className="cb-muted flex items-center gap-1 text-[12.5px]">{label} <InfoDot text={tip} /></dt>
      <dd className="m-0 text-[22px] font-semibold leading-none tracking-tight max-sm:text-[19px]">{value}</dd>
    </div>
  );
}

function AdDaily({ stats }: { stats: Stats }) {
  const [metric, setMetric] = useState<Metric>("impressions");
  const span = Math.max(1, Math.round((Date.parse(stats.to) - Date.parse(stats.from)) / 864e5));
  const keys = Array.from({ length: span }, (_, i) => new Date(Date.parse(`${stats.from}T00:00:00Z`) + i * 864e5).toISOString().slice(0, 10));
  const data = keys.map((k) => stats.adDaily.find((d) => d.day === k)?.[metric] ?? 0);
  const max = Math.max(1, ...data);
  const fmt = metric === "spend_grosze" ? zl : num;
  const total = data.reduce((a, b) => a + b, 0);
  return (
    <>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="grid gap-0.5">
          <h2 className="text-[15px] font-semibold">Reklama dzień po dniu</h2>
          <span className="cb-faint text-[12.5px]">razem: {fmt(total)}</span>
        </span>
        <Segmented<Metric>
          small
          label="Miara"
          value={metric}
          onChange={setMetric}
          items={[{ id: "impressions", label: "Wyświetlenia" }, { id: "clicks", label: "Kliknięcia" }, { id: "spend_grosze", label: "Wydatki" }]}
        />
      </header>
      {stats.adDaily.length ? (
        <div className="flex h-[180px] items-end gap-[3px]" role="img" aria-label={`Wykres: ${metric}`}>
          {data.map((v, i) => (
            <span key={keys[i]} className="group relative flex h-full flex-1 items-end justify-center" title={`${dayLabel(keys[i]!)}: ${fmt(v)}`}>
              <motion.span
                className="w-full max-w-[16px] rounded-t-[5px] bg-[var(--cb-primary)]"
                initial={{ height: 0 }}
                animate={{ height: `${Math.max(v ? 3 : 0, (v / max) * 100)}%` }}
                transition={{ duration: 0.7, ease: EXPO, delay: i * 0.01 }}
              />
            </span>
          ))}
        </div>
      ) : (
        <p className="cb-muted py-10 text-center text-[13px]">Brak danych z kont reklamowych w tym okresie.</p>
      )}
      {stats.adDaily.length > 0 && (
        <div className="cb-faint mt-2 flex justify-between text-[11px]">
          <span>{dayLabel(keys[0]!)}</span>
          <span>{dayLabel(keys[keys.length - 1]!)}</span>
        </div>
      )}
    </>
  );
}

function Bars({ title, rows, empty }: { title: string; rows: { label: string; n: number }[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <>
      <h2 className="mb-3 text-[15px] font-semibold">{title}</h2>
      {rows.length ? (
        <ul className="m-0 grid list-none gap-2.5 p-0">
          {rows.map((r) => (
            <li key={r.label} className="grid gap-1">
              <span className="flex justify-between gap-3 text-[13px]">
                <span className="truncate">{r.label}</span>
                <b className="font-semibold">{num(r.n)}</b>
              </span>
              <span className="cb-well block h-1.5 overflow-hidden rounded-full">
                <motion.span className="block h-full rounded-full bg-[var(--cb-primary)]" initial={{ width: 0 }} animate={{ width: `${(r.n / max) * 100}%` }} transition={{ duration: 0.8, ease: EXPO }} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cb-muted text-[13px]">{empty}</p>
      )}
    </>
  );
}

function Hours({ hours }: { hours: { h: number; n: number }[] }) {
  const data = Array.from({ length: 24 }, (_, h) => hours.find((x) => x.h === h)?.n ?? 0);
  const max = Math.max(1, ...data);
  const best = data.indexOf(Math.max(...data));
  return (
    <>
      <header className="mb-3 grid gap-0.5">
        <h2 className="text-[15px] font-semibold">Godziny zgłoszeń</h2>
        <span className="cb-faint text-[12.5px]">{data.some(Boolean) ? `najwięcej ok. ${best}:00–${best + 1}:00` : "brak zgłoszeń"}</span>
      </header>
      <div className="flex h-[110px] items-end gap-[2px]">
        {data.map((v, h) => (
          <span key={h} className="flex h-full flex-1 items-end" title={`${h}:00 — ${v}`}>
            <motion.span className={`w-full rounded-t-[3px] ${h === best && v ? "bg-[var(--cb-up)]" : "bg-[var(--cb-c5)]"}`} initial={{ height: 0 }} animate={{ height: `${Math.max(v ? 4 : 1, (v / max) * 100)}%` }} transition={{ duration: 0.6, ease: EXPO, delay: h * 0.01 }} />
          </span>
        ))}
      </div>
      <div className="cb-faint mt-1.5 flex justify-between text-[11px]"><span>0:00</span><span>12:00</span><span>23:00</span></div>
    </>
  );
}

function CampaignStats({ rows }: { rows: Campaign[] }) {
  if (!rows.length) return <p className="cb-muted px-5 pb-6 text-[13px] max-sm:px-4">Brak kampanii w tym okresie.</p>;
  const th = "border-b border-[var(--cb-line)] px-3 py-2.5 font-semibold whitespace-nowrap";
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
        <thead className="cb-muted text-[12px]">
          <tr>
            <th scope="col" className={`${th} pl-5`}>Kampania</th>
            <th scope="col" className={`${th} text-right`}>Wyświetlenia</th>
            <th scope="col" className={`${th} text-right`}>Kliknięcia</th>
            <th scope="col" className={`${th} text-right`}>CTR</th>
            <th scope="col" className={`${th} text-right`}>CPC</th>
            <th scope="col" className={`${th} text-right`}>CPM</th>
            <th scope="col" className={`${th} text-right`}>Leady Meta/Google</th>
            <th scope="col" className={`${th} text-right`}>Leady w CRM</th>
            <th scope="col" className={`${th} pr-5 text-right`}>Koszt leada</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={`${c.platform}-${c.campaign_id}`} className="border-b border-[var(--cb-line)] last:border-b-0">
              <td className="max-w-[240px] truncate py-2.5 pl-5 pr-3 font-semibold">{c.campaign_name}</td>
              <td className="px-3 text-right">{num(c.impressions)}</td>
              <td className="px-3 text-right">{num(c.clicks)}</td>
              <td className="px-3 text-right">{pct(c.clicks, c.impressions)}</td>
              <td className="px-3 text-right">{c.clicks ? zl2(c.spend_grosze / c.clicks) : "—"}</td>
              <td className="px-3 text-right">{c.impressions ? zl2((c.spend_grosze / c.impressions) * 1000) : "—"}</td>
              <td className="px-3 text-right">{num(c.platform_leads)}</td>
              <td className="px-3 text-right">{num(c.crm_leads)}</td>
              <td className="pl-3 pr-5 text-right">{c.crm_leads ? zl2(c.spend_grosze / c.crm_leads) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const change = (a: number, b: number) => (b ? (a - b) / b : 0);
const pos = (v: number | null) => (v == null ? "—" : v.toLocaleString("pl-PL", { maximumFractionDigits: 1 }));

/** Google Search Console: średnia pozycja, wyświetlenia i kliknięcia z wyszukiwarki + stan mapy witryny. */
function Seo({ seo }: { seo: SeoSummary | null }) {
  const head = (
    <header className="mb-4 flex items-center gap-2">
      <Globe size={16} aria-hidden="true" />
      <h2 className="text-[15px] font-semibold">Widoczność strony w Google</h2>
    </header>
  );
  if (!seo)
    return (
      <>
        {head}
        <p className="cb-muted m-0 text-[13px]">Podłącz stronę w Ustawienia → Reklama → Search Console. Pojawią się tu średnia pozycja w Google, wyświetlenia i kliknięcia z wyszukiwarki.</p>
      </>
    );
  const { cur, prev } = seo;
  // Pozycja: mniej = lepiej, więc zmianę pokazujemy odwrotnie (spadek liczby = wzrost w Google).
  const posUp = cur.position != null && prev.position != null && prev.position ? (prev.position - cur.position) / prev.position : 0;
  const st = seo.status;
  return (
    <>
      {head}
      <dl className="m-0 grid grid-cols-3 gap-4 max-sm:gap-3">
        <div className="grid gap-1">
          <dt className="cb-muted flex items-center gap-1 text-[12.5px]">Śr. pozycja <InfoDot text="Średnie miejsce strony w wynikach Google (ważone wyświetleniami). Mniej = wyżej w Google." /></dt>
          <dd className="m-0 flex flex-wrap items-baseline gap-2 text-[22px] font-semibold leading-none tracking-tight max-sm:text-[19px]">{pos(cur.position)}{posUp !== 0 && <Delta v={posUp} />}</dd>
        </div>
        <div className="grid gap-1">
          <dt className="cb-muted flex items-center gap-1 text-[12.5px]">Wyświetlenia <InfoDot text="Ile razy strona pokazała się w wynikach wyszukiwania Google." /></dt>
          <dd className="m-0 flex flex-wrap items-baseline gap-2 text-[22px] font-semibold leading-none tracking-tight max-sm:text-[19px]">{num(cur.impressions)}{prev.impressions > 0 && <Delta v={change(cur.impressions, prev.impressions)} />}</dd>
        </div>
        <div className="grid gap-1">
          <dt className="cb-muted flex items-center gap-1 text-[12.5px]">Kliknięcia <InfoDot text="Ile osób weszło na stronę z wyników Google (bez reklam)." /></dt>
          <dd className="m-0 flex flex-wrap items-baseline gap-2 text-[22px] font-semibold leading-none tracking-tight max-sm:text-[19px]">{num(cur.clicks)}{prev.clicks > 0 && <Delta v={change(cur.clicks, prev.clicks)} />}</dd>
        </div>
      </dl>
      <p className={`m-0 mt-4 border-t border-[var(--cb-line)] pt-3 text-[12.5px] ${seo.error ? "text-[var(--cb-down)]" : "cb-faint"}`}>
        {seo.error
          ? seo.error
          : [
              st ? (st.errors || st.warnings ? `Mapa witryny: błędy ${st.errors}, ostrzeżenia ${st.warnings}` : st.sitemaps ? "Mapa witryny bez błędów" : "Brak mapy witryny w Search Console") : null,
              seo.lastDay ? `dane do ${Number(seo.lastDay.slice(8))}.${seo.lastDay.slice(5, 7)} (Google podaje je z 2–3 dniowym opóźnieniem)` : "Google nie ma jeszcze danych za ten okres",
            ].filter(Boolean).join(" · ")}
      </p>
    </>
  );
}

export function CampaignDetails({ stats, rows }: { stats: Stats; rows: Campaign[] }) {
  const s = (k: keyof Campaign) => rows.reduce((a, c) => a + Number(c[k] ?? 0), 0);
  const spend = s("spend_grosze");
  const imp = s("impressions");
  const clicks = s("clicks");
  const pLeads = s("platform_leads");
  const crm = s("crm_leads");
  return (
    <div className="grid grid-cols-12 gap-4 max-sm:gap-3">
      <Land i={1} className="cb-pane col-span-12 p-5 max-sm:p-4" label="Wskaźniki reklam">
        <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4 xl:grid-cols-8">
          <Kpi label="Wyświetlenia" value={num(imp)} tip="Ile razy reklamy pokazały się ludziom." />
          <Kpi label="Kliknięcia" value={num(clicks)} tip="Ile razy ktoś kliknął reklamę." />
          <Kpi label="CTR" value={pct(clicks, imp)} tip="Jaki procent wyświetleń kończy się kliknięciem. Więcej = reklama lepiej przyciąga." />
          <Kpi label="CPC" value={clicks ? zl2(spend / clicks) : "—"} tip="Średni koszt jednego kliknięcia." />
          <Kpi label="CPM" value={imp ? zl2((spend / imp) * 1000) : "—"} tip="Koszt 1000 wyświetleń reklamy." />
          <Kpi label="Leady wg platform" value={num(pLeads)} tip="Ile zgłoszeń policzyły same Meta/Google." />
          <Kpi label="Leady w CRM" value={num(crm)} tip="Ile zgłoszeń z linków kampanii doszło do CRM." />
          <Kpi label="Klik → lead" value={pct(crm, clicks)} tip="Jaki procent kliknięć zamienia się w zgłoszenie na stronie." />
        </dl>
      </Land>

      <Land i={2} className="cb-pane col-span-12 p-5 max-sm:p-4" label="Reklama dzień po dniu">
        <AdDaily stats={stats} />
      </Land>
      <Land i={4} className="cb-pane col-span-12 overflow-hidden xl:col-span-8" label="Kampanie szczegółowo">
        <header className="flex items-center gap-2 px-5 pb-3 pt-5 max-sm:px-4">
          <BarChart3 size={16} aria-hidden="true" />
          <h2 className="text-[15px] font-semibold">Kampanie szczegółowo</h2>
        </header>
        <CampaignStats rows={rows} />
      </Land>
      <Land i={5} className="cb-pane col-span-12 p-5 max-sm:p-4 xl:col-span-4" label="Godziny zgłoszeń">
        <Hours hours={stats.hours} />
      </Land>
    </div>
  );
}

/** Zakładka „Strona”: widoczność w Google (Search Console) i strony, z których przychodzą zgłoszenia. */
export function SiteView({ stats }: { stats: Stats }) {
  return (
    <div className="grid grid-cols-12 gap-4 max-sm:gap-3">
      <Land i={1} className="cb-pane col-span-12 p-5 max-sm:p-4" label="Widoczność w Google">
        <Seo seo={stats.seo} />
      </Land>
      <Land i={2} className="cb-pane col-span-12 p-5 max-sm:p-4 xl:col-span-6" label="Strony wejścia">
        <Bars title="Z jakich stron przyszły zgłoszenia" rows={stats.pages.map((r) => ({ ...r, label: r.label === "/" ? "Strona główna" : r.label }))} empty="Brak zgłoszeń w tym okresie." />
      </Land>
      <Land i={3} className="cb-pane col-span-12 p-5 max-sm:p-4 xl:col-span-6" label="Godziny zgłoszeń">
        <Hours hours={stats.hours} />
      </Land>
    </div>
  );
}
