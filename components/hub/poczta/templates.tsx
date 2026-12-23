"use client";

import { useId, useMemo, useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { deleteTemplateAction, saveTemplateAction } from "@/lib/hub/poczta/actions";
import { fillHtml, fillText } from "@/lib/hub/poczta/fields";
import { htmlToText } from "@/lib/hub/poczta/html";
import { TEMPLATE_CATEGORIES, type MailTemplate, type TemplateCategory } from "@/lib/hub/poczta/types";
import { EASE_OUT, Empty, Modal, useToast } from "../ui";
import { fill, personName, useMail } from "./context";
import { EditorLayout, LockedRow } from "./editor";
import { RichText } from "./rich-text";

type Editing = Omit<MailTemplate, "id"> & { id: string | null };
const BLANK: Editing = { id: null, name: "", category: "offer", subject: "", bodyHtml: '<p>Cześć <span data-field="imie">{imię}</span>,</p><p></p><p>Pozdrawiam,</p>' };

function TemplateEditor({ initial, onDone }: { initial: Editing; onDone: () => void }) {
  const { copy, me, ui } = useMail();
  const c = copy.templates;
  const id = useId();
  const toast = useToast();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(true);
  const [busy, start] = useTransition();
  const sample = useMemo(() => fillHtml(value.bodyHtml, { imie: c.sampleName, firma: c.sampleCompany }), [value.bodyHtml, c]);
  const close = () => {
    setOpen(false);
    setTimeout(onDone, 200);
  };
  const save = (x: Editing) => saveTemplateAction({ ...x, id: x.id });
  return (
    <Modal
      open={open} onClose={close} title={initial.id ? c.edit : c.new} closeLabel={ui.close} width={1180}
      footer={
        <>
          {initial.id && (
            <button
              type="button" disabled={busy} className="hub-btn hub-btn-ghost hub-btn-danger"
              onClick={() => start(async () => {
                await deleteTemplateAction(initial.id!);
                toast(c.deleted, () => void save({ ...initial, id: null }));
                close();
              })}
            >
              <Trash2 size={16} strokeWidth={1.75} /> {c.delete}
            </button>
          )}
          <span className="flex-1" />
          <button type="button" onClick={close} className="hub-btn max-md:hidden">{ui.cancel}</button>
          <button
            type="button" disabled={busy} className="hub-btn hub-btn-pri"
            onClick={() => start(async () => {
              const result = await save(value);
              if (!result.ok) return setError(result.error);
              toast(c.saved);
              close();
            })}
          >
            {busy ? ui.saving : ui.save}
          </button>
        </>
      }
    >
      <EditorLayout
        html={sample} profile={me}
        write={
          <>
            {error && <p role="alert" className="hub-error mt-0">{error}</p>}
            <div className="grid grid-cols-[minmax(0,1fr)_160px] gap-3">
              <div>
                <label htmlFor={`${id}-n`} className="hub-label">{c.name}</label>
                <input id={`${id}-n`} value={value.name} maxLength={80} onChange={(e) => (setError(""), setValue({ ...value, name: e.target.value }))} className="hub-input" />
              </div>
              <div>
                <label htmlFor={`${id}-c`} className="hub-label">{c.category}</label>
                <select id={`${id}-c`} value={value.category} onChange={(e) => setValue({ ...value, category: e.target.value as TemplateCategory })} className="hub-input">
                  {TEMPLATE_CATEGORIES.map((x) => <option key={x} value={x}>{c.categories[x]}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor={`${id}-s`} className="hub-label">{c.subject}</label>
              <input id={`${id}-s`} value={value.subject} maxLength={200} onChange={(e) => setValue({ ...value, subject: e.target.value })} className="hub-input" />
            </div>
            <LockedRow text={copy.editor.header} note={copy.editor.headerNote} />
            <div className="flex min-h-[260px] flex-1 flex-col *:flex-1">
              <RichText
                tokens html={value.bodyHtml} revision={0} onChange={(bodyHtml) => setValue((v) => ({ ...v, bodyHtml }))}
                label={copy.editor.body} placeholder={copy.editor.placeholder}
              />
            </div>
            <LockedRow text={fill(copy.editor.footer, { name: personName(me) })} note={copy.editor.footerNote} />
          </>
        }
      />
    </Modal>
  );
}

export function TemplatesView() {
  const { copy, templates } = useMail();
  const c = copy.templates;
  const [editing, setEditing] = useState<Editing | null>(null);
  const add = (
    <button type="button" onClick={() => setEditing(BLANK)} className="hub-btn hub-btn-pri">
      <Plus size={16} strokeWidth={2} /> {c.new}
    </button>
  );
  return (
    <div className="hub-scroll min-h-0 overflow-y-auto p-4 lg:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="hub-h text-[22px]">{c.title}</h1>
        {templates.length > 0 && add}
      </div>
      {!templates.length && <Empty title={c.empty} text={c.emptyText} action={add} />}
      {TEMPLATE_CATEGORIES.map((cat) => {
        const list = templates.filter((x) => x.category === cat);
        if (!list.length) return null;
        return (
          <section key={cat} className="mb-6">
            <h2 className="hub-sec mb-2">{c.categories[cat]}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {list.map((x, i) => (
                <motion.li key={x.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE_OUT, delay: i * 0.04 }}>
                  <button
                    type="button" onClick={() => setEditing(x)}
                    className="flex h-full w-full cursor-pointer flex-col rounded-[16px] bg-[var(--glass-2)] p-4 text-left shadow-[inset_0_0_0_1px_var(--line)] transition-[background-color,box-shadow] duration-150 hover:bg-[var(--glass-3)] hover:shadow-[inset_0_0_0_1px_var(--line-strong)]"
                  >
                    <span className="font-semibold">{x.name}</span>
                    <span className="mt-0.5 text-ink-soft">{fillText(x.subject, { firma: c.sampleCompany, imie: c.sampleName })}</span>
                    <span className="mt-2 line-clamp-3 text-[13px] text-ink-faint">{htmlToText(x.bodyHtml).replace(/\n+/g, " ")}</span>
                  </button>
                </motion.li>
              ))}
            </ul>
          </section>
        );
      })}
      {editing && <TemplateEditor key={editing.id ?? "new"} initial={editing} onDone={() => setEditing(null)} />}
    </div>
  );
}
