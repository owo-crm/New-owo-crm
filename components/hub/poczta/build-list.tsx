"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { buildHref } from "@/lib/hub/poczta/href";
import { monthLabel, periodLabel, type Period } from "@/lib/hub/poczta/reports";
import type { ReportKind } from "@/lib/hub/raporty/report";
import { hueOf } from "../avatar";
import { Empty, Segmented } from "../ui";
import { useMail } from "./context";

export type BuildChip = "ready" | "sent" | "bounced" | "sending" | "unknown" | "incomplete" | "recipients" | "empty" | "elsewhere";
export type BuildRow = { id: string; name: string; chip: BuildChip; auto: boolean };

export const CHIP_TONE: Record<BuildChip, "ok" | "hold" | "urgent" | "accent" | undefined> = {
  ready: "accent", sent: "ok", bounced: "urgent", sending: undefined, unknown: "urgent", incomplete: "hold", recipients: "hold", empty: undefined, elsewhere: "ok",
};

/** Период сверху, под ним все клиенты и что с их рапортом. */
export function BuildClients({ rows, current, kind, period, previous, next }: {
  rows: BuildRow[]; current?: string; kind: ReportKind; period: Period; previous: string; next: string | null;
}) {
  const { copy } = useMail();
  const c = copy.build;
  const router = useRouter();
  const [busy, start] = useTransition();
  const go = (href: string) => start(() => router.push(href, { scroll: false }));
  return (
    <div className="flex min-h-0 min-w-0 flex-col" aria-busy={busy}>
      <div className="grid flex-none gap-3 border-b border-line p-3">
        <div className="flex items-center gap-1">
          <Link href="/poczta?f=raporty" aria-label={c.back} className="hub-btn hub-btn-ghost hub-btn-icon"><ArrowLeft size={18} strokeWidth={1.75} /></Link>
          <h1 className="hub-h text-[18px]">{c.title}</h1>
        </div>
        <Segmented
          label={c.period} value={kind} items={(["week", "month"] as const).map((id) => ({ id, label: c.kinds[id] }))}
          onChange={(id) => go(buildHref({ kind: id }))}
        />
        <div className="flex items-center justify-between gap-1">
          <button type="button" aria-label={c.previous} className="hub-btn hub-btn-ghost hub-btn-icon" onClick={() => go(buildHref({ kind, from: previous }))}>
            <ChevronLeft size={18} strokeWidth={1.75} />
          </button>
          <p className="min-w-0 truncate font-semibold first-letter:uppercase">{kind === "month" ? monthLabel(period.from.slice(0, 7)) : periodLabel(period)}</p>
          <button type="button" aria-label={c.next} disabled={!next} className="hub-btn hub-btn-ghost hub-btn-icon" onClick={() => next && go(buildHref({ kind, from: next }))}>
            <ChevronRight size={18} strokeWidth={1.75} />
          </button>
        </div>
      </div>
      {rows.length ? (
        <ul aria-label={c.clients} className={`hub-scroll min-h-0 flex-1 overflow-y-auto transition-opacity duration-150 ${busy ? "opacity-60" : ""}`}>
          {rows.map((r) => (
            <li key={r.id} className="border-b border-line last:border-0">
              <Link
                href={buildHref({ client: r.id, kind, from: period.from })} prefetch={false} scroll={false} aria-current={r.id === current ? "true" : undefined}
                className={`hub-row flex items-center gap-3 px-4 py-3 ${r.id === current ? "lg:bg-surface-2" : ""}`}
              >
                <span aria-hidden className="hub-av" style={{ "--h": hueOf(r.name), width: 34, height: 34, fontSize: 13.5 } as React.CSSProperties}>
                  {r.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate font-semibold">{r.name}</span>
                    {r.auto && <RefreshCw role="img" aria-label={c.auto} size={13} strokeWidth={2} className="flex-none text-ink-faint" />}
                  </span>
                  <span className="hub-chip mt-1.5" data-tone={CHIP_TONE[r.chip]}>{c.chips[r.chip]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="lg:hidden"><Empty title={c.noClients} text={c.noClientsText} /></div>
      )}
    </div>
  );
}
