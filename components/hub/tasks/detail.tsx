"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight, Flag, Mail, Plus, SendHorizontal, Trash2 } from "lucide-react";
import { fill } from "@/lib/hub/fill";
import { Avatar } from "@/components/hub/avatar";
import { TASK_STATUSES, shortDay, type HubTask, type TaskComment, type TaskEvent, type TaskNode, type TaskPatch } from "@/lib/hub/tasks";
import { commentTask, loadTaskFeed } from "@/lib/hub/tasks-actions";
import { DuePicker } from "./composer";
import { Assignee, CheckButton, ClientPicker, DueTag, PersonPicker, doneCount, personName, type Lookups } from "./shared";

export type DetailHandlers = {
  onPatch: (task: HubTask, patch: TaskPatch) => void;
  onToggle: (task: HubTask) => void;
  onAddSubtask: (parent: HubTask, title: string) => void;
  onRemove: (task: HubTask) => void;
  onOpen: (id: string) => void;
  onError: () => void;
};

/** Текст, который сохраняется, когда из поля вышли. Чужая правка подставляется, если поле не трогали. */
function AutoText({
  value,
  label,
  placeholder,
  maxLength,
  required,
  className,
  onSave,
}: {
  value: string;
  label: string;
  placeholder?: string;
  maxLength: number;
  required?: boolean;
  className: string;
  onSave: (text: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const text = (draft ?? value).trim();
    setDraft(null);
    if (text !== value && (text || !required)) onSave(text);
  };
  return (
    <textarea
      aria-label={label}
      placeholder={placeholder}
      maxLength={maxLength}
      rows={1}
      value={draft ?? value}
      onChange={(e) => setDraft(required ? e.target.value.replace(/\n/g, " ") : e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (required && e.key === "Enter") {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      className={`zd-auto ${className}`}
    />
  );
}

const time = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Warsaw",
});

type FeedItem = ({ type: "comment" } & TaskComment) | ({ type: "event" } & TaskEvent);

function Feed({ task, lookups, onError }: { task: HubTask; lookups: Lookups; onError: () => void }) {
  const { copy, team, clients } = lookups;
  const [items, setItems] = useState<FeedItem[] | null>(null);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  // Перечитываем, когда меняется то, что попадает в историю (в том числе правкой другого партнёра).
  useEffect(() => {
    let stale = false;
    loadTaskFeed(task.id).then((r) => {
      if (stale) return;
      if (!r.ok) return setItems((prev) => prev ?? []);
      const all: FeedItem[] = [
        ...r.data.events.map((e) => ({ type: "event" as const, ...e })),
        ...r.data.comments.map((c) => ({ type: "comment" as const, ...c })),
      ];
      setItems(all.sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
    });
    return () => {
      stale = true;
    };
  }, [task.id, task.status, task.assigneeId, task.dueOn, task.clientId, task.commentCount]);

  const person = (id: string | null) => team.find((p) => p.userId === id);
  const describe = (e: TaskEvent) => {
    const v = e.newValue;
    const value = !v
      ? copy.events.none
      : e.kind === "status"
        ? copy.status[v as HubTask["status"]].toLowerCase()
        : e.kind === "assignee"
          ? (personName(person(v)) ?? copy.events.someone)
          : e.kind === "due"
            ? shortDay(v)
            : (clients.find((c) => c.id === v)?.name ?? copy.events.none);
    return fill(copy.events[e.kind], { who: personName(person(e.actorId)) ?? copy.events.someone, value });
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    const r = await commentTask(task.id, text).catch(() => ({ ok: false as const }));
    setSending(false);
    if (!r.ok) return onError();
    setBody("");
    setItems((prev) => [...(prev ?? []), { type: "comment", ...r.data }]);
  };

  return (
    <section aria-label={copy.detail.comments}>
      <h3 className="hub-sec mb-3">{copy.detail.comments}</h3>
      {items === null ? (
        <p className="text-ink-faint">{copy.detail.loading}</p>
      ) : (
        <ol className="grid gap-3">
          {items.map((item) =>
            item.type === "event" ? (
              <li key={item.id} className="flex gap-3 text-[13px] text-ink-faint">
                <span className="min-w-0 flex-1">{describe(item)}</span>
                <time dateTime={item.createdAt} className="flex-none tabular-nums">
                  {time.format(new Date(item.createdAt))}
                </time>
              </li>
            ) : (
              <li key={item.id} className="flex gap-2.5">
                {person(item.authorId) && <Avatar profile={person(item.authorId)!} size={26} />}
                <div className="min-w-0 flex-1 rounded-[14px] bg-surface-2 px-3 py-2">
                  <p className="flex items-baseline gap-3 text-[13px]">
                    <b className="min-w-0 flex-1 truncate font-semibold">{personName(person(item.authorId)) ?? copy.events.someone}</b>
                    <time dateTime={item.createdAt} className="flex-none text-ink-faint tabular-nums">
                      {time.format(new Date(item.createdAt))}
                    </time>
                  </p>
                  <p className="mt-0.5 break-words whitespace-pre-wrap">{item.body}</p>
                </div>
              </li>
            ),
          )}
        </ol>
      )}
      <form onSubmit={send} className="mt-4 flex items-end gap-2">
        <textarea
          rows={1}
          value={body}
          maxLength={4000}
          aria-label={copy.detail.commentPlaceholder}
          placeholder={copy.detail.commentPlaceholder}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) e.currentTarget.form?.requestSubmit();
          }}
          className="hub-input zd-comment"
        />
        <button
          type="submit"
          disabled={!body.trim() || sending}
          aria-label={copy.detail.send}
          title={copy.detail.send}
          className="hub-btn hub-btn-pri hub-btn-icon flex-none"
        >
          <SendHorizontal size={17} strokeWidth={2} />
        </button>
      </form>
    </section>
  );
}

