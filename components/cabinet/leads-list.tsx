import Link from "next/link";
import { MessageSquare, Phone, Search } from "lucide-react";
import { ageText, isWaiting } from "@/lib/cabinet/age";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { warsawDay } from "@/lib/tasks/logic";
import type { LeadListRow } from "@/lib/cabinet/queries";
import type { PipelineStage } from "@/lib/leads/types";

function dueText(iso: string, today: string) {
  const diff = Math.round((Date.parse(warsawDay(iso)) - Date.parse(today)) / 86400000);
  if (diff === 0) return t("tasks.dueToday");
  if (diff === 1) return t("tasks.dueTomorrow");
  if (diff === -1) return t("tasks.dueYesterday");
  if (diff < -1) return t("tasks.daysAgo", { count: -diff });
  const [, m, d] = warsawDay(iso).split("-");
  return `${d}.${m}`;
}

/** Lista leadów — rzędy z etapem i najbliższym zadaniem (prototyp «Leady»). */
export function CabLeadsList({
  leads,
  stages,
  counts,
  stage,
  q,
  today,
}: {
  leads: LeadListRow[];
  stages: PipelineStage[];
  counts: Record<string, number>;
  stage: string | null;
  q: string;
  today: string;
}) {
  const total = Object.entries(counts).reduce((n, [k, v]) => (k === "spam" ? n : n + v), 0);
  const shown = [...stages]
    .sort((a, b) => a.position - b.position)
    .filter((s) => s.kind !== "lost" && (counts[s.key] ?? 0) > 0);
  const pill = (active: boolean) =>
    cn(
      "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-colors",
      active ? "border-ink bg-ink text-bg" : "border-line bg-surface hover:border-line-strong",
    );
  const href = (key: string | null) => `/leady${key ? `?stage=${key}` : ""}`;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href={href(null)} className={pill(!stage)}>
          {t("cab.all")} <span className="opacity-60">{total}</span>
        </Link>
        {shown.map((s) => (
          <Link key={s.key} href={href(s.key)} className={pill(stage === s.key)}>
            {s.label_pl} <span className="opacity-60">{counts[s.key]}</span>
          </Link>
        ))}
        <form
          action="/leady"
          className="border-line-strong bg-surface text-ink-faint ml-auto flex h-10 min-w-60 items-center gap-2 rounded-xl border px-3"
        >
          <Search className="size-4" aria-hidden />
          {stage ? <input type="hidden" name="stage" value={stage} /> : null}
          <input
            name="q"
            defaultValue={q}
            placeholder={t("cab.searchLead")}
            aria-label={t("cab.searchLead")}
            className="text-ink min-w-0 flex-1 bg-transparent text-[13.5px] font-medium outline-none"
          />
        </form>
      </div>
      {leads.length === 0 ? (
        <p className="text-ink-soft text-[14px]">{t("leads.noResults")}</p>
      ) : (
        <ul className="bg-surface border-line divide-line divide-y overflow-hidden rounded-[18px] border px-5">
          {leads.map((l) => {
            const st = stages.find((s) => s.key === l.stage_key);
            const overdue = l.next ? warsawDay(l.next.due_at) < today : false;
            return (
              <li key={l.id} className="flex items-center gap-2">
                <Link
                  href={`/leady/${l.id}`}
                  className="grid min-w-0 flex-1 items-center gap-x-4 gap-y-1 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto_14rem]"
                >
                  <span className="min-w-0">
                    <b className="block truncate text-[14.5px]">{l.client_name}</b>
                    <span className="text-ink-faint block truncate text-[12.5px]">
                      {[l.topic, l.event_city, l.source_label].filter(Boolean).join(" · ")}
                    </span>
                    <span
                      className={cn(
                        "block text-[12px]",
                        isWaiting(l.stage_key, l.created_at)
                          ? "text-urgent font-semibold"
                          : "text-ink-faint",
                      )}
                    >
                      {isWaiting(l.stage_key, l.created_at) ? `${t("cab.waitingCall")} · ` : ""}
                      {ageText(l.created_at)}
                    </span>
                  </span>
                  <span className="bg-accent/10 text-accent w-fit rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold">
                    {st?.label_pl ?? l.stage_key}
                  </span>
                  <span className="min-w-0 text-[13px]">
                    {l.next ? (
                      <>
                        <span
                          className={cn(
                            "block truncate font-medium",
                            overdue ? "text-urgent" : "text-ink-soft",
                          )}
                        >
                          {l.next.title}
                        </span>
                        <span className="text-ink-faint block text-[12px]">
                          {dueText(l.next.due_at, today)}
                          {l.next.assignee ? ` · ${l.next.assignee.split(" ")[0]}` : ""}
                        </span>
                      </>
                    ) : (
                      <span className="text-ink-faint">{t("cab.noNextTask")}</span>
                    )}
                  </span>
                </Link>
                {l.phone ? (
                  <span className="flex shrink-0 gap-1.5">
                    <a
                      href={`sms:${l.phone}`}
                      aria-label={t("cab.sms")}
                      className="border-line-strong bg-surface text-ink-soft hover:text-ink grid size-10 place-items-center rounded-full border"
                    >
                      <MessageSquare className="size-4" aria-hidden />
                    </a>
                    <a
                      href={`tel:${l.phone}`}
                      aria-label={t("cab.call")}
                      className="bg-ink text-bg grid size-10 place-items-center rounded-full"
                    >
                      <Phone className="size-4" aria-hidden />
                    </a>
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
