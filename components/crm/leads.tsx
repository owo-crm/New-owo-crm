"use client";
import { useEffect, useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, Mail, MessageSquareText, Phone, Plus, Search } from "lucide-react";
import type { CrmLead } from "@/lib/crm/queries";
import { crmAddNote, crmAddTask, crmCalled, crmToggleTask, loadLeadDetail, type LeadDetail } from "@/lib/crm/actions";
import { dueOnDate, warsawDay } from "@/lib/tasks/logic";
import { Avatar, CALM, EXPO, Land, Segmented, Sheet, relTime } from "./kit";
import { useLook } from "./shell";

type Tab = "all" | "new" | "tasks";

const phoneText = (e164: string | null) => (e164 ? e164.replace(/^\+48(\d{3})(\d{3})(\d{3})$/, "+48 $1 $2 $3") : "—");
const dayText = (iso: string) => new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", timeZone: "Europe/Warsaw" }).format(new Date(iso));
const plusDays = (d: number) => {
  const t = new Date(Date.now() + d * 864e5);
  return warsawDay(t.toISOString());
};

function Status({ l }: { l: CrmLead }) {
  const s = l.closed ? ["var(--cb-up)", "Klient"] : !l.first_response_at ? ["var(--cb-warn)", "Nowy"] : ["var(--cb-primary)", "W kontakcie"];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-medium">
      <span className="h-2 w-2 rounded-full" style={{ background: s[0] }} aria-hidden="true" />
      {s[1]}
    </span>
  );
}

function LeadSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useLook();
  const [data, setLead] = useState<LeadDetail | null>(null);
  const [note, setNote] = useState("");
  const [task, setTask] = useState("");
  const [due, setDue] = useState(plusDays(1));
  const [pending, start] = useTransition();

  const reload = (leadId: string) => loadLeadDetail(leadId).then(setLead);
  useEffect(() => {
    if (!id) return;
    let live = true;
    loadLeadDetail(id).then((d) => {
      if (live) setLead(d);
    });
    return () => {
      live = false;
    };
  }, [id]);
  const close = () => {
    setNote("");
    setTask("");
    onClose();
  };
  const lead = data && data.id === id ? data : null;

  const after = (res: { error?: string }, ok: string) => {
    if (res.error) return toast(res.error);
    toast(ok);
    if (id) reload(id);
    router.refresh();
  };
  const addNote = (e: FormEvent) => {
    e.preventDefault();
    if (!id || !note.trim()) return;
    start(async () => {
      const res = await crmAddNote(id, note);
      if (!res.error) setNote("");
      after(res, "Notatka zapisana");
    });
  };
  const addTask = (e: FormEvent) => {
    e.preventDefault();
    if (!id || !task.trim()) return;
    start(async () => {
      const res = await crmAddTask(id, task, dueOnDate(due));
      if (!res.error) setTask("");
      after(res, "Zadanie dodane");
    });
  };
  const toggle = (taskId: string, done: boolean) => start(async () => after(await crmToggleTask(taskId, done), done ? "Zadanie zrobione" : "Zadanie otwarte"));
  const call = () => {
    if (!id || lead?.first_response_at) return;
    crmCalled(id).then(() => router.refresh());
  };
  const today = warsawDay(new Date().toISOString());

  return (
    <Sheet
      open={!!id}
      onClose={close}
      title={lead?.client_name ?? "Lead"}
      footer={
        lead?.phone_e164 ? (
          <a href={`tel:${lead.phone_e164}`} onClick={call} className="cb-btn cb-btn-ink h-12 flex-1 text-[15px]">
            <Phone size={18} aria-hidden="true" /> Zadzwoń
          </a>
        ) : null
      }
    >
      {!lead ? (
        <div className="grid gap-3" aria-busy="true">
          {[0, 1, 2].map((i) => <span key={i} className="cb-well h-16 animate-pulse rounded-[16px]" />)}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3.5">
            <Avatar name={lead.client_name} size={52} />
            <span className="grid min-w-0">
              <b className="truncate text-[16px] font-semibold">{lead.client_name}</b>
              <small className="cb-faint text-[12.5px]">{lead.source} · {relTime(lead.created_at)}</small>
            </span>
          </div>

          <section className="grid gap-2.5 sm:grid-cols-2" aria-label="Kontakt">
            <a href={lead.phone_e164 ? `tel:${lead.phone_e164}` : undefined} onClick={call} className="cb-well group flex min-w-0 items-center gap-3 rounded-[16px] p-3.5 transition-colors hover:bg-[var(--cb-primary-soft)]">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"><Phone size={16} aria-hidden="true" /></span>
              <span className="grid min-w-0"><small className="cb-faint text-xs font-semibold">Telefon</small><b className="truncate font-semibold">{phoneText(lead.phone_e164)}</b></span>
            </a>
            <a href={lead.email ? `mailto:${lead.email}` : undefined} className="cb-well flex min-w-0 items-center gap-3 rounded-[16px] p-3.5 transition-colors hover:bg-[var(--cb-primary-soft)]">
              <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-[var(--cb-glass-3)] shadow-[inset_0_0_0_1px_var(--cb-line-2)]"><Mail size={16} aria-hidden="true" /></span>
              <span className="grid min-w-0"><small className="cb-faint text-xs font-semibold">E-mail</small><b className="truncate font-semibold">{lead.email || "—"}</b></span>
            </a>
          </section>

          {lead.message && (
            <section className="cb-well rounded-[16px] p-3.5" aria-label="Wiadomość">
              <h3 className="cb-faint mb-1 flex items-center gap-1.5 text-xs font-semibold"><MessageSquareText size={13} aria-hidden="true" /> Wiadomość z formularza</h3>
              <p className="whitespace-pre-line text-[13.5px]">{lead.message}</p>
            </section>
          )}

          <section className="grid gap-3 border-t border-[var(--cb-line)] pt-[18px]" aria-label="Zadania">
            <h3 className="text-[15px] font-semibold">Zadania</h3>
            <form onSubmit={addTask} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
              <input className="cb-input col-span-2 max-md:text-base sm:col-span-1" placeholder="Np. oddzwonić z ofertą banku" value={task} maxLength={300} onChange={(e) => setTask(e.target.value)} aria-label="Nowe zadanie" />
              <input type="date" className="cb-input w-full max-md:text-base sm:w-[150px]" value={due} min={today} onChange={(e) => setDue(e.target.value)} aria-label="Termin" />
              <button type="submit" className="cb-btn cb-btn-ink" disabled={pending || !task.trim()}><Plus size={16} aria-hidden="true" />Dodaj</button>
            </form>
            <ul className="m-0 grid list-none gap-1 p-0">
              <AnimatePresence initial={false}>
                {lead.tasks.map((t) => {
                  const done = !!t.done_at;
                  const late = !done && warsawDay(t.due_at) < today;
                  return (
                    <motion.li key={t.id} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease: CALM }}>
                      <button type="button" onClick={() => toggle(t.id, !done)} disabled={pending} className="cb-row flex w-full items-center gap-3 rounded-[12px] px-2 py-2 text-left">
                        <span className={`grid h-[22px] w-[22px] flex-none place-items-center rounded-[7px] transition-colors ${done ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "shadow-[inset_0_0_0_1.5px_var(--cb-line-2)]"}`}>
                          {done && <Check size={13} strokeWidth={3} aria-hidden="true" />}
                        </span>
                        <span className={`min-w-0 flex-1 truncate ${done ? "cb-faint line-through" : "font-semibold"}`}>{t.title}</span>
                        <small className={`whitespace-nowrap text-xs font-semibold ${late ? "text-[var(--cb-down)]" : "cb-faint"}`}>{late ? "po terminie · " : ""}{dayText(t.due_at)}</small>
                      </button>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
              {!lead.tasks.length && <li className="cb-faint text-[13px]">Brak zadań.</li>}
            </ul>
          </section>

          <section className="grid gap-3 border-t border-[var(--cb-line)] pt-[18px]" aria-label="Notatki">
            <h3 className="text-[15px] font-semibold">Notatki</h3>
            <form onSubmit={addNote} className="grid gap-2">
              <textarea className="cb-input max-md:text-base" rows={3} placeholder="Co ustaliliście? Kwota kredytu, bank, oprocentowanie…" value={note} maxLength={5000} onChange={(e) => setNote(e.target.value)} aria-label="Nowa notatka" />
              <button type="submit" className="cb-btn cb-btn-sm justify-self-end" disabled={pending || !note.trim()}>Zapisz notatkę</button>
            </form>
            <ol className="m-0 grid list-none gap-3 p-0">
              {lead.notes.map((n) => (
                <motion.li key={n.id} className="flex gap-3" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EXPO }}>
                  <span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-[var(--cb-primary)]" aria-hidden="true" />
                  <span className="grid min-w-0"><span className="whitespace-pre-line text-[13.5px]">{n.text}</span><small className="cb-faint text-xs">{relTime(n.created_at)}</small></span>
                </motion.li>
              ))}
            </ol>
          </section>
        </>
      )}
    </Sheet>
  );
}

