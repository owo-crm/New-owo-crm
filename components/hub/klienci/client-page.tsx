"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, Check, ChevronLeft, Mail, MessagesSquare, Pencil, Phone, Plus } from "lucide-react";
import { deleteContactAction, saveContactAction, saveLinksAction } from "@/lib/hub/client-actions";
import {
  LINK_KINDS, LIVE, STEPS, hostOf, percent, stageAfterClick, type ClientContact, type HubClientDetail,
} from "@/lib/hub/clients";
import { fill } from "@/lib/hub/fill";
import { formatPhone } from "@/lib/hub/profile";
import { Avatar } from "../avatar";
import { CountUp, EASE_OUT, Modal, PageTitle, useToast } from "../ui";
import { ClientForm } from "./client-form";
import { StepCheck } from "./clients-view";
import { Field } from "./field";
import {
  ClientTile, LINK_ICON, linkName, sinceText, useStageChange, type ClientPatch, type ClientsCopy, type Partner, type UiCopy,
} from "./shared";

/** Страница клиента: путь до запуска, быстрые ссылки, контакты. */
export function ClientPage({
  client: fromServer,
  team,
  me,
  now,
  copy,
  ui,
  children,
}: {
  client: HubClientDetail;
  team: Partner[];
  me: string;
  now: string;
  copy: ClientsCopy;
  ui: UiCopy;
  /** Другие блоки клиента, под ссылками и контактами. */
  children?: ReactNode;
}) {
  const d = copy.detail;
  const [client, patch] = useOptimistic(fromServer, (c, { next }: ClientPatch) => ({ ...c, ...next }));
  const [dialog, setDialog] = useState<null | "client" | "links" | "contact">(null);
  const [contact, setContact] = useState<ClientContact | undefined>();
  const [formKey, setFormKey] = useState(0);
  const change = useStageChange(copy, ui, patch);
  const owner = team.find((p) => p.userId === client.ownerId);
  const live = client.stage >= LIVE;
  const close = () => setDialog(null);
  // Новый ключ при каждом открытии: форма начинается с актуальных данных, а не с прошлого черновика.
  const show = (which: typeof dialog, who?: ClientContact) => {
    setContact(who);
    setFormKey((k) => k + 1);
    setDialog(which);
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-5 md:py-6 md:pr-6 md:pl-2">
      <Link href="/klienci" className="hub-btn hub-btn-ghost -ml-3 !pl-2">
        <ChevronLeft size={17} strokeWidth={1.75} />
        {copy.back}
      </Link>
      <header className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-3">
        <ClientTile client={client} size={52} />
        <div className="min-w-0 flex-1">
          <PageTitle text={client.name} />
          {client.about && <p className="mt-0.5 text-ink-soft">{client.about}</p>}
        </div>
        {client.archived && <span className="hub-chip">{d.archived}</span>}
        <div className="flex items-center gap-2 text-ink-soft max-sm:w-full">
          {owner && <Avatar profile={owner} size={26} />}
          <span className="max-sm:flex-1">{owner ? fill(copy.owner, { name: owner.firstName || owner.email }) : copy.noOwner}</span>
          <Link href={`/czat?klient=${client.id}`} className="hub-btn sm:ml-2">
            <MessagesSquare size={15} strokeWidth={1.75} />
            {d.chat}
          </Link>
          <button type="button" className="hub-btn" onClick={() => show("client")}>
            <Pencil size={15} strokeWidth={1.75} />
            {d.edit}
          </button>
        </div>
      </header>

      <section aria-labelledby="path" className={`hub-card mt-6 p-4 md:p-5 ${live ? "hub-client-live" : ""}`}>
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 id="path" className="hub-sec">
              {d.path}
            </h2>
            {live ? (
              <p className="mt-1 text-[17px] font-semibold text-ok">
                {copy.live} <span className="text-[14px] font-normal text-ink-faint">{sinceText(client, now, copy)}</span>
              </p>
            ) : (
              <div className="mt-1 flex items-center gap-2.5 text-[17px] font-semibold">
                <StepCheck
                  key={client.stage}
                  label={fill(copy.done, { step: copy.next[STEPS[client.stage]] })}
                  onDone={() => change(client, client.stage + 1)}
                />
                <motion.span
                  key={`t${client.stage}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: EASE_OUT }}
                >
                  {copy.next[STEPS[client.stage]]}{" "}
                  <span className="text-[14px] font-normal whitespace-nowrap text-ink-faint">{sinceText(client, now, copy)}</span>
                </motion.span>
              </div>
            )}
          </div>
          <p className={`hub-h text-[34px] leading-none ${live ? "text-ok" : ""}`}>
            <CountUp value={percent(client.stage)} suffix="%" />
          </p>
        </div>
        <ol className="mt-5 grid gap-0 md:grid-cols-7">
          {STEPS.map((step, i) => {
            const done = i < client.stage;
            const current = i === client.stage;
            return (
              <li key={step} className="relative">
                {/* Линия к следующему шагу: на компьютере вправо, на телефоне вниз. */}
                {i < LIVE - 1 && (
                  <span
                    aria-hidden
                    className="absolute bg-line-strong max-md:top-8 max-md:bottom-[-12px] max-md:left-[11px] max-md:w-0.5 md:top-[21px] md:right-1.5 md:left-[30px] md:h-0.5"
                  >
                    <motion.span
                      className="absolute inset-0 origin-top-left"
                      style={{ background: live ? "var(--ok)" : "var(--focus)" }}
                      initial={false}
                      animate={{ opacity: done ? 1 : 0 }}
                      transition={{ duration: 0.3 }}
                    />
                  </span>
                )}
                <button
                  type="button"
                  aria-pressed={done}
                  aria-current={current ? "step" : undefined}
                  onClick={() => change(client, stageAfterClick(client.stage, i))}
                  className="group flex w-full cursor-pointer items-center gap-3 rounded-xl py-2.5 text-left md:flex-col md:items-start md:gap-2"
                >
                  <span
                    className={`relative grid size-6 flex-none place-items-center rounded-full transition-colors duration-300 ${
                      done
                        ? live
                          ? "bg-ok text-bg"
                          : "bg-[var(--focus)] text-bg"
                        : current
                          ? "bg-[var(--accent-soft)] shadow-[inset_0_0_0_2px_var(--focus)]"
                          : "bg-surface-2 shadow-[inset_0_0_0_1.5px_var(--line-strong)] group-hover:shadow-[inset_0_0_0_1.5px_var(--focus)]"
                    }`}
                  >
                    {done && <Check size={14} strokeWidth={2.75} />}
                  </span>
                  <span className={`text-[13.5px] ${current ? "font-semibold" : done ? "" : "text-ink-faint"} group-hover:text-ink`}>
                    {copy.steps[step]}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <div className="mt-3 grid items-start gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section aria-labelledby="links" className="hub-card p-4 md:p-5">
          <div className="flex min-h-9 items-center justify-between gap-3">
            <h2 id="links" className="hub-sec">
              {d.links}
            </h2>
            {client.links.length > 0 && (
              <button type="button" className="hub-btn hub-btn-ghost -mr-2" onClick={() => show("links")}>
                <Pencil size={15} strokeWidth={1.75} />
                {d.linksEdit}
              </button>
            )}
          </div>
          {client.links.length ? (
            <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(min(100%,200px),1fr))] gap-2">
              {client.links.map((l) => {
                const Icon = LINK_ICON[l.kind];
                return (
                  <li key={l.kind}>
                    <a
                      href={l.url}
                      target="_blank"
                      rel="noreferrer"
                      className="group flex items-center gap-3 rounded-[13px] bg-surface-2 p-3 transition-colors duration-150 hover:bg-[var(--glass-3)]"
                    >
                      <Icon size={19} strokeWidth={1.75} className="flex-none text-[var(--accent-text)]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{linkName(l, copy)}</span>
                        <span className="block truncate text-[12.5px] text-ink-faint">{hostOf(l.url)}</span>
                      </span>
                      <ArrowUpRight
                        size={16}
                        strokeWidth={1.75}
                        className="flex-none text-ink-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      />
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Hint text={d.linksEmpty} button={d.linksAdd} onClick={() => show("links")} />
          )}
        </section>

        <section aria-labelledby="contacts" className="hub-card p-4 md:p-5">
          <div className="flex min-h-9 items-center justify-between gap-3">
            <h2 id="contacts" className="hub-sec">
              {d.contacts}
            </h2>
            {client.contacts.length > 0 && (
              <button type="button" className="hub-btn hub-btn-ghost -mr-2" onClick={() => show("contact")}>
                <Plus size={16} strokeWidth={1.75} />
                {d.contactAdd}
              </button>
            )}
          </div>
          {client.contacts.length ? (
            <ul className="mt-1 divide-y divide-line">
              {client.contacts.map((p) => (
                <li key={p.id} className="flex items-center gap-1 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate">
                      <b className="font-semibold">{p.name}</b>
                      {p.role && <span className="text-ink-faint"> {p.role}</span>}
                    </p>
                    <p className="flex flex-wrap gap-x-3 text-[13px] text-ink-soft">
                      {p.phone && <span className="whitespace-nowrap">{formatPhone(p.phone)}</span>}
                      {p.email && <span className="truncate">{p.email}</span>}
                    </p>
                  </div>
                  {p.phone && (
                    <a href={`tel:${p.phone}`} className="hub-btn hub-btn-ghost hub-btn-icon" aria-label={fill(d.call, { name: p.name })}>
                      <Phone size={17} strokeWidth={1.75} />
                    </a>
                  )}
                  {p.email && (
                    <a href={`mailto:${p.email}`} className="hub-btn hub-btn-ghost hub-btn-icon" aria-label={fill(d.write, { name: p.name })}>
                      <Mail size={17} strokeWidth={1.75} />
                    </a>
                  )}
                  <button
                    type="button"
                    className="hub-btn hub-btn-ghost hub-btn-icon"
                    aria-label={`${d.contactEdit}: ${p.name}`}
                    onClick={() => show("contact", p)}
                  >
                    <Pencil size={15} strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Hint text={d.contactsEmpty} button={d.contactAdd} onClick={() => show("contact")} />
          )}
        </section>
      </div>

      {children}

      <ClientForm key={`c${formKey}`} open={dialog === "client"} onClose={close} client={client} team={team} me={me} copy={copy} ui={ui} />
      <LinksForm key={`l${formKey}`} open={dialog === "links"} onClose={close} client={client} copy={copy} ui={ui} />
      <ContactForm key={`p${formKey}`} open={dialog === "contact"} onClose={close} client={client} contact={contact} copy={copy} ui={ui} />
    </div>
  );
}

function Hint({ text, button, onClick }: { text: string; button: string; onClick: () => void }) {
  return (
    <div className="mt-1 grid justify-items-start gap-3">
      <p className="max-w-[52ch] text-ink-soft">{text}</p>
      <button type="button" className="hub-btn" onClick={onClick}>
        <Plus size={16} strokeWidth={1.75} />
        {button}
      </button>
    </div>
  );
}

type FormProps = { open: boolean; onClose: () => void; client: HubClientDetail; copy: ClientsCopy; ui: UiCopy };

/** Все виды ссылок сразу: вставил адреса, сохранил. Пустое поле = ссылки нет. */
function LinksForm({ open, onClose, client, copy, ui }: FormProps) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const current = (kind: string) => client.links.find((l) => l.kind === kind);
  const submit = (data: FormData) =>
    start(async () => {
      const input = LINK_KINDS.map((kind) => ({
        kind,
        url: String(data.get(kind) ?? ""),
        label: kind === "other" ? String(data.get("label") ?? "") : "",
      }));
      const res = await saveLinksAction(client.id, input).catch(() => ({ ok: false as const, error: ui.failed, errors: undefined }));
      setErrors((!res.ok && res.errors) || {});
      if (!res.ok) return void (res.error && toast(res.error));
      onClose();
      toast(copy.form.saved);
    });
  return (
    <Modal
      side
      open={open}
      onClose={onClose}
      title={copy.detail.links}
      closeLabel={ui.close}
      footer={
        <button type="submit" form="links-form" className="hub-btn hub-btn-pri ml-auto" disabled={pending}>
          {pending ? ui.saving : ui.save}
        </button>
      }
    >
      <form
        id="links-form"
        className="grid gap-3.5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit(new FormData(e.currentTarget));
        }}
      >
        {LINK_KINDS.map((kind) => (
          <Field
            key={kind}
            name={kind}
            type="url"
            inputMode="url"
            autoComplete="off"
            maxLength={2000}
            label={copy.links[kind]}
            error={errors[kind]}
            defaultValue={current(kind)?.url}
          />
        ))}
        <Field name="label" label={copy.detail.linkLabel} defaultValue={current("other")?.label} maxLength={60} autoComplete="off" />
      </form>
    </Modal>
  );
}

function ContactForm({ open, onClose, client, contact, copy, ui }: FormProps & { contact?: ClientContact }) {
  const d = copy.detail;
  const toast = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const failed = () => ({ ok: false as const, error: ui.failed, errors: undefined });
  const submit = (data: FormData) =>
    start(async () => {
      const input = Object.fromEntries(["name", "role", "email", "phone"].map((k) => [k, String(data.get(k) ?? "")]));
      const res = await saveContactAction(client.id, contact?.id ?? null, input).catch(failed);
      setErrors((!res.ok && res.errors) || {});
      if (!res.ok) return void (res.error && toast(res.error));
      onClose();
      toast(copy.form.saved);
    });
  const remove = (p: ClientContact) =>
    start(async () => {
      const res = await deleteContactAction(client.id, p.id).catch(failed);
      if (!res.ok) return toast(res.error ?? ui.failed);
      onClose();
      const { name, role, email, phone } = p;
      toast(fill(d.contactDeleted, { name }), () => void saveContactAction(client.id, null, { name, role, email, phone }));
    });
  return (
    <Modal open={open} onClose={onClose} title={contact ? d.contactEdit : d.contactAdd} closeLabel={ui.close} width={480}>
      <form
        className="grid gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit(new FormData(e.currentTarget));
        }}
      >
        <Field name="name" label={d.contactName} error={errors.name} defaultValue={contact?.name} maxLength={120} autoComplete="off" autoFocus />
        <Field name="role" label={d.contactRole} hint={d.contactRoleHint} error={errors.role} defaultValue={contact?.role} maxLength={80} autoComplete="off" />
        <Field name="email" type="email" label={d.contactEmail} error={errors.email} defaultValue={contact?.email} maxLength={254} autoComplete="off" />
        <Field name="phone" type="tel" label={d.contactPhone} error={errors.phone} defaultValue={contact && formatPhone(contact.phone)} autoComplete="off" />
        <div className="mt-2 flex items-center gap-2">
          {contact && (
            <button type="button" className="hub-btn hub-btn-ghost hub-btn-danger -ml-3" disabled={pending} onClick={() => remove(contact)}>
              {d.contactDelete}
            </button>
          )}
          <button type="submit" className="hub-btn hub-btn-pri ml-auto" disabled={pending}>
            {pending ? ui.saving : ui.save}
          </button>
        </div>
      </form>
    </Modal>
  );
}
