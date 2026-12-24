"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, Send } from "lucide-react";
import { buildHref, listHref } from "@/lib/hub/poczta/href";
import { messageTime } from "@/lib/hub/poczta/time";
import { saveReportAction, sendReportAction, setRecipientAction, setReportAutoAction } from "@/lib/hub/raporty/actions";
import { count, gaps, hasNumbers, PDF_NAMES, type AdsSource, type ReportKind, type SeoSource, type SourceKey } from "@/lib/hub/raporty/report";
import type { ReportView } from "@/lib/hub/raporty/repository";
import { Modal, useToast } from "../ui";
import { fill, personName, useMail } from "./context";
import { LetterFrame } from "./editor";

const day = (iso: string) => new Intl.DateTimeFormat("pl-PL", { timeZone: "UTC", day: "numeric", month: "long" }).format(new Date(`${iso}T00:00:00Z`));
/** «12 400» → 12400, пусто → null, остальное → undefined. */
const parseNumber = (text: string) => {
  const clean = text.replace(/\s/g, "");
  if (!clean) return null;
  return /^\d{1,9}$/.test(clean) ? Number(clean) : undefined;
};
const shown = (n: number | null) => (n === null ? "" : count(n));

type Props = {
  view: ReportView; kind: ReportKind; subject: string; letter: string; files: SourceKey[];
  /** Рапорт за тот же период, который ушёл не отсюда. */
  elsewhere: { threadId: string; sentAt: string } | null;
};

