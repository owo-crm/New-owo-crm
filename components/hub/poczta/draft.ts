"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { discardDraftAction, saveDraftAction, sendDraftAction } from "@/lib/hub/poczta/actions";
import { fillHtml, fillText, vocative } from "@/lib/hub/poczta/fields";
import { isEmptyHtml, sanitizeHtml } from "@/lib/hub/poczta/html";
import {
  MAX_FILE, formatRecipients, parseRecipients, type DraftInput, type MailFile, type MailTemplate,
} from "@/lib/hub/poczta/types";
import { fill, useMail } from "./context";

export type DraftSeed = {
  id?: string;
  threadId?: string;
  boxId: string;
  clientId: string | null;
  to: string;
  subject: string;
  html: string;
  track: boolean;
  files: MailFile[];
};

export type SaveState = "idle" | "saving" | "saved" | "failed";

/**
 * Одно письмо в работе: поля, файлы, автосохранение в «Szkice», отправка.
 * Быстрый ответ под веткой и полный редактор работают с одним и тем же черновиком.
 */
export function useDraft(seed: DraftSeed) {
  const { copy, clients, boxes } = useMail();
  const fresh = (s: DraftSeed) => ({ ...s, id: s.id ?? crypto.randomUUID(), threadId: s.threadId ?? crypto.randomUUID() });
  const [draft, setDraft] = useState(() => fresh(seed));
  // Содержимое редактора поменялось не от печати (шаблон, поля): contentEditable пересобирается.
  const [revision, setRevision] = useState(0);
  const [save, setSave] = useState<SaveState>(seed.id ? "saved" : "idle");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(0);
  const stored = useRef(Boolean(seed.id));
  const dirty = useRef(false);
  const latest = useRef(draft);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  useEffect(() => {
    latest.current = draft;
  }, [draft]);

  const box = boxes.find((b) => b.id === draft.boxId);
  const empty = isEmptyHtml(sanitizeHtml(draft.html)) && !draft.files.length;

  const input = useCallback((): DraftInput => {
    const d = latest.current;
    return {
      id: d.id, threadId: d.threadId, boxId: d.boxId, clientId: d.clientId, subject: d.subject.trim(),
      recipients: parseRecipients(d.to).people, bodyHtml: sanitizeHtml(d.html), track: d.track, fileIds: d.files.map((f) => f.id),
    };
  }, []);

  // Сохранения идут строго по очереди: старый текст не затрёт новый.
  const flush = useCallback(() => {
    queue.current = queue.current.then(async () => {
      if (!dirty.current) return;
      dirty.current = false;
      setSave("saving");
      try {
        const result = await saveDraftAction(input());
        if (result.ok) stored.current = true;
        else setError(result.error);
        setSave(result.ok ? "saved" : "failed");
      } catch {
        dirty.current = true;
        setSave("failed");
      }
    });
    return queue.current;
  }, [input]);

  const patch = useCallback((p: Partial<DraftSeed>) => {
    dirty.current = true;
    setError("");
    setDraft((d) => ({ ...d, ...p }));
  }, []);

  useEffect(() => {
    if (!dirty.current || (empty && !stored.current)) return;
    const timer = setTimeout(flush, 900);
    return () => clearTimeout(timer);
  }, [draft, empty, flush]);

  /** Имя и фирма из первого адресата и клиента. */
  const values = useMemo(() => {
    const first = parseRecipients(draft.to).people[0];
    const client = clients.find((c) => c.id === draft.clientId);
    const name = first && (first.name || client?.contacts.find((p) => p.email === first.email)?.name);
    return { imie: name ? vocative(name.split(/\s+/)[0]) : "", firma: client?.name ?? "" };
  }, [draft.to, draft.clientId, clients]);

  /** Адресат выбран: находим его клиента. Ветка с письмами уже знает своего. */
  const settleRecipients = useCallback(
    (findClient: boolean) => {
      const { people } = parseRecipients(latest.current.to);
      const email = people[0]?.email;
      const match = findClient && email ? clients.find((c) => c.contacts.some((p) => p.email === email)) : undefined;
      if (match && match.id !== latest.current.clientId) patch({ clientId: match.id });
    },
    [clients, patch],
  );

  // Поля шаблона подставляются, как только стали известны имя и фирма.
  const [filledWith, setFilledWith] = useState("");
  const valuesKey = `${values.imie}|${values.firma}`;
  if (filledWith !== valuesKey) {
    setFilledWith(valuesKey);
    const html = fillHtml(draft.html, values);
    const subject = fillText(draft.subject, values);
    if (html !== draft.html || subject !== draft.subject) {
      setDraft({ ...draft, html, subject });
      setRevision((r) => r + 1);
    }
  }

  const applyTemplate = (template: MailTemplate, keepSubject: boolean) => {
    patch({
      html: fillHtml(template.bodyHtml, values),
      ...(keepSubject ? {} : { subject: fillText(template.subject, values) }),
    });
    setRevision((r) => r + 1);
  };

  const upload = async (list: Iterable<File>, inline = false): Promise<MailFile[]> => {
    const done: MailFile[] = [];
    for (const file of list) {
      if (file.size > MAX_FILE) {
        setError(fill(copy.editor.tooBig, { name: file.name }));
        continue;
      }
      setUploading((n) => n + 1);
      try {
        const body = new FormData();
        body.set("file", file);
        const response = await fetch("/poczta/plik", { method: "POST", body });
        if (!response.ok) throw new Error(String(response.status));
        const saved = (await response.json()) as MailFile;
        done.push(saved);
        if (!inline) {
          dirty.current = true;
          setDraft((d) => ({ ...d, files: [...d.files, saved] }));
        }
      } catch {
        setError(fill(copy.editor.uploadFailed, { name: file.name }));
      } finally {
        setUploading((n) => n - 1);
      }
    }
    return done;
  };

  const send = async (scheduleAt: string | null) => {
    const { invalid } = parseRecipients(latest.current.to);
    if (invalid.length) {
      setError(fill(copy.errors.address, { address: invalid[0] }));
      return null;
    }
    setSending(true);
    setError("");
    try {
      await queue.current;
      dirty.current = false;
      const result = await sendDraftAction(input(), scheduleAt);
      if (!result.ok) {
        setError(result.error);
        return null;
      }
      return result.outcome;
    } catch {
      setError(copy.errors.failed);
      return null;
    } finally {
      setSending(false);
    }
  };

  /** Чистое письмо в той же ветке (после отправки или удаления черновика). */
  const reset = (next: DraftSeed) => {
    dirty.current = false;
    stored.current = false;
    setDraft(fresh(next));
    setSave("idle");
    setError("");
    setRevision((r) => r + 1);
  };

  const discard = async () => {
    dirty.current = false;
    await queue.current;
    if (stored.current) await discardDraftAction(latest.current.id);
  };

  return {
    draft, patch, revision, save, error, setError, sending, uploading: uploading > 0, empty, box, values, isStored: () => stored.current,
    flush, settleRecipients, applyTemplate, upload, send, reset, discard,
    addRecipient: (person: { name: string; email: string }) =>
      patch({ to: formatRecipients([...parseRecipients(latest.current.to).people, person]) }),
  };
}
export type DraftApi = ReturnType<typeof useDraft>;
