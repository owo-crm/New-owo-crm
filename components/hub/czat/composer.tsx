"use client";

import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { Check, FileText, LoaderCircle, Paperclip, SendHorizontal, SquareCheckBig, Building2, X, Link2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  EVERYONE, INLINE_IMAGES, MAX_BODY, MAX_FILE, MAX_FILES, encodeMentions, fileSize, mentionQuery, refHref, type ChatFile, type RefKey,
} from "@/lib/hub/czat/chat";
import { fill } from "@/lib/hub/fill";
import { Avatar } from "../avatar";
import { plain } from "../dropdown";
import { EASE_OUT } from "../ui";
import { useChat, useNames } from "./context";
import { RefPicker } from "./dialogs";
import { useDraft } from "./draft";
import { post } from "./live";

type Upload = { key: string; name: string; size: number; preview?: string; saved?: ChatFile };
type PickedRef = RefKey & { title: string };
export type ComposerHandle = { addFiles: (files: File[]) => void; focus: () => void };

const TYPING_EVERY = 2_500;
const hasMouse = () => matchMedia("(hover: hover)").matches;

/** Поле сообщения: «@» подсказывает людей, файлы можно вставить и перетащить, Enter отправляет (на телефоне кнопка). */
export function Composer({
  ref, draftKey, channelId, placeholder, editing, autoFocus, onSend, onCancelEdit, onEditLast,
}: {
  ref?: Ref<ComposerHandle>;
  draftKey: string;
  channelId: string;
  placeholder: string;
  /** Правим уже отправленное: файлы и ссылки не меняются. */
  editing?: boolean;
  autoFocus?: boolean;
  onSend: (body: string, files: ChatFile[]) => void;
  onCancelEdit?: () => void;
  onEditLast?: () => void;
}) {
  const { copy, people } = useChat();
  const { person } = useNames();
  const c = copy.composer;
  const id = useId();
  const [text, setText] = useDraft(draftKey);
  const [files, setFiles] = useState<Upload[]>([]);
  const [refs, setRefs] = useState<PickedRef[]>([]);
  const [error, setError] = useState("");
  const [picker, setPicker] = useState(false);
  const [mention, setMention] = useState<{ query: string; from: number } | null>(null);
  const [active, setActive] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const typedAt = useRef(0);
  const caret = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
    // Курсор после подставленного имени: до следующей нажатой буквы, а не кадром позже.
    if (caret.current !== null) el.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [text]);
  useEffect(() => {
    if (!autoFocus || !hasMouse()) return;
    const el = area.current;
    el?.focus({ preventScroll: true });
    el?.setSelectionRange(el.value.length, el.value.length);
  }, [autoFocus]);
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const uploading = files.some((f) => !f.saved);
  const empty = !text.trim() && !files.length && !refs.length;
  const options = mention ? people.filter((p) => plain(p.name).startsWith(plain(mention.query))) : [];

  const addFiles = (list: File[]) => {
    if (editing || !list.length) return;
    const free = MAX_FILES - files.length;
    const big = list.find((f) => f.size > MAX_FILE);
    setError(big ? fill(c.tooBig, { name: big.name }) : list.length > free ? fill(c.tooMany, { n: MAX_FILES }) : "");
    for (const file of list.filter((f) => f.size <= MAX_FILE).slice(0, free)) {
      const key = crypto.randomUUID();
      const preview = INLINE_IMAGES.includes(file.type) ? URL.createObjectURL(file) : undefined;
      if (preview) previews.current.add(preview);
      setFiles((all) => [...all, { key, name: file.name, size: file.size, preview }]);
      const form = new FormData();
      form.set("file", file);
      fetch("/czat/plik", { method: "POST", body: form })
        .then(async (res) => {
          if (!res.ok) throw new Error(String(res.status));
          const saved = (await res.json()) as ChatFile;
          setFiles((all) => all.map((f) => (f.key === key ? { ...f, saved } : f)));
        })
        .catch(() => {
          setFiles((all) => all.filter((f) => f.key !== key));
          setError(fill(c.uploadFailed, { name: file.name }));
        });
    }
    area.current?.focus();
  };
  useImperativeHandle(ref, () => ({ addFiles, focus: () => area.current?.focus() }));

  const look = (el: HTMLTextAreaElement) => {
    const next = mentionQuery(el.value, el.selectionStart);
    setMention((old) => (old?.from === next?.from && old?.query === next?.query ? old : next));
    setActive(0);
  };
  const pick = (name: string) => {
    if (!mention) return;
    const before = text.slice(0, mention.from) + `@${name} `;
    caret.current = before.length;
    setText(before + text.slice(mention.from + mention.query.length + 1).replace(/^ /, ""));
    setMention(null);
    area.current?.focus();
  };
  const submit = () => {
    if (empty || uploading) return;
    onSend(
      [encodeMentions(text.trim(), people), ...refs.map(refHref)].filter(Boolean).join("\n"),
      files.flatMap((f) => f.saved ?? []),
    );
    setText("");
    setFiles([]);
    setRefs([]);
    setError("");
    setMention(null);
    typedAt.current = 0;
    area.current?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (options.length) {
      const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (step) setActive((active + step + options.length) % options.length);
      else if (e.key === "Enter" || e.key === "Tab") pick(options[active].name);
      else if (e.key === "Escape") setMention(null);
      else return;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && (hasMouse() || e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      submit();
    } else if (e.key === "Escape" && editing) {
      e.stopPropagation();
      onCancelEdit?.();
    } else if (e.key === "ArrowUp" && !text && onEditLast) {
      e.preventDefault();
      onEditLast();
    }
  };

  return (
    <div className="relative">
      <AnimatePresence>
        {options.length > 0 && (
          <motion.ul
            id={`${id}-m`} role="listbox" aria-label={c.mention}
            initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.08 } }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className="hub-float absolute bottom-[calc(100%+6px)] left-0 z-10 w-[min(280px,100%)] rounded-[16px] p-1.5"
          >
            {options.map((p, i) => {
              const profile = person(p.id);
              return (
                <li
                  key={p.id} id={`${id}-m${i}`} role="option" aria-selected={i === active}
                  onPointerDown={(e) => {
                    // Не отдаём фокус: на телефоне закрылась бы клавиатура.
                    e.preventDefault();
                    pick(p.name);
                  }}
                  onPointerMove={() => i !== active && setActive(i)}
                  className={`flex h-10 cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 max-md:h-12 ${i === active ? "bg-surface-2" : ""}`}
                >
                  {profile ? <Avatar profile={profile} size={24} /> : (
                    <span aria-hidden className="grid size-6 place-items-center rounded-full bg-[var(--accent-soft)] text-[12px] font-bold text-[var(--accent-text)]">@</span>
                  )}
                  <span className="min-w-0 flex-1 truncate font-semibold">{p.name}</span>
                  {p.id === EVERYONE && <span className="text-[13px] text-ink-faint">{c.everyoneHint}</span>}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
      <div className="cz-composer">
        {editing && (
          <div className="flex items-center gap-2 pt-2 pr-1.5 pl-3.5 text-[13px] text-[var(--accent-text)]">
            <span className="flex-1 font-semibold">{c.editing}</span>
            <button type="button" onClick={onCancelEdit} aria-label={c.cancelEdit} title={c.cancelEdit} className="cz-mini"><X size={16} strokeWidth={2} /></button>
          </div>
        )}
        {(files.length > 0 || refs.length > 0) && (
          <ul className="flex flex-wrap gap-2 px-2.5 pt-2.5">
            <AnimatePresence initial={false}>
              {files.map((f) => (
                <Chip key={f.key} name={f.name} note={fileSize(f.size)} label={fill(c.remove, { name: f.name })} onRemove={() => setFiles((all) => all.filter((x) => x.key !== f.key))}>
                  {!f.saved ? <LoaderCircle size={18} strokeWidth={2} className="motion-safe:animate-spin" /> : f.preview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={f.preview} alt="" className="size-full object-cover" />
                  ) : <FileText size={18} strokeWidth={1.75} />}
                </Chip>
              ))}
              {refs.map((r) => (
                <Chip key={r.id} name={r.title} note={copy.refs[r.kind]} label={fill(c.remove, { name: r.title })} onRemove={() => setRefs((all) => all.filter((x) => x.id !== r.id))}>
                  {r.kind === "client" ? <Building2 size={17} strokeWidth={1.75} /> : <SquareCheckBig size={17} strokeWidth={1.75} />}
                </Chip>
              ))}
            </AnimatePresence>
          </ul>
        )}
        <div className="flex items-end gap-0.5 p-1.5">
          {!editing && (
            <>
              <button type="button" onClick={() => input.current?.click()} aria-label={c.attach} title={c.attach} className="cz-tool">
                <Paperclip size={18} strokeWidth={1.75} />
              </button>
              <button type="button" onClick={() => setPicker(true)} aria-label={c.ref} title={c.ref} className="cz-tool">
                <Link2 size={18} strokeWidth={1.75} />
              </button>
            </>
          )}
          <textarea
            ref={area} rows={1} value={text} maxLength={MAX_BODY} placeholder={placeholder} aria-label={placeholder}
            aria-autocomplete="list" aria-controls={options.length ? `${id}-m` : undefined}
            aria-activedescendant={options.length ? `${id}-m${active}` : undefined}
            className="cz-area hub-scroll"
            onChange={(e) => {
              setText(e.target.value);
              look(e.target);
              if (!editing && e.target.value.trim() && e.timeStamp - typedAt.current > TYPING_EVERY) {
                typedAt.current = e.timeStamp;
                post(`pisze?id=${channelId}`);
              }
            }}
            onSelect={(e) => mention && look(e.currentTarget)}
            onBlur={() => setMention(null)}
            onKeyDown={onKey}
            onPaste={(e) => {
              const pasted = [...e.clipboardData.files];
              if (!pasted.length) return;
              e.preventDefault();
              addFiles(pasted);
            }}
          />
          <button
            type="button" onClick={submit} disabled={empty || uploading} aria-label={editing ? c.save : c.send} title={editing ? c.save : c.send}
            // Клавиатура телефона остаётся открытой после отправки.
            onPointerDown={(e) => e.preventDefault()}
            className="cz-send"
          >
            {editing ? <Check size={18} strokeWidth={2.25} /> : <SendHorizontal size={17} strokeWidth={2} />}
          </button>
        </div>
      </div>
      {error && <p role="alert" className="hub-error px-2">{error}</p>}
      <input
        ref={input} type="file" multiple hidden
        onChange={(e) => {
          addFiles([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      {!editing && (
        <RefPicker
          open={picker} onClose={() => setPicker(false)}
          onPick={(r) => {
            setRefs((all) => (all.some((x) => x.id === r.id) ? all : [...all, r]));
            setPicker(false);
          }}
        />
      )}
    </div>
  );
}

function Chip({ name, note, label, onRemove, children }: { name: string; note: string; label: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <motion.li
      layout initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.12 } }}
      transition={{ duration: 0.25, ease: EASE_OUT }} className="flex max-w-[240px] items-center gap-2.5 rounded-[12px] bg-surface-2 p-1.5"
    >
      <span className="grid size-9 flex-none place-items-center overflow-hidden rounded-[8px] bg-[var(--glass-3)] text-ink-soft">{children}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold">{name}</span>
        <span className="block text-[12px] text-ink-faint">{note}</span>
      </span>
      <button type="button" onClick={onRemove} aria-label={label} title={label} className="cz-mini"><X size={15} strokeWidth={2} /></button>
    </motion.li>
  );
}