export function BuildReport({ view, kind, subject, letter, files, elsewhere }: Props) {
  const { copy, ui, now, me, team } = useMail();
  const c = copy.build;
  const toast = useToast();
  const [busy, start] = useTransition();
  const [confirm, setConfirm] = useState<null | "send" | "auto">(null);
  const { client, data, recipients } = view;
  const target = { clientId: client.id, kind, from: data.period.from };
  const done = view.status === "sent";
  const locked = done || view.status === "sending";
  const to = recipients.filter((r) => r.on);
  const form = useFields(view, target, locked);
  const autoBy = team.find((p) => p.userId === client.autoBy);
  const run = (work: () => Promise<{ ok: true } | { ok: false; error: string }>, message?: string) =>
    start(async () => {
      const r = await work().catch(() => ({ ok: false as const, error: c.errors.save }));
      if (!r.ok) toast(r.error);
      else if (message) toast(message);
      setConfirm(null);
    });
  const ask = async () => {
    // Последняя правка должна попасть в письмо.
    if (!to.length) return toast(c.errors.recipients);
    if (!hasNumbers(data)) return toast(c.errors.empty);
    if (await form.flush()) setConfirm("send");
  };
  const send = () =>
    start(async () => {
      const r = await sendReportAction(target).catch(() => ({ ok: false as const, error: c.errors.unknown }));
      toast(r.ok ? (r.demo ? c.sentDemo : c.sent) : r.error);
      setConfirm(null);
    });
  const inTimeline = (threadId: string) => listHref({ folder: "raporty", filter: "wszystkie", q: "", limit: 60 }, { person: client.id, threadId });
  const sources: { key: SourceKey | "ads"; source: AdsSource | SeoSource | null }[] = [
    ...(data.ads.length ? data.ads.map((source) => ({ key: source.key, source })) : [{ key: "ads" as const, source: null }]),
    { key: "search_console", source: data.seo },
  ];
  const missing = [...(data.ads.length ? [] : [c.sources.ads]), ...gaps(data).map((s) => c.sources[s.key])];

  const notice: { text: string; tone: "ok" | "hold" | "urgent"; thread?: string | null } | null =
    done && view.bounced ? { text: c.states.bounced, tone: "urgent", thread: view.threadId }
    : done ? { text: fill(c.states.sent, { when: messageTime(view.sentAt!, new Date(now)) }), tone: "ok", thread: view.threadId }
    : view.status === "sending" ? { text: c.states.sending, tone: "hold" }
    : view.status === "unknown" ? { text: c.states.unknown, tone: "urgent" }
    : elsewhere ? { text: fill(c.states.elsewhere, { when: messageTime(elsewhere.sentAt, new Date(now)) }), tone: "hold", thread: elsewhere.threadId }
    : view.autoProblem ? { text: c.autoProblems[view.autoProblem], tone: "hold" }
    : null;

  return (
    <article aria-labelledby="build-client" className="flex min-h-0 min-w-0 flex-col">
      <header className="flex flex-none items-center gap-3 border-b border-line px-4 py-3 lg:px-6">
        <Link href={buildHref({ kind, from: data.period.from })} aria-label={c.backList} className="hub-btn hub-btn-ghost hub-btn-icon -ml-2 lg:hidden">
          <ArrowLeft size={18} strokeWidth={1.75} />
        </Link>
        <div className="min-w-0 flex-1">
          <h2 id="build-client" className="hub-h truncate text-[18px] leading-snug"><Link href={`/klienci/${client.id}`} className="hover:underline">{client.name}</Link></h2>
          <p className="truncate text-[13px] text-ink-faint">{subject}</p>
        </div>
        {(!locked || view.bounced) && (
          <button type="button" onClick={ask} disabled={busy} className="hub-btn hub-btn-pri">
            <Send size={16} strokeWidth={1.75} /> {view.bounced || view.status === "unknown" ? c.sendAgain : c.send}
          </button>
        )}
      </header>
      <div className="hub-scroll min-h-0 flex-1 overflow-y-auto xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,400px)] xl:overflow-hidden">
        <div className="hub-scroll min-h-0 min-w-0 px-4 pt-5 pb-8 lg:px-6 xl:overflow-y-auto">
          <div className="grid max-w-[620px] gap-7">
            {notice && (
              <div role="status" className={`flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[13px] px-4 py-3 ${notice.tone === "ok" ? "bg-[var(--ok-soft)] text-ok" : notice.tone === "hold" ? "bg-[var(--hold-soft)] text-hold" : "bg-[var(--urgent-soft)] text-urgent"}`}>
                <p className="min-w-0 flex-1 basis-[240px]">{notice.text}</p>
                {notice.thread && <Link href={inTimeline(notice.thread)} prefetch={false} className="font-semibold underline underline-offset-2">{c.openSent}</Link>}
              </div>
            )}

            <Section id="build-data" title={c.data}>
              <ul className="divide-y divide-line border-y border-line">
                {sources.map(({ key, source }) => <SourceRow key={key} name={c.sources[key]} source={source} target={target} />)}
              </ul>
              {data.manualSpend && <p className="hub-hint">{c.manualSpend}</p>}
              {data.leads.cur !== null && <p className="hub-hint">{c.leads[data.leads.basis]}</p>}
            </Section>

            <Section id="build-hand" title={c.byHand}>
              <div className="grid gap-5 sm:grid-cols-2">
                <NumberField id="organic" label={c.organic} hint={c.organicHint} value={form.values.organic} error={c.numberInvalid} disabled={locked}
                  onChange={(organic) => form.set({ organic })} onBlur={() => void form.flush()} />
                {data.newClients.basis === "crm" ? (
                  <div>
                    <p className="hub-label">{c.newClients}</p>
                    <p className="flex min-h-10 items-center">{fill(c.newClientsCrm, { n: count(data.newClients.cur ?? 0) })}</p>
                  </div>
                ) : (
                  <NumberField id="new-clients" label={c.newClients} hint={c.newClientsHint} value={form.values.clients} error={c.numberInvalid} disabled={locked}
                    onChange={(clients) => form.set({ clients })} onBlur={() => void form.flush()} />
                )}
              </div>
              <div className="mt-5">
                <label htmlFor="build-note" className="hub-label">{c.note}</label>
                <textarea
                  id="build-note" rows={4} maxLength={2000} className="hub-input" placeholder={c.notePlaceholder} disabled={locked} aria-describedby="build-note-hint"
                  value={form.values.note} onChange={(e) => form.set({ note: e.target.value })} onBlur={() => void form.flush()}
                />
                <p id="build-note-hint" className="hub-hint">{form.saving ? c.saving : c.noteHint}</p>
              </div>
            </Section>

            <Section id="build-to" title={c.recipients}>
              {recipients.length ? (
                <>
                  <ul className="grid gap-1">
                    {recipients.map((r) => (
                      <li key={r.id}>
                        <Check on={r.on} disabled={busy} onChange={(on) => run(() => setRecipientAction(client.id, r.id, on))}>
                          <span className="font-semibold">{r.name}</span> <span className="break-all text-ink-soft">{r.email}</span>
                        </Check>
                      </li>
                    ))}
                  </ul>
                  {!to.length && <p className="hub-hint">{c.pickRecipient}</p>}
                </>
              ) : (
                <p className="text-ink-soft">{c.noContacts} <Link href={`/klienci/${client.id}`} className="font-semibold text-[var(--accent-text)] underline underline-offset-2">{c.addContact}</Link></p>
              )}
            </Section>

            <Section id="build-auto" title={c.auto}>
              <Check
                on={client.autoBy !== null} disabled={busy}
                onChange={(on) => (!on ? run(() => setReportAutoAction(client.id, false), c.autoIsOff) : to.length ? setConfirm("auto") : toast(c.errors.recipients))}
              >
                <span className="font-semibold">{c.autoLabel}</span>
              </Check>
              <p className="hub-hint">{c.autoHint}{autoBy && ` ${fill(c.autoBy, { name: personName(autoBy) })}.`}</p>
            </Section>
          </div>
        </div>
        <section aria-label={c.preview} className="hub-scroll min-h-0 border-line px-4 pt-5 pb-8 max-xl:border-t lg:px-6 xl:overflow-y-auto xl:border-l xl:px-4">
          <h3 className="hub-sec mb-3">{c.preview}</h3>
          <LetterFrame letter={letter} device="phone" />
        </section>
      </div>

      <Modal
        open={confirm === "send"} onClose={() => setConfirm(null)} title={c.confirmTitle} closeLabel={ui.close} width={480}
        footer={
          <>
            <button type="button" onClick={() => setConfirm(null)} className="hub-btn ml-auto">{ui.cancel}</button>
            <button type="button" onClick={send} disabled={busy} className="hub-btn hub-btn-pri"><Send size={16} strokeWidth={1.75} /> {busy ? c.sending : c.send}</button>
          </>
        }
      >
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2">
          <dt className="text-ink-soft">{c.confirmTo}</dt><dd className="font-semibold break-words">{to.map((r) => r.email).join(", ")}</dd>
          <dt className="text-ink-soft">{c.confirmSubject}</dt><dd className="break-words">{subject}</dd>
          <dt className="text-ink-soft">{c.confirmFiles}</dt><dd className="break-words">{files.map((f) => PDF_NAMES[f]).join(", ")}</dd>
        </dl>
        {missing.length > 0 && <p className="mt-4 rounded-[13px] bg-[var(--hold-soft)] px-4 py-3 text-hold">{fill(c.confirmGaps, { sources: missing.join(", ") })}</p>}
        <p className="mt-4 text-[13px] text-ink-faint">{fill(c.confirmReply, { email: me.email })}</p>
      </Modal>
      <Modal
        open={confirm === "auto"} onClose={() => setConfirm(null)} title={c.autoTitle} closeLabel={ui.close} width={440}
        footer={
          <>
            <button type="button" onClick={() => setConfirm(null)} className="hub-btn ml-auto">{ui.cancel}</button>
            <button type="button" disabled={busy} onClick={() => run(() => setReportAutoAction(client.id, true), c.autoIsOn)} className="hub-btn hub-btn-pri">{c.autoOn}</button>
          </>
        }
      >
        <p className="break-words text-ink-soft">{fill(c.autoText, { client: client.name, emails: to.map((r) => r.email).join(", ") })}</p>
      </Modal>
    </article>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="hub-h mb-3 text-[16px]">{title}</h3>
      {children}
    </section>
  );
}

