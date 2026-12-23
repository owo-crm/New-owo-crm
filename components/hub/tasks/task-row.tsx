"use client";

import { Flag, MessageSquare } from "lucide-react";
import { fill } from "@/lib/hub/fill";
import { nextDue, type TaskNode } from "@/lib/hub/tasks";
import { Assignee, CheckButton, DueTag, doneCount, type Lookups } from "./shared";

export function Subtasks({ task, copy }: { task: TaskNode; copy: Lookups["copy"] }) {
  const all = task.children.length;
  if (!all) return null;
  const done = doneCount(task.children);
  return (
    <span className="zd-sub" title={fill(copy.row.subtasks, { done, all })}>
      <span aria-hidden className="zd-bar">
        <i style={{ transform: `scaleX(${done / all})` }} />
      </span>
      {done}/{all}
    </span>
  );
}

export function TaskRow({
  task,
  selected,
  lookups,
  onOpen,
  onToggle,
}: {
  task: TaskNode;
  selected: boolean;
  lookups: Lookups;
  onOpen: () => void;
  onToggle: () => void;
}) {
  const { copy, team, today } = lookups;
  const done = task.status === "done";
  return (
    <div className="zd-row" data-selected={selected || undefined} data-done={done || undefined}>
      <CheckButton
        done={done}
        label={fill(done ? copy.row.reopen : copy.row.complete, { title: task.title })}
        onClick={onToggle}
      />
      <button type="button" onClick={onOpen} aria-current={selected || undefined} className="zd-open">
        <span className="zd-title">
          {task.priority === "high" && !done && (
            <Flag size={13} strokeWidth={2.25} className="flex-none text-urgent" aria-label={copy.composer.high} />
          )}
          <span className="zd-name">{task.title}</span>
        </span>
        <span className="zd-meta">
          <span className="zd-client">{task.clientName ?? copy.filters.internal}</span>
          {(task.status === "doing" || task.status === "review") && (
            <span className="hub-chip zd-status">
              <span aria-hidden className="zd-dot" data-status={task.status} />
              <span>{copy.status[task.status]}</span>
            </span>
          )}
          <Subtasks task={task} copy={copy} />
          {task.commentCount > 0 && (
            <span className="zd-count" title={fill(copy.row.comments, { n: task.commentCount })}>
              <MessageSquare size={13} strokeWidth={1.75} aria-hidden />
              {task.commentCount}
            </span>
          )}
        </span>
        <span className="zd-due">
          <DueTag due={done ? task.dueOn : nextDue(task)} today={today} copy={copy} done={done} />
        </span>
        <Assignee id={task.assigneeId} team={team} label={copy.row.nobody} />
      </button>
    </div>
  );
}
