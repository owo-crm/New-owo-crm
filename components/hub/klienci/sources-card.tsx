"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Megaphone, Plus, SearchCheck, Unlink } from "lucide-react";
import type pl from "@/messages/pl.json";
import {
  attachSourceAction, availableSourcesAction, compareSourceAction, detachSourceAction, setClientCrmAction, setUseHubAction,
  type SourceResult,
} from "@/lib/hub/source-actions";
import { fill } from "@/lib/hub/fill";
import type { Available, ClientSource, ClientSources, Comparison } from "@/lib/hub/sources";
import { Select } from "../dropdown";
import { Modal, useToast } from "../ui";
import type { UiCopy } from "./shared";

export type SourcesCopy = (typeof pl)["hub"]["sources"];

const number = new Intl.NumberFormat("pl-PL");
const money = (grosze: number, currency: string) =>
  new Intl.NumberFormat("pl-PL", { style: "currency", currency, maximumFractionDigits: 0 }).format(grosze / 100);
const when = (iso: string) =>
  new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(
    new Date(iso),
  );
const NO_CRM = "";

/** Реклама и сайт клиента: какие аккаунты его, цифры за 30 дней и чья CRM их показывает. */
export function SourcesCard({ clientId, data, copy, ui }: { clientId: string; data: ClientSources; copy: SourcesCopy; ui: UiCopy }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [available, setAvailable] = useState<Available | null>(null);
  const [checked, setChecked] = useState<{ source: ClientSource; comparison: Comparison } | null>(null);
  const [detaching, setDetaching] = useState<ClientSource | null>(null);

  const run = (action: () => Promise<SourceResult>, message: string, after?: () => void) =>
    start(async () => {
      const res = await action().catch(() => ({ ok: false as const, error: ui.failed }));
      toast(res.ok ? message : res.error);
      if (res.ok) after?.();
    });
  const load = () => {
    setAvailable(null);
    setOpen(true);
    start(async () => {
      try {
        setAvailable(await availableSourcesAction());
      } catch {
        setOpen(false);
        toast(copy.errors.list);
      }
    });
  };
  const compare = (source: ClientSource) =>
    start(async () => {
      const res = await compareSourceAction(clientId, source.id).catch(() => ({ ok: false as const, error: ui.failed }));
      if (res.ok) setChecked({ source, comparison: res.comparison });
      else toast(res.error);
    });

  return (
    <section aria-labelledby="sources" aria-busy={pending} className="hub-card mt-3 p-4 md:p-5">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id="sources" className="hub-sec">
          {copy.title}
        </h2>
        <button type="button" className="hub-btn hub-btn-ghost -mr-2 max-sm:-ml-3" onClick={load} disabled={pending}>
          <Plus size={16} strokeWidth={1.75} />
          {copy.add}
        </button>
      </div>

      {data.sources.length ? (
        <ul className="mt-1 divide-y divide-line">
          {data.sources.map((s) => (
            <SourceRow
              key={s.id}
              source={s}
              copy={copy}
              pending={pending}
              onCompare={() => compare(s)}
              onBack={() => run(() => setUseHubAction(clientId, s.id, false), copy.switchedBack)}
              onDetach={() => setDetaching(s)}
              hasCrm={Boolean(data.crm)}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-1 max-w-[60ch] text-ink-soft">{copy.empty}</p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3">
        <span className="text-ink-soft">{copy.crm}</span>
        {data.sources.length ? (
          <b className="font-semibold">{data.crm?.name ?? copy.crmNone}</b>
        ) : (
          <Select
            label={copy.crm}
            variant="bare"
            value={data.crm?.id ?? NO_CRM}
            options={[{ id: NO_CRM, label: copy.crmNone }, ...data.crms.map((c) => ({ id: c.id, label: c.name }))]}
            onChange={(id) => run(() => setClientCrmAction(clientId, id || null), copy.saved)}
            disabled={pending}
          />
        )}
        <span className="w-full text-[13px] text-ink-faint">{data.sources.length ? copy.crmLocked : copy.crmHint}</span>
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={copy.add} closeLabel={ui.close} side>
        {available ? (
          <Picker
            available={available}
            clientId={clientId}
            copy={copy}
            pending={pending}
            onPick={(platform, id) => run(() => attachSourceAction(clientId, platform, id), copy.attached, () => setOpen(false))}
          />
        ) : (
          <p role="status" className="text-ink-soft">
            {copy.loading}
          </p>
        )}
      </Modal>

      <Modal
        open={checked !== null}
        onClose={() => setChecked(null)}
        title={copy.compareTitle}
        closeLabel={ui.close}
        width={480}
        footer={
          <>
            <button type="button" className="hub-btn hub-btn-ghost ml-auto" onClick={() => setChecked(null)}>
              {ui.cancel}
            </button>
            <button
              type="button"
              className="hub-btn hub-btn-pri"
              disabled={pending}
              onClick={() => checked && run(() => setUseHubAction(clientId, checked.source.id, true), copy.switched, () => setChecked(null))}
            >
              {copy.switch}
            </button>
          </>
        }
      >
        {checked && <Compared {...checked.comparison} copy={copy} />}
      </Modal>

      <Modal
        open={detaching !== null}
        onClose={() => setDetaching(null)}
        title={fill(copy.detachTitle, { name: detaching?.name ?? "" })}
        closeLabel={ui.close}
        width={440}
        footer={
          <>
            <button type="button" className="hub-btn hub-btn-ghost ml-auto" onClick={() => setDetaching(null)}>
              {ui.cancel}
            </button>
            <button
              type="button"
              className="hub-btn hub-btn-danger"
              disabled={pending}
              onClick={() => detaching && run(() => detachSourceAction(clientId, detaching.id), copy.detached, () => setDetaching(null))}
            >
              {copy.detach}
            </button>
          </>
        }
      >
        <p>{copy.detachText}</p>
      </Modal>
    </section>
  );
}

function SourceRow({
  source: s,
  copy,
  pending,
  hasCrm,
  onCompare,
  onBack,
  onDetach,
}: {
  source: ClientSource;
  copy: SourcesCopy;
  pending: boolean;
  hasCrm: boolean;
  onCompare: () => void;
  onBack: () => void;
  onDetach: () => void;
}) {
  const site = s.platform === "search_console";
  const Icon = site ? SearchCheck : Megaphone;
  const stats: [string, string][] = site
    ? [
        [copy.clicks, number.format(s.clicks)],
        [copy.impressions, number.format(s.impressions)],
        [copy.position, s.position === null ? "–" : number.format(s.position)],
      ]
    : [
        [copy.spend, money(s.spend, s.currency)],
        [copy.clicks, number.format(s.clicks)],
        [copy.leads, number.format(s.leads)],
      ];
  return (
    <li className="py-3.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="flex min-w-0 flex-1 basis-[220px] items-center gap-3">
          <Icon size={19} strokeWidth={1.75} className="flex-none text-[var(--accent-text)]" />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{s.name}</span>
            <span className="block truncate text-[12.5px] text-ink-faint">
              {site ? copy.site : copy.meta} · {s.paused ? copy.paused : s.lastSyncedAt ? fill(copy.synced, { when: when(s.lastSyncedAt) }) : copy.never}
            </span>
          </span>
        </span>
        <dl className="grid grid-cols-3 gap-4 max-sm:order-3 max-sm:w-full sm:w-[300px]">
          {stats.map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-[12.5px] text-ink-faint">{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          className="hub-btn hub-btn-ghost hub-btn-icon"
          aria-label={`${copy.detach}: ${s.name}`}
          disabled={pending}
          onClick={onDetach}
        >
          <Unlink size={16} strokeWidth={1.75} />
        </button>
      </div>
      {s.lastError && <p className="hub-error break-words">{s.lastError}</p>}
      {s.hubError && !s.lastError && <p className="hub-error break-words">{fill(copy.hubError, { error: s.hubError })}</p>}
      {site && hasCrm && (
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[13px] text-ink-soft">
          {s.useHub ? copy.viaHub : copy.viaCrm}
          <button type="button" className="hub-btn hub-btn-ghost max-sm:-ml-3" disabled={pending} onClick={s.useHub ? onBack : onCompare}>
            {s.useHub ? copy.back : copy.compare}
          </button>
        </p>
      )}
    </li>
  );
}

function Picker({
  available,
  clientId,
  copy,
  pending,
  onPick,
}: {
  available: Available;
  clientId: string;
  copy: SourcesCopy;
  pending: boolean;
  onPick: (platform: string, externalId: string) => void;
}) {
  return (
    <div className="grid gap-7">
      {(["meta", "search_console"] as const).map((platform) => {
        const state = available[platform];
        return (
          <section key={platform} aria-label={platform === "meta" ? copy.meta : copy.site}>
            <h3 className="hub-sec">{platform === "meta" ? copy.meta : copy.site}</h3>
            {!state.connected ? (
              <p className="mt-2 text-ink-soft">
                {state.error ?? copy.notConnected}{" "}
                <Link href="/polaczenia" className="font-semibold text-ink underline underline-offset-4">
                  {copy.toConnections}
                </Link>
              </p>
            ) : !state.items.length ? (
              <p className="mt-2 text-ink-soft">{copy.nothing}</p>
            ) : (
              <ul className="mt-1 divide-y divide-line">
                {state.items.map((item) => (
                  <li key={item.externalId} className="flex items-center gap-3 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{item.name}</span>
                      <span className="block truncate text-[12.5px] text-ink-faint">{item.externalId}</span>
                    </span>
                    {item.clientId ? (
                      <span className="max-w-[45%] truncate text-[13px] text-ink-faint">
                        {item.clientId === clientId ? copy.here : item.clientName}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="hub-btn"
                        disabled={pending}
                        aria-label={`${copy.choose}: ${item.name}`}
                        onClick={() => onPick(platform, item.externalId)}
                      >
                        {copy.choose}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function Compared({ from, to, hub, crm, copy }: Comparison & { copy: SourcesCopy }) {
  const same = hub.clicks === crm.clicks && hub.impressions === crm.impressions;
  return (
    <>
      <p className="text-ink-soft">{fill(copy.compareLead, { from, to })}</p>
      <table className="mt-4 w-full text-left tabular-nums">
        <thead className="text-[13px] text-ink-faint">
          <tr>
            <td />
            <th scope="col" className="pb-2 font-normal">{copy.clicks}</th>
            <th scope="col" className="pb-2 font-normal">{copy.impressions}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line border-y border-line">
          {([[copy.inCrm, crm], [copy.fromHub, hub]] as const).map(([label, sum]) => (
            <tr key={label}>
              <th scope="row" className="py-2.5 font-normal text-ink-soft">{label}</th>
              <td className="font-semibold">{number.format(sum.clicks)}</td>
              <td className="font-semibold">{number.format(sum.impressions)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={`mt-4 ${same ? "font-semibold text-ok" : ""}`}>{same ? copy.same : copy.different}</p>
    </>
  );
}