function SourceRow({ name, source, target }: { name: string; source: AdsSource | SeoSource | null; target: { clientId: string; kind: ReportKind; from: string } }) {
  const c = useMail().copy.build;
  const problem = source ? source.problem : "notConnected";
  const state = source?.coverage ?? "none";
  const file = source?.cur ? PDF_NAMES[source.key] : null;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-[220px]">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{name}</span>
          <span className="hub-chip" data-tone={state === "full" ? "ok" : problem === "notConnected" ? undefined : state === "partial" || problem === "delay" ? "hold" : "urgent"}>
            {state === "partial" && !source?.until ? c.chips.incomplete : fill(c.coverage[state], { day: source?.until ? day(source.until) : "" })}
          </span>
        </p>
        {problem && <p className="mt-1 text-[13px] break-words text-ink-soft">{fill(c.problems[problem], { detail: source?.detail ?? "" })}</p>}
      </div>
      {file && (
        <a href={`/poczta/raport/pdf?${buildHref({ client: target.clientId, kind: target.kind, from: target.from }).split("?")[1]}&zrodlo=${source!.key}`} target="_blank" rel="noreferrer" className="hub-btn">
          <FileText size={16} strokeWidth={1.75} /> {fill(c.pdf, { file })}
        </a>
      )}
      {problem === "notConnected" && <Link href={`/klienci/${target.clientId}#sources`} className="hub-btn">{c.assign}</Link>}
    </li>
  );
}

