"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bold, ImagePlus, Italic, Link2, List, Loader2, Paperclip, Plus } from "lucide-react";
import { FIELD_TOKENS, type FieldValues } from "@/lib/hub/poczta/fields";
import { escapeHtml, isEmptyHtml, safeUrl, sanitizeHtml, textToHtml } from "@/lib/hub/poczta/html";
import { INLINE_IMAGES, type MailFile } from "@/lib/hub/poczta/types";
import { useMail } from "./context";

const START = "<p><br></p>";
const forEditor = (html: string) => sanitizeHtml(html).replace(/<p>\s*<\/p>/g, START) || START;

function Tool({ name, on, onClick, children }: { name: string; on?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      // Нажатие не забирает фокус и выделение у текста.
      type="button" aria-label={name} title={name} aria-pressed={on} onMouseDown={(e) => e.preventDefault()} onClick={onClick}
      className={`grid size-8 flex-none cursor-pointer place-items-center rounded-[9px] transition-colors max-md:size-10 ${on ? "bg-[var(--accent-soft)] text-[var(--accent-text)]" : "text-ink-soft hover:bg-surface-2 hover:text-ink"}`}
    >
      {children}
    </button>
  );
}

/**
 * Поле с оформлением: жирный, курсив, ссылка, список, картинки и поля шаблона.
 * Вставка из буфера всегда простым текстом: чужие шрифты и цвета в письмо не попадают.
 * document.execCommand устарел формально, но это единственный способ с рабочей отменой (Ctrl+Z) во всех браузерах.
 */
