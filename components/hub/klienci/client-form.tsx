"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore } from "lucide-react";
import { createClientAction, setArchivedAction, updateClientAction } from "@/lib/hub/client-actions";
import { STEPS, type HubClient } from "@/lib/hub/clients";
import { fill } from "@/lib/hub/fill";
import { Select } from "../dropdown";
import { Modal, useToast } from "../ui";
import { Field } from "./field";
import type { ClientsCopy, UiCopy } from "./shared";

/** Новый клиент (client не передан) или правка. Новый сразу открывается на своей странице. */
export function ClientForm({
  open,
  onClose,
  client,
  copy,
  ui,
}: {
  open: boolean;
  onClose: () => void;
  client?: HubClient;
  copy: ClientsCopy;
  ui: UiCopy;
}) {
  const f = copy.form;
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [stage, setStage] = useState("0");
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = (data: FormData) =>
    start(async () => {
      const input = { name: data.get("name"), about: data.get("about") };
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
        {!client && (
          <div>
            <span className="hub-label">{f.stage}</span>
            <Select
              name="stage"
              label={f.stage}
              value={stage}
              onChange={setStage}
              options={[...STEPS.map((step, i) => ({ id: String(i), label: copy.steps[step] })), { id: String(STEPS.length), label: copy.live }]}
            />
          </div>
        )}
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