function Check({ on, onChange, disabled, children }: { on: boolean; onChange: (on: boolean) => void; disabled: boolean; children: ReactNode }) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-3">
      <input type="checkbox" className="size-[18px] flex-none cursor-pointer accent-[var(--accent)]" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="min-w-0">{children}</span>
    </label>
  );
}

function NumberField({ id, label, hint, error, value, disabled, onChange, onBlur }: {
  id: string; label: string; hint: string; error: string; value: string; disabled: boolean; onChange: (value: string) => void; onBlur: () => void;
}) {
  const invalid = parseNumber(value) === undefined;
  return (
    <div>
      <label htmlFor={id} className="hub-label">{label}</label>
      <input
        id={id} inputMode="numeric" autoComplete="off" className="hub-input tabular-nums" value={value} disabled={disabled} aria-invalid={invalid} aria-describedby={`${id}-hint`}
        onChange={(e) => onChange(e.target.value)} onBlur={onBlur}
      />
      <p id={`${id}-hint`} className={invalid ? "hub-error" : "hub-hint"}>{invalid ? error : hint}</p>
    </div>
  );
}

/** Поля сохраняются сами: через секунду после правки или при выходе из поля. Предпросмотр обновляется следом. */
function useFields(view: ReportView, target: { clientId: string; kind: ReportKind; from: string }, locked: boolean) {
  const { copy } = useMail();
  const toast = useToast();
  const [values, setValues] = useState({ note: view.note, organic: shown(view.organicReach), clients: shown(view.newClients) });
  const [saving, setSaving] = useState(false);
  const latest = useRef(values);
  const stored = useRef(JSON.stringify(values));
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const save = async () => {
    const current = latest.current;
    const text = JSON.stringify(current);
    if (locked || text === stored.current) return true;
    const [organicReach, newClients] = [parseNumber(current.organic), parseNumber(current.clients)];
    if (organicReach === undefined || newClients === undefined) return false;
    setSaving(true);
    const r = await saveReportAction(target, { note: current.note, organicReach, newClients }).catch(() => ({ ok: false as const, error: copy.build.errors.save }));
    setSaving(false);
    if (r.ok) stored.current = text;
    else toast(r.error);
    return r.ok;
  };
  // По очереди: поздний ответ старой правки не перезапишет новую.
  const flush = () => {
    clearTimeout(timer.current);
    return (queue.current = queue.current.then(save));
  };
  const set = (patch: Partial<typeof values>) => {
    latest.current = { ...latest.current, ...patch };
    setValues(latest.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 1000);
  };
  const last = useRef(flush);
  useEffect(() => {
    last.current = flush;
  });
  // Перешли к другому клиенту раньше, чем прошла секунда: правка не пропадает.
  useEffect(() => () => void last.current(), []);
  return { flush, saving, values, set };
}