export function RichText({
  html, revision, onChange, values, tokens = false, upload, onAttach, uploading, label, placeholder, compact, autoFocus,
}: {
  html: string;
  /** Меняется, когда текст заменили снаружи (шаблон): поле собирается заново. */
  revision: number;
  onChange: (html: string) => void;
  values?: Partial<FieldValues>;
  /** Шаблон: поля остаются в виде {imię}. */
  tokens?: boolean;
  /** Нет в шаблонах: файлы принадлежат письму. */
  upload?: (files: Iterable<File>, inline?: boolean) => Promise<MailFile[]>;
  onAttach?: () => void;
  uploading?: boolean;
  label: string;
  placeholder: string;
  compact?: boolean;
  autoFocus?: boolean;
}) {
  const { copy } = useMail();
  const c = copy.editor;
  const ref = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const [marks, setMarks] = useState({ bold: false, italic: false, list: false });
  const [link, setLink] = useState<string | null>(null);
  const [linkBad, setLinkBad] = useState(false);
  const [over, setOver] = useState(false);

  const initial = useRef(html);
  useEffect(() => {
    initial.current = html;
  }, [html]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.innerHTML = forEditor(initial.current);
    document.execCommand("defaultParagraphSeparator", false, "p");
    if (autoFocus) {
      el.focus();
      const sel = window.getSelection();
      sel?.selectAllChildren(el);
      sel?.collapseToEnd();
    }
  }, [revision, autoFocus]);

  useEffect(() => {
    const onSelection = () => {
      const sel = window.getSelection();
      if (!sel?.rangeCount || !ref.current?.contains(sel.anchorNode)) return;
      range.current = sel.getRangeAt(0).cloneRange();
      setMarks({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        list: document.queryCommandState("insertUnorderedList"),
      });
    };
    document.addEventListener("selectionchange", onSelection);
    return () => document.removeEventListener("selectionchange", onSelection);
  }, []);

  const emit = () => {
    const el = ref.current;
    if (!el) return;
    if (!el.innerHTML || el.innerHTML === "<br>") el.innerHTML = START;
    onChange(el.innerHTML);
  };
  const run = (command: string, value?: string) => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (range.current && el.contains(range.current.startContainer)) {
      sel?.removeAllRanges();
      sel?.addRange(range.current);
    }
    document.execCommand(command, false, value);
    emit();
  };

  const addLink = () => {
    const url = safeUrl(link ?? "");
    if (!url) return setLinkBad(true);
    if (range.current && !range.current.collapsed) run("createLink", url);
    else run("insertHTML", `<a href="${escapeHtml(url)}">${escapeHtml(url.replace(/^https?:\/\/|^mailto:|^tel:/, ""))}</a>&nbsp;`);
    setLink(null);
  };
  const addField = (key: "imie" | "firma") =>
    run("insertHTML", `<span data-field="${key}">${escapeHtml((!tokens && values?.[key]) || FIELD_TOKENS[key])}</span>&nbsp;`);
  const addImages = async (files: File[]) => {
    for (const f of (await upload?.(files, true)) ?? [])
      run("insertHTML", `<p><img src="/poczta/plik/${f.id}" alt="${escapeHtml(f.name)}"></p>${START}`);
  };
  /** Картинки в текст, остальное во вложения. */
  const takeFiles = (files: File[]) => {
    const images = files.filter((f) => INLINE_IMAGES.includes(f.type));
    const rest = files.filter((f) => !images.includes(f));
    if (images.length) void addImages(images);
    if (rest.length) void upload?.(rest);
  };

  const s = { size: 16, strokeWidth: 2 };

  return (
    <div
      className={`relative flex min-h-0 flex-col rounded-[16px] border border-line-strong bg-[var(--glass-2)] transition-[border-color,box-shadow] duration-150 focus-within:border-focus focus-within:shadow-[0_0_0_1px_var(--focus)]`}
      onDragOver={(e) => {
        if (!upload || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
      onDrop={(e) => {
        if (!upload || !e.dataTransfer.files.length) return;
        e.preventDefault();
        setOver(false);
        takeFiles([...e.dataTransfer.files]);
      }}
    >
      <div className={`hub-noscroll flex flex-none items-center gap-0.5 overflow-x-auto border-b border-line px-1.5 py-1 ${compact ? "order-2 border-t border-b-0" : ""}`}>
        <Tool name={c.bold} on={marks.bold} onClick={() => run("bold")}><Bold {...s} /></Tool>
        <Tool name={c.italic} on={marks.italic} onClick={() => run("italic")}><Italic {...s} /></Tool>
        <Tool name={c.link} on={link !== null} onClick={() => (setLinkBad(false), setLink(link === null ? "" : null))}><Link2 {...s} /></Tool>
        <Tool name={c.list} on={marks.list} onClick={() => run("insertUnorderedList")}><List {...s} /></Tool>
        {upload && (
          <>
            <span aria-hidden className="mx-1 h-4 w-px bg-line-strong" />
            <Tool name={c.image} onClick={() => imageInput.current?.click()}><ImagePlus {...s} /></Tool>
            {onAttach && <Tool name={c.attach} onClick={onAttach}><Paperclip {...s} /></Tool>}
            <input
              ref={imageInput} type="file" accept={INLINE_IMAGES.join(",")} multiple hidden
              onChange={(e) => {
                void addImages([...(e.target.files ?? [])]);
                e.target.value = "";
              }}
            />
          </>
        )}
        {uploading && (
          <span className="flex flex-none items-center gap-1.5 px-2 text-[12.5px] text-ink-faint">
            <Loader2 size={14} className="animate-spin" /> {c.uploading}
          </span>
        )}
        {!compact && (
          <span role="group" aria-label={c.insertField} className="ml-auto flex flex-none gap-1 pl-1">
            {(["imie", "firma"] as const).map((key) => (
              <button
                key={key} type="button" title={c.insertField} onMouseDown={(e) => e.preventDefault()} onClick={() => addField(key)}
                className="hub-chip h-8 cursor-pointer hover:text-ink max-md:h-10" data-tone="accent"
              >
                <Plus size={12} strokeWidth={2.5} /> {c[key]}
              </button>
            ))}
          </span>
        )}
      </div>
      {link !== null && (
        <form
          className={`flex flex-none items-center gap-2 border-line p-2 ${compact ? "order-1 border-t" : "border-b"}`}
          onSubmit={(e) => {
            e.preventDefault();
            addLink();
          }}
        >
          <input
            autoFocus value={link} onChange={(e) => (setLink(e.target.value), setLinkBad(false))} aria-label={c.linkUrl}
            placeholder="https://" aria-invalid={linkBad || undefined} title={linkBad ? c.linkInvalid : undefined} inputMode="url"
            className="hub-input min-w-0 flex-1" onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), e.preventDefault(), setLink(null))}
          />
          <button type="submit" className="hub-btn">{c.linkAdd}</button>
          {linkBad && <span role="alert" className="sr-only">{c.linkInvalid}</span>}
        </form>
      )}
      <div className="relative min-h-0 flex-1">
        {isEmptyHtml(sanitizeHtml(html)) && (
          <span aria-hidden className="pointer-events-none absolute top-3 left-4 text-ink-faint">{placeholder}</span>
        )}
        <div
          ref={ref} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={label}
          className={`hub-letter hub-scroll h-full overflow-y-auto px-4 py-3 outline-none ${compact ? "max-h-[32dvh] min-h-[76px]" : "min-h-[220px]"}`}
          onInput={emit}
          onPaste={(e) => {
            const files = [...e.clipboardData.files];
            const text = e.clipboardData.getData("text/plain");
            e.preventDefault();
            if (files.length && upload && !text) return takeFiles(files);
            if (/\n/.test(text.trim())) document.execCommand("insertHTML", false, textToHtml(text));
            else document.execCommand("insertText", false, text);
          }}
        />
      </div>
      {over && (
        <div className="pointer-events-none absolute inset-1 grid place-items-center rounded-[13px] border-2 border-dashed border-focus bg-surface/90 font-semibold">
          {c.drop}
        </div>
      )}
    </div>
  );
}