export function LeadsView({ leads }: { leads: CrmLead[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const open = params.get("lead");
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const counts = useMemo(() => ({ all: leads.length, new: leads.filter((l) => !l.first_response_at && !l.closed).length, tasks: leads.filter((l) => l.open_tasks > 0).length }), [leads]);
  const needle = q.trim().toLowerCase().replace(/\s/g, "");
  const shown = leads.filter(
    (l) =>
      (tab === "all" || (tab === "new" ? !l.first_response_at && !l.closed : l.open_tasks > 0)) &&
      (!needle || `${l.client_name}${l.phone_e164 ?? ""}${l.email ?? ""}`.toLowerCase().replace(/\s/g, "").includes(needle)),
  );
  const setOpen = (id: string | null) => router.replace(id ? `/crm/leady?lead=${id}` : "/crm/leady", { scroll: false });

  return (
    <div className="flex flex-col gap-4">
      <motion.div className="flex flex-wrap items-center gap-2.5" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15 }}>
        <div className="cb-noscroll -m-[3px] max-w-full overflow-x-auto p-[3px]">
          <Segmented<Tab> label="Filtr" value={tab} onChange={setTab} items={[{ id: "all", label: "Wszystkie", count: counts.all }, { id: "new", label: "Nowe", count: counts.new }, { id: "tasks", label: "Z zadaniami", count: counts.tasks }]} />
        </div>
        <label className="relative ml-auto min-w-0 flex-[1_1_220px] sm:max-w-[320px]">
          <span className="sr-only">Szukaj</span>
          <Search size={16} className="cb-faint pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input className="cb-input rounded-full pl-9 max-md:text-base" placeholder="Imię, telefon albo e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </motion.div>

      <Land i={2} className="cb-pane overflow-hidden" label="Leady">
        <div className="cb-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
                <th scope="col" className="border-b border-[var(--cb-line)] py-2.5 pl-5 pr-3.5 font-semibold max-sm:pl-4">Klient</th>
                <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold max-md:hidden">Telefon</th>
                <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold max-lg:hidden">Źródło</th>
                <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold max-sm:hidden">Kiedy</th>
                <th scope="col" className="border-b border-[var(--cb-line)] py-2.5 pl-2 pr-4 font-semibold sm:pl-3.5 sm:pr-5">Status</th>
              </tr>
            </thead>
            <tbody key={tab}>
              {shown.map((l, i) => (
                <motion.tr
                  key={l.id}
                  tabIndex={0}
                  onClick={() => setOpen(l.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setOpen(l.id);
                    }
                  }}
                  className="cb-row cursor-pointer border-b border-[var(--cb-line)] last:border-b-0 focus-visible:outline-offset-[-2px]"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: CALM, delay: Math.min(i, 12) * 0.03 + 0.1 }}
                >
                  <td className="h-[56px] py-1.5 pl-5 pr-3.5 max-sm:pl-4">
                    <span className="flex items-center gap-2.5 leading-[1.3]">
                      <Avatar name={l.client_name} size={30} />
                      <span className="min-w-0">
                        <b className="block max-w-[150px] truncate font-semibold sm:max-w-[240px]">{l.client_name}</b>
                        <small className="cb-faint block max-w-[150px] truncate text-xs sm:max-w-[240px]">{l.email || phoneText(l.phone_e164)}</small>
                      </span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-1.5 max-md:hidden">{phoneText(l.phone_e164)}</td>
                  <td className="cb-muted whitespace-nowrap px-3.5 py-1.5 max-lg:hidden">{l.source}</td>
                  <td className="cb-muted whitespace-nowrap px-3.5 py-1.5 max-sm:hidden">{relTime(l.created_at)}</td>
                  <td className="whitespace-nowrap py-1.5 pl-2 pr-4 sm:pl-3.5 sm:pr-5">
                    <Status l={l} />
                    {l.open_tasks > 0 && <small className="cb-faint block text-xs">{l.open_tasks} {l.open_tasks === 1 ? "zadanie" : "zadania"}</small>}
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          {!shown.length && (
            <div className="cb-muted grid place-items-center gap-1.5 px-4 py-14 text-center">
              <b className="font-semibold text-[var(--cb-text)]">{leads.length ? "Nic nie pasuje" : "Jeszcze nie ma leadów"}</b>
              <span>{leads.length ? "Zmień filtr albo wyczyść wyszukiwanie." : "Zgłoszenia z formularza na stronie pojawią się tutaj same."}</span>
            </div>
          )}
        </div>
      </Land>

      <LeadSheet id={open} onClose={() => setOpen(null)} />
    </div>
  );
}
