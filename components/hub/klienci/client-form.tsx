"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore } from "lucide-react";
import { createClientAction, setArchivedAction, updateClientAction } from "@/lib/hub/client-actions";
import { STEPS, type HubClient } from "@/lib/hub/clients";
import { fill } from "@/lib/hub/fill";
import { fullName } from "@/lib/hub/profile";
import { Modal, useToast } from "../ui";
import { Field } from "./field";
import type { ClientsCopy, Partner, UiCopy } from "./shared";

/** Новый клиент (client не передан) или правка. Новый сразу открывается на своей странице. */
export function ClientForm({
  open,
  onClose,
  client,
  team,
  me,
  copy,
  ui,
}: {
  open: boolean;
  onClose: () => void;
  client?: HubClient;
  team: Partner[];
  me: string;
  copy: ClientsCopy;
  ui: UiCopy;
}) {
  const f = copy.form;
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = (data: FormData) =>
    start(async () => {
      const input = { name: data.get("name"), about: data.get("about"), ownerId: data.get("ownerId") || null };
      const res = await (client ? updateClientAction(client.id, input) : createClientAction(input, Number(data.get("stage")))).catch(
        () => ({ ok: false as const, error: ui.failed, errors: undefined }),
      );
      setErrors((!res.ok && res.errors) || {});
      if (!res.ok) return void (res.error && toast(res.error));
      onClose();
      if (client) toast(f.saved);
      else router.push(`/klienci/${res.id}`);
    });

  const archive = (archived: boolean) =>
    start(async () => {
      if (!client) return;
      const res = await setArchivedAction(client.id, archived).catch(() => ({ ok: false as const, error: ui.failed }));
      if (!res.ok) return toast(res.error ?? ui.failed);
      onClose();
      toast(fill(archived ? f.archivedToast : f.restoredToast, { name: client.name }), () => archive(!archived));
    });

  return (
    <Modal open={open} onClose={onClose} title={client ? f.edit : f.new} closeLabel={ui.close} width={480}>
      {/* onSubmit, а не action: с action React очистил бы поля и после ошибки. */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(new FormData(e.currentTarget));
        }}
        className="grid gap-4"
        noValidate
      >
        <Field name="name" label={f.name} error={errors.name} defaultValue={client?.name} maxLength={120} autoComplete="off" autoFocus />
        <Field name="about" label={f.about} hint={f.aboutHint} error={errors.about} defaultValue={client?.about} maxLength={160} autoComplete="off" />
        <div className={`grid gap-4 ${client ? "" : "sm:grid-cols-2"}`}>
          <label>
            <span className="hub-label">{f.owner}</span>
            <select name="ownerId" className="hub-input" defaultValue={client ? (client.ownerId ?? "") : me}>
              {team.map((p) => (
                <option key={p.userId} value={p.userId}>
                  {fullName(p) || p.email}
                </option>
              ))}
              <option value="">{f.nobody}</option>
            </select>
          </label>
          {!client && (
            <label>
              <span className="hub-label">{f.stage}</span>
              <select name="stage" className="hub-input" defaultValue={0}>
                {STEPS.map((s, i) => (
                  <option key={s} value={i}>
                    {copy.steps[s]}
                  </option>
                ))}
                <option value={STEPS.length}>{copy.live}</option>
              </select>
            </label>
          )}
        </div>
        <div className="mt-2 flex items-center gap-2">
          {client && (
            <button type="button" className="hub-btn hub-btn-ghost -ml-3" disabled={pending} onClick={() => archive(!client.archived)}>
              {client.archived ? <ArchiveRestore size={16} strokeWidth={1.75} /> : <Archive size={16} strokeWidth={1.75} />}
              {client.archived ? f.restore : f.archive}
            </button>
          )}
          <button type="submit" className="hub-btn hub-btn-pri ml-auto" disabled={pending}>
            {pending ? ui.saving : client ? ui.save : f.create}
          </button>
        </div>
      </form>
    </Modal>
  );
}
