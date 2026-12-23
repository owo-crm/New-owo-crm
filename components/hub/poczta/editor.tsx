"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Clock, FileText, ImageIcon, LayoutTemplate, Lock, Monitor, Send, Smartphone, Trash2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { fillText, type FieldValues } from "@/lib/hub/poczta/fields";
import { letterHtml } from "@/lib/hub/poczta/letter";
import { schedulePresets } from "@/lib/hub/poczta/time";
import { formatRecipients, TEMPLATE_CATEGORIES, type MailFile, type MailTemplate } from "@/lib/hub/poczta/types";
import type { HubProfile } from "@/lib/hub/profile";
import { EASE_OUT, Modal, Segmented } from "../ui";
import { fill, personName, senderProfile, useMail } from "./context";
import type { DraftApi } from "./draft";
import { RichText } from "./rich-text";

/* ───────────── Предпросмотр ───────────── */

/** Настоящее письмо в iframe. Скрипты запрещены, обновляется без мигания. */
export function LetterPreview({ html, profile, device }: { html: string; profile: HubProfile; device: "desktop" | "phone" }) {
  const { copy, signature } = useMail();
  const holder = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [space, setSpace] = useState(0);
  const [height, setHeight] = useState(640);
  // На телефоне места под «компьютер» нет: показываем письмо в ширину телефона.
  const width = device === "desktop" && (!space || space > 480) ? 640 : 375;
  const letter = useMemo(() => letterHtml({ bodyHtml: html, profile, labels: signature, assets: "/hub" }), [html, profile, signature]);
  const [first] = useState(letter);

  useLayoutEffect(() => {
    const el = holder.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setSpace(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const paint = () => {
      const doc = frame.current?.contentDocument;
      if (!doc?.body) return;
      doc.body.innerHTML = letter.slice(letter.indexOf(">", letter.indexOf("<body")) + 1, letter.lastIndexOf("</body>"));
      // Закрытое окно не имеет размеров: высоту узнаем, когда оно откроется (space изменится).
      const measure = () => doc.body.scrollHeight && setHeight(doc.body.scrollHeight);
      measure();
      for (const img of doc.images) if (!img.complete) img.addEventListener("load", measure, { once: true });
    };
    paint();
    const el = frame.current;
    el?.addEventListener("load", paint);
    return () => el?.removeEventListener("load", paint);
  }, [letter, width, space]);

  const scale = space ? Math.min(1, space / width) : 1;
  return (
    <div ref={holder} className="w-full">
      <div className="mx-auto overflow-hidden rounded-[14px] shadow-[var(--shadow-pop)]" style={{ width: width * scale, height: height * scale }}>
        <iframe
          ref={frame} title={copy.editor.preview} sandbox="allow-same-origin" srcDoc={first} tabIndex={-1}
          className="pointer-events-none block origin-top-left border-0"
          style={{ width, height, transform: `scale(${scale})`, colorScheme: "light" }}
        />
      </div>
    </div>
  );
}

/* ───────────── Файлы, шаблоны, время ───────────── */

export const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;

export function FileChip({ file, onRemove }: { file: MailFile; onRemove?: () => void }) {
  const { copy } = useMail();
  const Icon = file.mime.startsWith("image/") ? ImageIcon : FileText;
  const body = (
    <>
      <Icon size={16} strokeWidth={1.75} className="flex-none text-ink-soft" />
      <span className="min-w-0">
        <span className="block truncate font-semibold">{file.name}</span>
        <span className="block text-[12px] text-ink-faint">{fileSize(file.size)}</span>
      </span>
    </>
  );
  const box = "flex max-w-[240px] items-center gap-2.5 rounded-[13px] bg-surface-2 py-1.5 pl-3";
  if (!onRemove)
    return <a href={`/poczta/plik/${file.id}`} download={file.name} className={`${box} pr-3.5 transition-colors hover:bg-[var(--glass-3)]`}>{body}</a>;
  return (
    <span className={`${box} pr-1`}>
      {body}
      <button
        type="button" onClick={onRemove} aria-label={fill(copy.editor.remove, { name: file.name })}
        className="grid size-8 flex-none cursor-pointer place-items-center rounded-full text-ink-faint hover:text-ink"
      >
        <X size={14} strokeWidth={2} />
      </button>
    </span>
  );
}

export function Attachments({ draft }: { draft: DraftApi }) {
  const { files } = draft.draft;
  if (!files.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <AnimatePresence initial={false}>
        {files.map((f) => (
          <motion.span
            key={f.id} initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.12 } }} transition={{ duration: 0.25, ease: EASE_OUT }}
          >
            <FileChip file={f} onRemove={() => draft.patch({ files: files.filter((x) => x.id !== f.id) })} />
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function TemplatePicker({ open, onClose, onPick, warn, values }: {
  open: boolean; onClose: () => void; onPick: (t: MailTemplate) => void; warn: boolean; values: FieldValues;
}) {
  const { copy, templates, ui } = useMail();
  return (
    <Modal open={open} onClose={onClose} title={copy.editor.templates} closeLabel={ui.close} width={460}
      footer={<Link href="/poczta/szablony" className="hub-btn hub-btn-ghost">{copy.editor.manage}</Link>}
    >
      {warn && <p className="mb-3 text-ink-soft">{copy.editor.replace}</p>}
      {TEMPLATE_CATEGORIES.map((cat) => {
        const list = templates.filter((x) => x.category === cat);
        if (!list.length) return null;
        return (
          <section key={cat} className="mb-4 last:mb-0">
            <h3 className="hub-sec mb-1">{copy.templates.categories[cat]}</h3>
            <ul className="-mx-3">
              {list.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => onPick(x)} className="hub-row block w-full cursor-pointer rounded-[13px] px-3 py-2.5 text-left">
                    <span className="block font-semibold">{x.name}</span>
                    <span className="block truncate text-ink-faint">{fillText(x.subject, values)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {!templates.length && <p className="text-ink-soft">{copy.templates.emptyText}</p>}
    </Modal>
  );
}

export function SchedulePicker({ open, onClose, onPick, busy }: {
  open: boolean; onClose: () => void; onPick: (local: string) => void; busy: boolean;
}) {
  const { copy, now, ui } = useMail();
  const presets = schedulePresets(new Date(now));
  const [custom, setCustom] = useState("");
  const id = useId();
  const c = copy.editor;
  return (
    <Modal open={open} onClose={onClose} title={c.later} closeLabel={ui.close} width={380}>
      <div className="grid gap-2">
        <button type="button" disabled={busy} className="hub-btn" onClick={() => onPick(presets.tomorrow)}>{c.tomorrow}</button>
        {presets.monday !== presets.tomorrow && (
          <button type="button" disabled={busy} className="hub-btn" onClick={() => onPick(presets.monday)}>{c.monday}</button>
        )}
      </div>
      <form
        className="mt-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (custom) onPick(custom);
        }}
      >
        <label htmlFor={id} className="hub-label">{c.custom}</label>
        <div className="flex gap-2">
          <input id={id} type="datetime-local" required value={custom} onChange={(e) => setCustom(e.target.value)} className="hub-input min-w-0 flex-1" />
          <button type="submit" disabled={busy} className="hub-btn hub-btn-pri">{c.schedule}</button>
        </div>
      </form>
    </Modal>
  );
}

/* ───────────── Поля письма ───────────── */

export function RecipientFields({ draft, reply }: { draft: DraftApi; reply: boolean }) {
  const { copy, boxes, clients } = useMail();
  const id = useId();
  const c = copy.editor;
  const d = draft.draft;
  const line = "grid grid-cols-[52px_minmax(0,1fr)] items-center gap-2";
  return (
    <div className="grid gap-2">
      <div className={line}>
        <label htmlFor={`${id}-to`} className="text-ink-faint">{c.to}</label>
        <input
          id={`${id}-to`} value={d.to} onChange={(e) => draft.patch({ to: e.target.value })} onBlur={() => draft.settleRecipients(!reply)}
          list={`${id}-people`} autoComplete="off" title={c.toHint} className="hub-input"
        />
        <datalist id={`${id}-people`}>
          {clients.flatMap((cl) =>
            cl.contacts.map((p) => <option key={cl.id + p.email} value={formatRecipients([p])}>{cl.name}</option>),
          )}
        </datalist>
      </div>
      <div className={line}>
        <label htmlFor={`${id}-from`} className="text-ink-faint">{c.from}</label>
        <select id={`${id}-from`} value={d.boxId} onChange={(e) => draft.patch({ boxId: e.target.value })} className="hub-input">
          {boxes.filter((b) => b.kind !== "system").map((b) => <option key={b.id} value={b.id}>{b.address}</option>)}
        </select>
      </div>
      <div className={line}>
        <label htmlFor={`${id}-subject`} className="text-ink-faint">{c.subject}</label>
        <input id={`${id}-subject`} value={d.subject} maxLength={500} onChange={(e) => draft.patch({ subject: e.target.value })} className="hub-input" />
      </div>
    </div>
  );
}

export function LockedRow({ text, note }: { text: string; note: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-[13px] border border-dashed border-line-strong px-3.5 py-2.5 text-ink-faint">
      <Lock size={14} strokeWidth={1.75} className="flex-none" />
      <span className="min-w-0 flex-1 truncate">{text}</span>
      <span className="flex-none text-[12.5px]">{note}</span>
    </div>
  );
}

/** Две колонки: слева пишем, справа письмо как у клиента. На телефоне переключатель. */
export function EditorLayout({ write, html, profile }: { write: ReactNode; html: string; profile: HubProfile }) {
  const { copy } = useMail();
  const c = copy.editor;
  const [device, setDevice] = useState<"desktop" | "phone">("desktop");
  const [tab, setTab] = useState<"write" | "preview">("write");
  return (
    <div className="-m-5 lg:grid lg:h-[min(660px,calc(100dvh-190px))] lg:grid-cols-2">
      <div className="px-5 pt-4 lg:hidden">
        <Segmented label={c.view} items={[{ id: "write", label: c.write }, { id: "preview", label: c.preview }]} value={tab} onChange={setTab} />
      </div>
      <div className={`hub-scroll min-h-0 flex-col gap-3 overflow-y-auto p-5 lg:flex ${tab === "write" ? "flex" : "hidden"}`}>{write}</div>
      <div className={`min-h-0 flex-col bg-surface-2 lg:flex lg:border-l lg:border-line ${tab === "preview" ? "flex" : "hidden"} max-lg:mt-4`}>
        <div className="hidden flex-none items-center justify-between px-5 pt-3 lg:flex">
          <h3 className="hub-sec">{c.preview}</h3>
          <Segmented
            label={c.view} value={device} onChange={setDevice}
            items={[
              { id: "desktop", label: c.desktop, icon: <Monitor size={16} strokeWidth={1.75} /> },
              { id: "phone", label: c.phone, icon: <Smartphone size={16} strokeWidth={1.75} /> },
            ]}
          />
        </div>
        <div className="hub-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
          <LetterPreview html={html} profile={profile} device={device} />
        </div>
      </div>
    </div>
  );
}

export function SaveNote({ draft }: { draft: DraftApi }) {
  const c = useMail().copy.editor;
  const text = { idle: "", saving: c.saving, saved: c.saved, failed: c.saveFailed }[draft.save];
  return <span role="status" className={`text-[12.5px] ${draft.save === "failed" ? "text-urgent" : "text-ink-faint"}`}>{text}</span>;
}

/** Полный редактор письма. Тот же черновик, что и в быстром ответе: закрыл окно, текст остался. */
export function LetterEditor({ open, onClose, draft, reply, onSend, onDiscard }: {
  open: boolean; onClose: () => void; draft: DraftApi; reply: boolean; onSend: (at: string | null) => void; onDiscard: () => void;
}) {
  const { copy, team, me, ui } = useMail();
  const c = copy.editor;
  const [picker, setPicker] = useState<"template" | "time" | null>(null);
  const attach = useRef<HTMLInputElement>(null);
  const d = draft.draft;
  const profile = useMemo(() => senderProfile(draft.box, team, me), [draft.box, team, me]);
  const busy = draft.sending || draft.uploading;
  return (
    <>
      <Modal
        open={open} onClose={onClose} title={reply ? c.reply : c.new} closeLabel={ui.close} width={1180}
        footer={
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <button type="button" onClick={onDiscard} disabled={busy} aria-label={c.discard} title={c.discard} className="hub-btn hub-btn-ghost hub-btn-icon">
              <Trash2 size={17} strokeWidth={1.75} />
            </button>
            <label className="flex cursor-pointer items-center gap-2 text-ink-soft max-md:hidden">
              <input type="checkbox" checked={d.track} onChange={(e) => draft.patch({ track: e.target.checked })} className="size-4 accent-[var(--accent)]" />
              {c.track}
            </label>
            <span className="min-w-0 flex-1 max-md:hidden"><SaveNote draft={draft} /></span>
            <button type="button" disabled={busy} onClick={() => setPicker("time")} aria-label={c.later} className="hub-btn ml-auto">
              <Clock size={16} strokeWidth={1.75} /> <span className="max-md:hidden">{c.later}</span>
            </button>
            {reply && <button type="button" onClick={onClose} className="hub-btn max-md:hidden">{c.insert}</button>}
            <button type="button" disabled={busy} onClick={() => onSend(null)} className="hub-btn hub-btn-pri">
              <Send size={16} strokeWidth={1.75} /> {draft.sending ? c.sending : c.send}
            </button>
          </div>
        }
      >
        <EditorLayout
          html={d.html} profile={profile}
          write={
            <>
              {draft.error && <p role="alert" className="hub-error mt-0">{draft.error}</p>}
              <RecipientFields draft={draft} reply={reply} />
              <div className="flex">
                <button type="button" onClick={() => setPicker("template")} className="hub-btn">
                  <LayoutTemplate size={16} strokeWidth={1.75} /> {c.template}
                </button>
              </div>
              <LockedRow text={c.header} note={c.headerNote} />
              <div className="flex min-h-[260px] flex-1 flex-col *:flex-1">
                {open && (
                  <RichText
                    html={d.html} revision={draft.revision} onChange={(html) => draft.patch({ html })} values={draft.values}
                    upload={draft.upload} onAttach={() => attach.current?.click()} uploading={draft.uploading}
                    label={c.body} placeholder={c.placeholder} autoFocus={reply}
                  />
                )}
              </div>
              <input
                ref={attach} type="file" multiple hidden
                onChange={(e) => {
                  void draft.upload([...(e.target.files ?? [])]);
                  e.target.value = "";
                }}
              />
              <Attachments draft={draft} />
              <LockedRow text={fill(c.footer, { name: personName(profile) })} note={c.footerNote} />
            </>
          }
        />
      </Modal>
      <TemplatePicker
        open={picker === "template"} onClose={() => setPicker(null)} warn={!draft.empty} values={draft.values}
        onPick={(x) => (draft.applyTemplate(x, reply), setPicker(null))}
      />
      <SchedulePicker open={picker === "time"} onClose={() => setPicker(null)} busy={busy} onPick={(at) => (setPicker(null), onSend(at))} />
    </>
  );
}
