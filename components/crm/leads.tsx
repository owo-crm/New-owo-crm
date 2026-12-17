"use client";
import { useEffect, useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, Mail, MessageSquareText, Pencil, Phone, Plus, Search, Trash2 } from "lucide-react";
import type { CrmLead } from "@/lib/crm/queries";
import { crmAddNote, crmAddTask, crmCalled, crmDeleteLead, crmDeleteTask, crmEditLead, crmToggleTask, loadLeadDetail, type LeadDetail } from "@/lib/crm/actions";
import { dueInDays } from "@/lib/tasks/logic";
import { Avatar, CALM, EXPO, Field, Land, Segmented, Sheet, relTime, zl } from "./kit";
import { useLook } from "./shell";

/** 4 статуса CRM Адама (решение 070) поверх этапов старой CRM. Прочие открытые этапы считаются «W trakcie». */
type Status = "new" | "contacted" | "progress" | "won";
const STATUS: { id: Status; label: string; key: string; dot: string }[] = [
  { id: "new", label: "Nowy", key: "new", dot: "var(--cb-warn)" },
  { id: "contacted", label: "Skontaktowany", key: "contacted", dot: "var(--cb-primary)" },
  { id: "progress", label: "W trakcie", key: "negotiation", dot: "var(--cb-c5)" },
  { id: "won", label: "Grosze zarobione", key: "won", dot: "var(--cb-up)" },
];
const statusOf = (stageKey: string, closed = stageKey === "won"): Status =>
  closed ? "won" : stageKey === "new" ? "new" : stageKey === "contacted" ? "contacted" : "progress";
const labelOf = (s: Status) => STATUS.find((x) => x.id === s)!.label;
type Tab = "all" | Status;