function SubtaskList({ task, lookups, on }: { task: TaskNode; lookups: Lookups; on: DetailHandlers }) {
  const { copy, team, today } = lookups;
  const [title, setTitle] = useState("");
  return (
    <section aria-label={copy.detail.subtasks}>
      <h3 className="hub-sec mb-1.5 flex items-baseline gap-2">
        {copy.detail.subtasks}
        {task.children.length > 0 && (
          <span className="font-normal text-ink-faint tabular-nums">
            {doneCount(task.children)}/{task.children.length}
          </span>
        )}
      </h3>
      <ul>
        {task.children.map((c) => {
          const done = c.status === "done";
          return (
            <li key={c.id} className="zd-child" data-done={done || undefined}>
              <CheckButton
                done={done}
                label={fill(done ? copy.row.reopen : copy.row.complete, { title: c.title })}
                onClick={() => on.onToggle(c)}
              />
              <button type="button" onClick={() => on.onOpen(c.id)} className="zd-childopen">
                <span className="flex min-w-0 flex-1">
                  <span className="zd-name">{c.title}</span>
                </span>
                <DueTag due={c.dueOn} today={today} copy={copy} done={done} />
                <Assignee id={c.assigneeId} team={team} size={20} label={copy.row.nobody} />
              </button>
            </li>
          );
        })}
      </ul>
      <form
        className="flex items-center gap-3 pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          on.onAddSubtask(task, title.trim());
          setTitle("");
        }}
      >
        <Plus size={18} strokeWidth={1.75} className="flex-none text-ink-faint" aria-hidden />
        <input
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={copy.detail.addSubtask}
          aria-label={copy.detail.addSubtask}
          enterKeyHint="done"
          autoComplete="off"
          className="zd-bare h-9 min-w-0 flex-1"
        />
      </form>
    </section>
  );
}

