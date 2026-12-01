"use client";
import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CalendarPlus,
  ListPlus,
  MessageSquare,
  Phone,
  Plus,
  ShoppingBag,
  StickyNote,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Picker } from "@/components/ui/picker";
import { t, type MessageKey } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { addTask, logLeadAction } from "@/lib/tasks/actions";
import { dueInDays, dueOnDate } from "@/lib/tasks/logic";
import type { Person } from "./task-item";

type Kind = "task" | "call" | "meeting" | "message" | "note" | "order" | "reminder";
const ACTIONS: { kind: Kind; icon: LucideIcon; label: MessageKey }[] = [
  { kind: "task", icon: ListPlus, label: "tasks.fab.task" },
  { kind: "call", icon: Phone, label: "tasks.fab.call" },
  { kind: "meeting", icon: CalendarPlus, label: "tasks.fab.meeting" },
  { kind: "message", icon: MessageSquare, label: "tasks.fab.message" },
  { kind: "note", icon: StickyNote, label: "tasks.fab.note" },
  { kind: "order", icon: ShoppingBag, label: "tasks.fab.order" },
  { kind: "reminder", icon: Bell, label: "tasks.fab.reminder" },
];

const area =
  "border-line-strong bg-surface min-h-20 w-full rounded-lg border p-3 text-[14px] focus:border-ink focus:outline-none";
const input =
  "border-line-strong bg-surface h-10 w-full rounded-lg border px-3 text-[14px] focus:border-ink focus:outline-none";

function Label({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5">
      <span className="text-ink-soft text-[13px] font-medium">{text}</span>
      {children}
    </label>
  );
}

/** Круглая «+» в углу: раскрывает короткое меню действий по клиенту, каждое — маленькая форма. */
export const openLeadAction = (kind: Kind) =>
  window.dispatchEvent(new CustomEvent<Kind>("lead-action", { detail: kind }));