const phoneText = (e164: string | null) => (e164 ? e164.replace(/^\+48(\d{3})(\d{3})(\d{3})$/, "+48 $1 $2 $3") : "—");
/** Служебные строки, которые сайт сам дописывает в заявку — Адаму они не нужны. */
const AUTO_LINE = /^(Temat:|Formularz \(|Zgłoszenie \(|Klient zostawił|Strona:|Źródło:)/i;
const clientMessage = (m: string) =>
  m
    .split("\n")
    .filter((line) => line.trim() && !AUTO_LINE.test(line.trim()))
    .join("\n")
    .trim();

/** Сайт подставляет служебное имя, если клиент оставил только номер. */
const nameOf = (n: string) => (/^(Prośba o|Zgłoszenie|Klient zostawił)/i.test(n) ? "Bez imienia" : n);

function StatusDot({ status }: { status: Status }) {
  const s = STATUS.find((x) => x.id === status)!;
  return (
    <span
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12.5px] font-semibold"
      style={{ color: `color-mix(in oklab, ${s.dot} 78%, var(--cb-text))`, background: `color-mix(in oklab, ${s.dot} 16%, transparent)` }}
    >
      <span className="h-2 w-2 rounded-full" style={{ background: s.dot }} aria-hidden="true" />
      {s.label}
    </span>
  );
}

function LeadSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const router = useRouter();
  const { toast } = useLook();
  const [data, setLead] = useState<LeadDetail | null>(null);
  const [note, setNote] = useState("");
  const [task, setTask] = useState("");
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ client_name: "", phone_e164: "", email: "" });
  const [confirmDel, setConfirmDel] = useState(false);
  const [pending, start] = useTransition();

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
    setEditing(false);
    setConfirmDel(false);
    onClose();
  };
  const lead = data && data.id === id ? data : null;

  const after = (res: { error?: string }, ok: string) => {
    if (res.error) return toast(res.error);
    toast(ok);
    if (id) loadLeadDetail(id).then(setLead);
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
      const res = await crmAddTask(id, task, dueInDays(0));
      if (!res.error) setTask("");
      after(res, "Zadanie dodane");
    });
  };
  const toggle = (taskId: string, done: boolean) => start(async () => after(await crmToggleTask(taskId, done), done ? "Zadanie zrobione" : "Zadanie otwarte"));
  const dropTask = (taskId: string) => start(async () => after(await crmDeleteTask(taskId), "Zadanie usunięte"));
  const call = () => {
    if (!id || lead?.first_response_at) return;
    crmCalled(id).then(() => router.refresh());
  };
  const setStatus = (s: Status) => {
    if (!lead) return;
    const key = STATUS.find((x) => x.id === s)!.key;
    if (key === lead.stage_key) return;
    start(async () => after(await crmEditLead(lead.id, lead.updated_at, "stage_key", key), `Status: ${labelOf(s)}`));
  };
  const saveEarned = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!lead) return;
    const v = String(new FormData(e.currentTarget).get("amount") ?? "").replace(/\s/g, "").replace(",", ".");
    start(async () => after(await crmEditLead(lead.id, lead.updated_at, "budget_grosze", v), "Kwota zapisana"));
  };
  const startEdit = () => {
    if (!lead) return;
    setForm({ client_name: lead.client_name, phone_e164: lead.phone_e164 ?? "", email: lead.email ?? "" });
    setConfirmDel(false);
    setEditing(true);
  };
  const saveEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!lead) return;
    start(async () => {
      let version = lead.updated_at;
      for (const field of ["client_name", "phone_e164", "email"] as const) {
        const value = form[field].trim();
        if (value === (lead[field] ?? "")) continue;
        const res = await crmEditLead(lead.id, version, field, value);
        if (res.error) return toast(res.error);
        if (res.updatedAt) version = res.updatedAt;
      }
      setEditing(false);
      after({}, "Zapisano");
    });
  };
  const remove = () => {
    if (!lead) return;
    if (!confirmDel) return setConfirmDel(true);
    start(async () => {
      const res = await crmDeleteLead(lead.id);
      if (res.error) return toast(res.error);
      toast("Lead usunięty");
      close();
      router.refresh();
    });
  };

  const status = lead ? statusOf(lead.stage_key) : "new";
  const msg = lead ? clientMessage(lead.message) : "";

  return (
    <Sheet
      open={!!id}
      onClose={close}
      title={(lead && nameOf(lead.client_name)) || "Lead"}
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
            <Avatar name={nameOf(lead.client_name)} size={52} />
            <span className="grid min-w-0 flex-1">
              <b className="truncate text-[16px] font-semibold">{nameOf(lead.client_name)}</b>
              <small className="cb-faint text-[12.5px]">{relTime(lead.created_at)}</small>
            </span>
            {!editing && (
              <button type="button" onClick={startEdit} className="cb-btn cb-btn-sm"><Pencil size={14} aria-hidden="true" />Edytuj</button>
            )}
          </div>

          {editing ? (
            <form onSubmit={saveEdit} className="cb-well grid gap-3 rounded-[16px] p-3.5">
              <Field label="Imię i nazwisko"><input className="cb-input max-md:text-base" value={form.client_name} maxLength={200} required onChange={(e) => setForm((f) => ({ ...f, client_name: e.target.value }))} /></Field>
              <Field label="Telefon"><input className="cb-input max-md:text-base" inputMode="tel" value={form.phone_e164} onChange={(e) => setForm((f) => ({ ...f, phone_e164: e.target.value }))} /></Field>
              <Field label="E-mail"><input className="cb-input max-md:text-base" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></Field>
              <div className="flex flex-wrap items-center gap-2">
                <button type="submit" className="cb-btn cb-btn-ink" disabled={pending}>Zapisz</button>
                <button type="button" className="cb-btn cb-btn-ghost" onClick={() => setEditing(false)}>Anuluj</button>
                <button type="button" onClick={remove} disabled={pending} className={`cb-btn ml-auto ${confirmDel ? "bg-[var(--cb-down)] text-white shadow-none" : "cb-btn-ghost text-[var(--cb-down)]"}`}>
                  <Trash2 size={15} aria-hidden="true" />{confirmDel ? "Na pewno usunąć?" : "Usuń leada"}
                </button>
              </div>
            </form>
          ) : (
            <section className="grid gap-2.5 sm:grid-cols-2" aria-label="Kontakt">
              <a href={lead.phone_e164 ? `tel:${lead.phone_e164}` : undefined} onClick={call} className="cb-well flex min-w-0 items-center gap-3 rounded-[16px] p-3.5 transition-colors hover:bg-[var(--cb-primary-soft)]">
                <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"><Phone size={16} aria-hidden="true" /></span>
                <span className="grid min-w-0"><small className="cb-faint text-xs font-semibold">Telefon</small><b className="truncate font-semibold">{phoneText(lead.phone_e164)}</b></span>
              </a>
              <a href={lead.email ? `mailto:${lead.email}` : undefined} className="cb-well flex min-w-0 items-center gap-3 rounded-[16px] p-3.5 transition-colors hover:bg-[var(--cb-primary-soft)]">
                <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-[var(--cb-glass-3)] shadow-[inset_0_0_0_1px_var(--cb-line-2)]"><Mail size={16} aria-hidden="true" /></span>
                <span className="grid min-w-0"><small className="cb-faint text-xs font-semibold">E-mail</small><b className="truncate font-semibold">{lead.email || "—"}</b></span>
              </a>
            </section>
          )}

          <section className="grid gap-2.5" aria-label="Status">
            <h3 className="cb-muted text-[12.5px] font-semibold">Status</h3>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {STATUS.map((s) => {
                const on = s.id === status;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={on}
                    disabled={pending}
                    onClick={() => setStatus(s.id)}
                    className={`flex min-h-10 items-center justify-center gap-1.5 rounded-[12px] px-2 text-center text-[12.5px] font-semibold leading-tight transition-colors ${on ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] hover:bg-[var(--cb-glass-3)]"}`}
                  >
                    {!on && <span className="h-2 w-2 flex-none rounded-full" style={{ background: s.dot }} aria-hidden="true" />}
                    {s.label}
                  </button>
                );
              })}
            </div>
            <AnimatePresence initial={false}>
              {status === "won" && (
                <motion.form
                  key={`earned-${lead.budget_grosze ?? 0}`}
                  onSubmit={saveEarned}
                  className="grid grid-cols-[1fr_auto] items-end gap-2 overflow-hidden"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.35, ease: CALM }}
                >
                  <Field label="Zarobiono na tym kliencie, zł">
                    <input name="amount" className="cb-input max-md:text-base" inputMode="decimal" placeholder="np. 3500" defaultValue={lead.budget_grosze ? String(lead.budget_grosze / 100) : ""} />
                  </Field>
                  <button type="submit" className="cb-btn cb-btn-ink" disabled={pending}>Zapisz</button>
                  {lead.budget_grosze ? <small className="col-span-2 text-xs font-semibold text-[var(--cb-up)]">Zapisane: {zl(lead.budget_grosze)}</small> : null}
                </motion.form>
              )}
            </AnimatePresence>
          </section>

          {msg && (
            <section className="cb-well rounded-[16px] p-3.5" aria-label="Wiadomość">
              <h3 className="cb-faint mb-1 flex items-center gap-1.5 text-xs font-semibold"><MessageSquareText size={13} aria-hidden="true" /> Wiadomość od klienta</h3>
              <p className="whitespace-pre-line text-[13.5px]">{msg}</p>
            </section>
          )}

          <section className="grid gap-3 border-t border-[var(--cb-line)] pt-[18px]" aria-label="Zadania">
            <h3 className="text-[15px] font-semibold">Zadania</h3>
            <form onSubmit={addTask} className="flex gap-2">
              <input className="cb-input min-w-0 flex-1 max-md:text-base" placeholder="Np. wysłać ofertę banku" value={task} maxLength={300} onChange={(e) => setTask(e.target.value)} aria-label="Nowe zadanie" />
              <button type="submit" className="cb-btn cb-btn-ink" disabled={pending || !task.trim()}><Plus size={16} aria-hidden="true" />Dodaj</button>
            </form>
            <ul className="m-0 grid list-none gap-1 p-0">
              <AnimatePresence initial={false}>
                {lead.tasks.map((t) => {
                  const done = !!t.done_at;
                  return (
                    <motion.li key={t.id} layout className="flex items-center gap-1" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease: CALM }}>
                      <button type="button" onClick={() => toggle(t.id, !done)} disabled={pending} className="cb-row flex w-full items-center gap-3 rounded-[12px] px-2 py-2 text-left">
                        <span className={`grid h-[22px] w-[22px] flex-none place-items-center rounded-[7px] transition-colors ${done ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "shadow-[inset_0_0_0_1.5px_var(--cb-line-2)]"}`}>
                          {done && <Check size={13} strokeWidth={3} aria-hidden="true" />}
                        </span>
                        <span className={`min-w-0 flex-1 ${done ? "cb-faint line-through" : "font-semibold"}`}>{t.title}</span>
                      </button>
                      <button type="button" onClick={() => dropTask(t.id)} disabled={pending} aria-label={`Usuń zadanie: ${t.title}`} className="cb-faint grid h-9 w-9 flex-none place-items-center rounded-full transition-colors hover:bg-[var(--cb-down-soft)] hover:text-[var(--cb-down)]">
                        <Trash2 size={15} aria-hidden="true" />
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
  const counts = useMemo(() => {
    const c: Record<Tab, number> = { all: leads.length, new: 0, contacted: 0, progress: 0, won: 0 };
    for (const l of leads) c[statusOf(l.stage_key, l.closed)]++;
    return c;
  }, [leads]);
  const needle = q.trim().toLowerCase().replace(/\s/g, "");
  const shown = leads.filter(
    (l) =>
      (tab === "all" || statusOf(l.stage_key, l.closed) === tab) &&
      (!needle || `${nameOf(l.client_name)}${l.phone_e164 ?? ""}${l.email ?? ""}`.toLowerCase().replace(/\s/g, "").includes(needle)),
  );
  const setOpen = (id: string | null) => router.replace(id ? `/crm/leady?lead=${id}` : "/crm/leady", { scroll: false });
  const { toast } = useLook();
  const [arm, setArm] = useState<string | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const [, startDel] = useTransition();
  const remove = (id: string) => {
    if (arm !== id) return setArm(id);
    setArm(null);
    setGone((g) => [...g, id]);
    startDel(async () => {
      const res = await crmDeleteLead(id);
      if (res.error) {
        setGone((g) => g.filter((x) => x !== id));
        return toast(res.error);
      }
      toast("Lead usunięty");
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <motion.div className="flex flex-wrap items-center gap-2.5" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15 }}>
        <div className="cb-noscroll -m-[3px] max-w-full overflow-x-auto p-[3px]">
          <Segmented<Tab>
            label="Filtr"
            value={tab}
            onChange={setTab}
            items={[{ id: "all", label: "Wszystkie", count: counts.all }, ...STATUS.map((s) => ({ id: s.id, label: s.label, count: counts[s.id] }))]}
          />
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
                <th scope="col" className="border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold max-sm:hidden">Kiedy</th>
                <th scope="col" className="border-b border-[var(--cb-line)] py-2.5 pl-2 pr-2 font-semibold sm:pl-3.5">Status</th>
                <th scope="col" className="w-0 border-b border-[var(--cb-line)] py-2.5 pr-3 sm:pr-4"><span className="sr-only">Usuń</span></th>
              </tr>
            </thead>
            <tbody key={tab}>
              {shown.filter((l) => !gone.includes(l.id)).map((l, i) => (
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
                      <Avatar name={nameOf(l.client_name)} size={30} />
                      <span className="min-w-0">
                        <b className="block max-w-[150px] truncate font-semibold sm:max-w-[260px]">{nameOf(l.client_name)}</b>
                        <small className="cb-faint block max-w-[150px] truncate text-xs sm:max-w-[260px]">{l.email || phoneText(l.phone_e164)}</small>
                      </span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-1.5 max-md:hidden">{phoneText(l.phone_e164)}</td>
                  <td className="cb-muted whitespace-nowrap px-3.5 py-1.5 max-sm:hidden">{relTime(l.created_at)}</td>
                  <td className="whitespace-nowrap py-1.5 pl-2 pr-2 sm:pl-3.5">
                    <StatusDot status={statusOf(l.stage_key, l.closed)} />
                    {l.closed && l.budget_grosze ? (
                      <small className="block text-xs font-semibold text-[var(--cb-up)]">{zl(l.budget_grosze)}</small>
                    ) : l.open_tasks > 0 ? (
                      <small className="cb-faint block text-xs">{l.open_tasks} {l.open_tasks === 1 ? "zadanie" : "zadania"}</small>
                    ) : null}
                  </td>
                  <td className="py-1.5 pr-3 text-right sm:pr-4" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => remove(l.id)}
                      onBlur={() => setArm((a) => (a === l.id ? null : a))}
                      aria-label={arm === l.id ? "Potwierdź usunięcie leada" : "Usuń leada"}
                      title={arm === l.id ? "Kliknij jeszcze raz, żeby usunąć" : "Usuń leada"}
                      className={`inline-flex h-8 items-center justify-center gap-1 rounded-full text-[12px] font-semibold transition-colors ${arm === l.id ? "w-8 bg-[var(--cb-down)] text-white sm:w-auto sm:px-3" : "cb-faint w-8 hover:bg-[var(--cb-down-soft)] hover:text-[var(--cb-down)]"}`}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      {arm === l.id && <span className="max-sm:hidden">Usuń?</span>}
                    </button>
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
