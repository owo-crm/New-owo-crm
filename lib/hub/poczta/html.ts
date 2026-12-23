/**
 * Текст письма: очищенный HTML с коротким списком разрешённых тегов.
 * Чистые функции без DOM: одинаково работают в редакторе (предпросмотр) и на сервере (перед записью).
 */
const BLOCKS = new Set(["p", "ul", "ol", "li"]);
const INLINE: Record<string, string> = { b: "strong", strong: "strong", i: "em", em: "em", a: "a", span: "span" };
const DROP_CONTENT = /<(script|style|head|title|template|iframe|object|svg|math)\b[\s\S]*?(?:<\/\1\s*>|$)/gi;
const TAG = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^'"<>])*)>/g;
export const FILE_SRC = /^\/poczta\/plik\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;
export const MAX_BODY = 100_000;

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const unescapeHtml = (s: string) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");

function attribute(raw: string, name: string) {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i").exec(raw);
  return m ? unescapeHtml(m[1] ?? m[2] ?? m[3] ?? "") : undefined;
}

/** Только обычные ссылки. «owoads.com» без протокола получает https://. */
export function safeUrl(value: string): string | null {
  const v = value.trim();
  if (/^(https?:\/\/|mailto:|tel:)[^\s<>"]+$/i.test(v)) return v;
  if (/^[\p{L}\d-]+(\.[\p{L}\d-]+)+([/?#][^\s<>"]*)?$/u.test(v)) return `https://${v}`;
  return null;
}

/** Любой HTML → безопасный: p, ul/ol/li, strong, em, ссылки, поля шаблона, картинки из наших файлов. */
export function sanitizeHtml(input: string): string {
  const source = input.slice(0, MAX_BODY * 2).replace(/<!--[\s\S]*?(?:-->|$)/g, "").replace(DROP_CONTENT, "");
  const out: string[] = [];
  const stack: string[] = [];
  const closeTo = (index: number) => {
    while (stack.length > index) out.push(`</${stack.pop()}>`);
  };
  const text = (s: string) => {
    if (!s) return;
    const clean = s.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/&nbsp;|\u00a0/g, " ");
    // Текст вне абзаца получает свой абзац, пробелы между блоками пропускаем.
    if (!stack.some((x) => x === "p" || x === "li")) {
      if (!clean.trim()) return;
      if (!stack.length) {
        out.push("<p>");
        stack.push("p");
      }
    }
    out.push(clean);
  };
  const openInline = () => {
    if (!stack.length) {
      out.push("<p>");
      stack.push("p");
    }
  };

  let last = 0;
  for (const m of source.matchAll(TAG)) {
    text(source.slice(last, m.index));
    last = m.index + m[0].length;
    const closing = m[1] === "/";
    let tag = m[2].toLowerCase();
    if (tag === "div" || /^h[1-6]$/.test(tag) || tag === "blockquote") tag = "p";

    if (tag === "br") {
      openInline();
      out.push("<br>");
    } else if (tag === "img") {
      const src = attribute(m[3], "src") ?? "";
      if (FILE_SRC.test(src)) {
        openInline();
        out.push(`<img src="${src}" alt="${escapeHtml(attribute(m[3], "alt") ?? "")}">`);
      }
    } else if (BLOCKS.has(tag)) {
      if (closing) {
        const at = stack.lastIndexOf(tag);
        if (at >= 0) closeTo(at);
      } else {
        const list = stack.findIndex((x) => x === "ul" || x === "ol");
        if (tag === "li") {
          if (list < 0) continue;
          const li = stack.lastIndexOf("li");
          closeTo(li >= 0 ? li : list + 1);
        } else if (tag === "p") {
          if (stack.includes("li")) continue; // абзац внутри пункта списка не нужен
          closeTo(0);
        } else closeTo(0); // вложенных списков в письмах нет
        out.push(`<${tag}>`);
        stack.push(tag);
      }
    } else if (INLINE[tag]) {
      const name = INLINE[tag];
      if (closing) {
        const at = stack.lastIndexOf(name);
        if (at >= 0) closeTo(at);
        continue;
      }
      let open = `<${name}>`;
      if (name === "a") {
        const href = safeUrl(attribute(m[3], "href") ?? "");
        if (!href) continue;
        open = `<a href="${escapeHtml(href)}">`;
      } else if (name === "span") {
        const field = attribute(m[3], "data-field") ?? "";
        if (field !== "imie" && field !== "firma") continue;
        open = `<span data-field="${field}">`;
      }
      openInline();
      out.push(open);
      stack.push(name);
    }
  }
  text(source.slice(last));
  closeTo(0);
  return out.join("");
}

/** Текст письма одной строкой на абзац: для поиска, списка и текстовой версии письма. */
export function htmlToText(html: string) {
  return unescapeHtml(
    html
      .replace(/<li>/g, "- ")
      .replace(/<br>|<\/(p|li|ul|ol)>/g, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const isEmptyHtml = (html: string) => !htmlToText(html) && !/<img /.test(html);

/** Обычный текст → абзацы (вставка из буфера, ответ без оформления). */
export function textToHtml(text: string) {
  return text
    .replace(/\r/g, "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/** Файлы, на которые ссылаются картинки в тексте. */
export const inlineFileIds = (html: string) =>
  [...html.matchAll(/<img src="([^"]+)"/g)].flatMap((m) => FILE_SRC.exec(m[1])?.[1] ?? []);