export function LeadFab({
  leadId: fixedLeadId,
  leads,
  team,
  currentUserId,
  agencyClientId,
}: {
  /** Karta klienta: formularze dotyczą tego klienta. Bez leadId — globalny «+» z wyborem klienta. */
  leadId?: string;
  leads?: { id: string; name: string }[];
  team: Person[];
  currentUserId: string;
  agencyClientId?: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pickedLead, setPickedLead] = useState("");
  const leadId = fixedLeadId ?? pickedLead;
  const [menu, setMenu] = useState(false);
  const [form, setForm] = useState<Kind | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const [assignee, setAssignee] = useState(currentUserId);
  const [due, setDue] = useState("1");
  const [result, setResult] = useState("reached");
  const [channel, setChannel] = useState("email");

  // Кнопки внутри карточки («Dodaj zadanie», «Zapisz rozmowę»…) открывают те же формы.
  useEffect(() => {
    const onOpen = (e: Event) => {
      const kind = (e as CustomEvent<Kind>).detail;
      if (kind) pick(kind);
    };
    window.addEventListener("lead-action", onOpen);
    return () => window.removeEventListener("lead-action", onOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pick зависит только от пропсов
  }, [agencyClientId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setForm(null);
        setMenu(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  function pick(kind: Kind) {
    setMenu(false);
    setError("");
    if (kind === "order") {
      if (!fixedLeadId) router.push("/agencja/zlecenia/nowe");
      else if (agencyClientId) router.push(`/agencja/zlecenia/nowe?klient=${agencyClientId}`);
      else setError(t("tasks.fab.orderNoClient"));
      return;
    }
    setForm(kind);
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = String(f.get("text") ?? "");
    const title = String(f.get("title") ?? "").trim();
    const at = f.get("at") ? new Date(String(f.get("at"))).toISOString() : "";
    if (!leadId) {
      setError(t("tasks.form.pickClient"));
      return;
    }
    start(async () => {
      let r: { error?: string } = {};
      if (form === "task") {
        const dueAt =
          due === "date"
            ? dueOnDate(String(f.get("dueDate") ?? ""))
            : due === "days"
              ? dueInDays(Number(f.get("dueDays") ?? 0))
              : dueInDays(Number(due));
        r = await addTask({ leadId, title, assignee, dueAt });
      } else if (form === "call")
        r = await logLeadAction(leadId, {
          kind: "call",
          result: result as "reached" | "no_answer",
          text,
        });
      else if (form === "meeting")
        r = await logLeadAction(leadId, { kind: "meeting", title, at, text });
      else if (form === "message")
        r = await logLeadAction(leadId, {
          kind: "message",
          channel: channel as "email" | "sms" | "chat",
          text,
        });
      else if (form === "note") r = await logLeadAction(leadId, { kind: "note", text });
      else if (form === "reminder")
        r = await logLeadAction(leadId, { kind: "reminder", title, at });
      if (r.error) setError(r.error);
      else {
        setForm(null);
        setError("");
        router.refresh();
      }
    });
  }

  const title = ACTIONS.find((a) => a.kind === form)?.label;
  // Globalny «+» chowa się na karcie klienta: tam działa własny.
  if (!fixedLeadId && /^\/leady\/[0-9a-f-]{36}/.test(pathname)) return null;
  return (
    <>
      <div className="fixed right-4 bottom-20 z-30 flex flex-col items-end gap-2 lg:right-8 lg:bottom-8">
        {menu ? (
          <ul
            role="menu"
            className="bg-surface border-line grid min-w-52 gap-0.5 rounded-xl border p-1.5 shadow-[var(--shadow-pop)]"
          >
            {ACTIONS.map(({ kind, icon: Icon, label }) => (
              <li key={kind} role="none">
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => pick(kind)}
                  className="hover:bg-surface-2 flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[14px]"
                >
                  <Icon className="text-ink-soft size-4" aria-hidden />
                  {t(label)}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {error && !form ? (
          <p
            role="alert"
            className="bg-surface border-urgent text-urgent rounded-lg border px-3 py-2 text-[13px] shadow"
          >
            {error}
          </p>
        ) : null}
        <button
          type="button"
          aria-label={t("tasks.fab.open")}
          aria-expanded={menu}
          onClick={() => setMenu((m) => !m)}
          className="bg-accent text-accent-ink grid size-14 place-items-center rounded-full shadow-[var(--shadow-pop)] transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
        >
          <Plus
            className={cn("size-6 transition-transform duration-150", menu && "rotate-45")}
            aria-hidden
          />
        </button>
      </div>

      {form && title ? (
        <div
          className="fixed inset-0 z-40 grid place-items-end bg-black/40 sm:place-items-center"
          onClick={() => setForm(null)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label={t(title)}
            onClick={(e) => e.stopPropagation()}
            onSubmit={submit}
            className="bg-surface grid w-full max-w-md gap-4 rounded-t-2xl p-5 shadow-[var(--shadow-pop)] sm:rounded-2xl"
          >
            <div className="flex items-center">
              <h2 className="flex-1 text-[16px] font-semibold">{t(title)}</h2>
              <button
                type="button"
                aria-label={t("common.close")}
                onClick={() => setForm(null)}
                className="hover:bg-surface-2 grid size-8 place-items-center rounded-lg"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            {!fixedLeadId ? (
              <Label text={t("tasks.form.client")}>
                <Picker
                  value={pickedLead}
                  onChange={(e) => setPickedLead(e.target.value)}
                  aria-label={t("tasks.form.client")}
                >
                  <option value="" disabled>
                    {t("tasks.form.pickClient")}
                  </option>
                  {(leads ?? []).map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </Picker>
              </Label>
            ) : null}
            {form === "task" || form === "meeting" || form === "reminder" ? (
              <Label
                text={form === "meeting" ? t("tasks.form.meetingTitle") : t("tasks.form.title")}
              >
                <input name="title" required maxLength={200} autoFocus className={input} />
              </Label>
            ) : null}
            {form === "task" ? (
              <div className="grid grid-cols-2 gap-3">
                <Label text={t("tasks.assignee")}>
                  <Picker
                    value={assignee}
                    onChange={(e) => setAssignee(e.target.value)}
                    aria-label={t("tasks.assignee")}
                  >
                    {team.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Picker>
                </Label>
                <Label text={t("tasks.due")}>
                  <Picker
                    value={due}
                    onChange={(e) => setDue(e.target.value)}
                    aria-label={t("tasks.due")}
                  >
                    <option value="date">{t("tasks.pickDate")}</option>
                    <option value="days">{t("tasks.pickDays")}</option>
                    {["0", "1", "3", "7"].map((d) => (
                      <option key={d} value={d}>
                        {t(`tasks.in.${d}` as MessageKey)}
                      </option>
                    ))}
                  </Picker>
                </Label>
              </div>
            ) : null}
            {form === "task" && due === "date" ? (
              <Label text={t("tasks.dueDate")}>
                <input name="dueDate" type="date" required className={input} />
              </Label>
            ) : null}
            {form === "task" && due === "days" ? (
              <Label text={t("tasks.dueDays")}>
                <input
                  name="dueDays"
                  type="number"
                  min={0}
                  max={730}
                  required
                  placeholder="14"
                  className={input}
                />
              </Label>
            ) : null}
            {form === "meeting" || form === "reminder" ? (
              <Label text={t("tasks.form.when")}>
                <input name="at" type="datetime-local" required className={input} />
              </Label>
            ) : null}
            {form === "call" ? (
              <Label text={t("tasks.form.result")}>
                <Picker
                  value={result}
                  onChange={(e) => setResult(e.target.value)}
                  aria-label={t("tasks.form.result")}
                >
                  <option value="reached">{t("tasks.form.reached")}</option>
                  <option value="no_answer">{t("tasks.form.noAnswer")}</option>
                </Picker>
              </Label>
            ) : null}
            {form === "message" ? (
              <Label text={t("tasks.form.channel")}>
                <Picker
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  aria-label={t("tasks.form.channel")}
                >
                  <option value="email">E-mail</option>
                  <option value="sms">SMS</option>
                  <option value="chat">Messenger / WhatsApp</option>
                </Picker>
              </Label>
            ) : null}
            {form === "call" || form === "meeting" || form === "message" || form === "note" ? (
              <Label text={form === "note" ? t("tasks.form.noteText") : t("tasks.form.note")}>
                <textarea
                  name="text"
                  required={form === "note"}
                  maxLength={5000}
                  className={area}
                />
              </Label>
            ) : null}

            {error ? (
              <p role="alert" className="text-urgent text-[13px]">
                {error}
              </p>
            ) : null}
            <Button type="submit" disabled={pending}>
              {t("tasks.form.save")}
            </Button>
          </form>
        </div>
      ) : null}
    </>
  );
}