/** Содержимое карточки задачи: одинаковое в панели справа (компьютер) и в листе снизу (телефон). */
export function TaskDetail({
  task,
  parent,
  lookups,
  on,
  cancelLabel,
}: {
  task: TaskNode;
  parent: HubTask | null;
  lookups: Lookups;
  on: DetailHandlers;
  cancelLabel: string;
}) {
  const { copy, team, clients, today } = lookups;
  const [confirming, setConfirming] = useState(false);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (confirming) cancel.current?.focus();
  }, [confirming]);
  const done = task.status === "done";
  return (
    <div className="grid gap-5">
      <div>
        {parent && (
          <button type="button" onClick={() => on.onOpen(parent.id)} className="zd-parent">
            <span className="truncate">{parent.title}</span>
            <ChevronRight size={14} strokeWidth={2} className="flex-none" aria-hidden />
          </button>
        )}
        <div className="flex items-start gap-3" data-done={done || undefined}>
          <span className="pt-[5px]">
            <CheckButton
              done={done}
              label={fill(done ? copy.row.reopen : copy.row.complete, { title: task.title })}
              onClick={() => on.onToggle(task)}
            />
          </span>
          <AutoText
            value={task.title}
            label={copy.detail.titleField}
            maxLength={200}
            required
            className="hub-h text-[19px] leading-[1.3]"
            onSave={(title) => on.onPatch(task, { title })}
          />
        </div>
        <AutoText
          value={task.description}
          label={copy.detail.description}
          placeholder={copy.detail.descriptionPlaceholder}
          maxLength={5000}
          className="mt-2 text-ink-soft"
          onSave={(description) => on.onPatch(task, { description })}
        />
      </div>

      <dl className="zd-fields">
        <dt>{copy.status.label}</dt>
        <dd>
          <div role="group" aria-label={copy.status.label} className="flex flex-wrap gap-1">
            {TASK_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={task.status === s}
                onClick={() => task.status !== s && on.onPatch(task, { status: s })}
                className="zd-pick"
              >
                <span aria-hidden className="zd-dot" data-status={s} />
                {copy.status[s]}
              </button>
            ))}
          </div>
        </dd>
        <dt>{copy.composer.person}</dt>
        <dd>
          <PersonPicker
            value={task.assigneeId}
            team={team}
            label={copy.composer.person}
            onChange={(assigneeId) => on.onPatch(task, { assigneeId })}
          />
        </dd>
        <dt>{copy.composer.due}</dt>
        <dd>
          <DuePicker value={task.dueOn} today={today} copy={copy} onChange={(dueOn) => on.onPatch(task, { dueOn })} />
        </dd>
        {!parent && (
          <>
            <dt>{copy.composer.client}</dt>
            <dd>
              <ClientPicker
                value={task.clientId}
                clients={clients}
                label={copy.composer.client}
                internal={copy.filters.internal}
                // Шаги онбординга принадлежат пути этого клиента: переносить их к другому нельзя.
                disabled={task.children.some((c) => c.stepKey)}
                onChange={(clientId) => on.onPatch(task, { clientId })}
              />
            </dd>
          </>
        )}
        <dt>{copy.composer.high}</dt>
        <dd>
          <button
            type="button"
            aria-pressed={task.priority === "high"}
            aria-label={copy.composer.high}
            onClick={() => on.onPatch(task, { priority: task.priority === "high" ? "normal" : "high" })}
            className="zd-pick"
            data-tone="urgent"
          >
            <Flag size={15} strokeWidth={2} />
          </button>
        </dd>
      </dl>

      {task.sourceThreadId && (
        <Link href={`/poczta?w=${task.sourceThreadId}`} className="hub-btn justify-self-start">
          <Mail size={16} strokeWidth={1.75} />
          {copy.detail.source}
        </Link>
      )}

      {!parent && <SubtaskList task={task} lookups={lookups} on={on} />}
      <Feed key={task.id} task={task} lookups={lookups} onError={on.onError} />

      <div className="border-t border-line pt-3">
        {confirming ? (
          <div role="alertdialog" aria-label={copy.detail.delete} className="grid gap-3">
            <p className="text-ink-soft">{fill(copy.detail.deleteConfirm, { title: task.title })}</p>
            <div className="flex gap-2">
              <button ref={cancel} type="button" onClick={() => setConfirming(false)} className="hub-btn">
                {cancelLabel}
              </button>
              <button type="button" onClick={() => on.onRemove(task)} className="hub-btn hub-btn-danger">
                {copy.detail.delete}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="hub-btn hub-btn-ghost hub-btn-danger -ml-3.5">
            <Trash2 size={16} strokeWidth={1.75} />
            {copy.detail.delete}
          </button>
        )}
      </div>
    </div>
  );
}
