"use client";
import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { CheckCircle } from "@/components/tasks/ui";
import { setTaskDone } from "@/lib/tasks/actions";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Строка «Do zrobienia teraz»: галочка закрывает задачу сразу с пульта. */
export function TodoRow({
  id,
  title,
  leadId,
  leadName,
  dueLabel,
  tone,
  assignee,
  assigneeAvatar,
}: {
  id: string;
  title: string;
  leadId: string;
  leadName: string;
  dueLabel: string;
  tone: "overdue" | "today" | "later";
  assignee: string | null;
  assigneeAvatar?: string | null;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <li
      className={cn(
        "border-line flex items-center gap-3 border-b py-2.5 last:border-0",
        pending && "opacity-50",
      )}
    >
      <CheckCircle
        checked={false}
        label={title}
        onChange={() =>
          start(async () => {
            await setTaskDone(id, true);
            router.refresh();
          })
        }
      />
      <Link href={`/leady/${leadId}`} className="min-w-0 flex-1">
        <b className="block truncate text-[14px] font-semibold">{title}</b>
        <span className="text-ink-faint block truncate text-[12.5px]">{leadName}</span>
      </Link>
      <span
        className={cn(
          "rounded-full px-2.5 py-0.5 text-[12px] font-semibold whitespace-nowrap",
          tone === "overdue" && "bg-urgent/10 text-urgent",
          tone === "today" && "bg-accent/10 text-accent",
          tone === "later" && "bg-surface-2 text-ink-soft",
        )}
      >
        {dueLabel}
      </span>
      {assignee ? (
        <span className="border-line bg-surface inline-flex items-center gap-1.5 rounded-full border py-0.5 pr-2.5 pl-[3px] text-[12px] font-semibold">
          <Avatar name={assignee} src={assigneeAvatar} size={22} />
          {assignee.split(" ")[0]}
        </span>
      ) : null}
    </li>
  );
}

export function WeekBars({ values, todayIdx }: { values: number[]; todayIdx: number }) {
  const max = Math.max(1, ...values);
  const labels = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];
  return (
    <div
      className="mt-4 grid h-52 grid-cols-7 items-end gap-3"
      role="img"
      aria-label={t("cab.weekLeads")}
    >
      {values.map((v, i) => (
        <div key={i} className="flex h-full flex-col items-center justify-end gap-1.5 text-[12px]">
          <span className="text-ink-soft">{v}</span>
          <i
            className={cn("block w-full rounded-lg", i === todayIdx ? "bg-ink" : "bg-line-strong")}
            style={{ height: `${Math.max(6, (v / max) * 150)}px` }}
          />
          <span className="text-ink-faint">{labels[i]}</span>
        </div>
      ))}
    </div>
  );
}
