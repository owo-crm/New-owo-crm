"use client";

import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { Flag } from "lucide-react";
import { TASK_STATUSES, compareTasks, nextDue, type TaskNode, type TaskStatus } from "@/lib/hub/tasks";
import { Assignee, DueTag, type Lookups } from "./shared";
import { Subtasks } from "./task-row";

function Card({ task, lookups, lifted }: { task: TaskNode; lookups: Lookups; lifted?: boolean }) {
  const { copy, team, today } = lookups;
  const done = task.status === "done";
  return (
    <span className="zd-card" data-lifted={lifted || undefined} data-done={done || undefined}>
      <span className="text-[12px] text-ink-faint">{task.clientName ?? copy.filters.internal}</span>
      <span className="font-medium text-pretty">
        {task.priority === "high" && !done && (
          <Flag size={13} strokeWidth={2.25} className="mr-1.5 inline text-urgent" aria-label={copy.composer.high} />
        )}
        {task.title}
      </span>
      <span className="mt-1 flex items-center gap-2">
        <Assignee id={task.assigneeId} team={team} size={20} label={copy.row.nobody} />
        <Subtasks task={task} copy={copy} />
        <span className="ml-auto">
          <DueTag due={done ? task.dueOn : nextDue(task)} today={today} copy={copy} done={done} />
        </span>
      </span>
    </span>
  );
}

function Draggable({ task, selected, lookups, onOpen }: { task: TaskNode; selected: boolean; lookups: Lookups; onOpen: () => void }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: task.id });
  // С клавиатуры статус меняется в карточке задачи (Enter открывает), поэтому здесь только мышь и палец.
  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onOpen}
      {...listeners}
      aria-current={selected || undefined}
      className="zd-drag"
      data-dragging={isDragging || undefined}
    >
      <Card task={task} lookups={lookups} />
    </button>
  );
}

function Column({ status, count, copy, children }: { status: TaskStatus; count: number; copy: Lookups["copy"]; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} className="zd-col" data-over={isOver || undefined} aria-label={copy.status[status]}>
      <h2 className="flex items-center gap-2 px-1 pb-2.5 font-semibold">
        <span aria-hidden className="zd-dot" data-status={status} />
        {copy.status[status]}
        <span className="font-normal text-ink-faint tabular-nums">{count}</span>
      </h2>
      <div className="zd-stack">{count ? children : <p className="zd-drop">{copy.empty.column}</p>}</div>
    </section>
  );
}

export function Board({
  tasks,
  selected,
  lookups,
  onOpen,
  onMove,
}: {
  tasks: TaskNode[];
  selected: string | null;
  lookups: Lookups;
  onOpen: (id: string) => void;
  onMove: (task: TaskNode, status: TaskStatus) => void;
}) {
  const [dragging, setDragging] = useState<TaskNode | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  );
  return (
    <DndContext
      id="zadania"
      sensors={sensors}
      onDragStart={(e) => setDragging(tasks.find((t) => t.id === e.active.id) ?? null)}
      onDragCancel={() => setDragging(null)}
      onDragEnd={(e) => {
        const status = TASK_STATUSES.find((s) => s === e.over?.id);
        if (dragging && status && status !== dragging.status) onMove(dragging, status);
        setDragging(null);
      }}
    >
      <div className="zd-board">
        {TASK_STATUSES.map((status) => {
          const list = tasks.filter((t) => t.status === status);
          if (status === "done") list.sort((a, b) => (b.doneAt ?? "9").localeCompare(a.doneAt ?? "9"));
          else list.sort(compareTasks);
          return (
            <Column key={status} status={status} count={list.length} copy={lookups.copy}>
              {list.map((t) => (
                <Draggable key={t.id} task={t} selected={t.id === selected} lookups={lookups} onOpen={() => onOpen(t.id)} />
              ))}
            </Column>
          );
        })}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" }}>
        {dragging && <Card task={dragging} lookups={lookups} lifted />}
      </DragOverlay>
    </DndContext>
  );
}
