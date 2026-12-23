"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Building2, CircleCheck, CircleDashed, Columns3, Eye, Inbox, List, Plus, UserRound, X } from "lucide-react";
import { fill } from "@/lib/hub/fill";
import { Avatar } from "@/components/hub/avatar";
import { Select } from "@/components/hub/dropdown";
import { EASE_OUT, Empty, Modal, PageTitle, Segmented, useToast } from "@/components/hub/ui";
import type { HubProfile } from "@/lib/hub/profile";
import {
  groupByDue,
  matchesBoard,
  matchesFilter,
  nestTasks,
  newTaskSchema,
  taskQueryString,
  type HubTask,
  type NewTask,
  type TaskFilter,
  type TaskNode,
  type TaskPatch,
  type TaskQuery,
  type TaskStatus,
  type TaskView,
} from "@/lib/hub/tasks";
import { addOnboarding, addTask, patchTask, removeTask } from "@/lib/hub/tasks-actions";
import type { ClientOption } from "@/lib/hub/tasks-repository";
import type pl from "@/messages/pl.json";
import { Board } from "./board";
import { Composer } from "./composer";
import { TaskDetail, type DetailHandlers } from "./detail";
import { personName, type Lookups, type TasksCopy } from "./shared";
import { TaskRow } from "./task-row";

type Change = { type: "add"; task: HubTask } | { type: "patch"; id: string; patch: TaskPatch } | { type: "remove"; id: string };

function apply(tasks: HubTask[], c: Change): HubTask[] {
  if (c.type === "add") return [...tasks, c.task];
  if (c.type === "remove") return tasks.filter((t) => t.id !== c.id && t.parentId !== c.id);
  return tasks.map((t) => (t.id === c.id ? { ...t, ...c.patch } : t));
}

const VIEWS: Array<{ id: TaskView; icon: typeof List }> = [
  { id: "mine", icon: UserRound },
  { id: "all", icon: Inbox },
  { id: "review", icon: Eye },
  { id: "unassigned", icon: CircleDashed },
  { id: "done", icon: CircleCheck },
];

// Панель задачи стоит рядом со списком только там, где списку хватает места.
const WIDE = "(min-width: 1180px)";
const useWide = () =>
  useSyncExternalStore(
    (notify) => {
      const m = window.matchMedia(WIDE);
      m.addEventListener("change", notify);
      return () => m.removeEventListener("change", notify);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );

/** Сколько закрытая задача ещё стоит в списке: чтобы увидеть галочку, а не исчезновение строки. */
const SETTLE_MS = 700;

export function TasksPage({
  tasks: saved,
  team,
  clients,
  me,
  today,
  initial,
  copy,
  ui,
}: {
  tasks: HubTask[];
  team: HubProfile[];
  clients: ClientOption[];
  me: string;
  today: string;
  initial: TaskQuery;
  copy: TasksCopy;
  ui: (typeof pl)["hub"]["ui"];
}) {
  const router = useRouter();
  const toast = useToast();
  const wide = useWide();
  const [query, setQuery] = useState(initial);
  const [tasks, optimistic] = useOptimistic(saved, apply);
  const [settling, setSettling] = useState<ReadonlySet<string>>(new Set());
  const composer = useRef<HTMLInputElement>(null);
  const lookups: Lookups = { team, clients, me, today, copy, date: ui.date };

  const nodes = useMemo(() => nestTasks(tasks), [tasks]);
  const { layout, open } = query;
  const filter: TaskFilter = query;

  // Фильтры живут в адресе: ссылкой можно поделиться, обновление страницы ничего не сбрасывает.
  useEffect(() => {
    window.history.replaceState(null, "", `/zadania${taskQueryString(query)}`);
  }, [query]);

  // Нас трое: вернулся во вкладку и видишь, что сделали другие.
  useEffect(() => {
    let last = Date.now();
    const refresh = () => {
      if (Date.now() - last < 15_000) return;
      last = Date.now();
      router.refresh();
    };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [router]);

  const go = (patch: Partial<TaskQuery>) => setQuery((q) => ({ ...q, ...patch }));
  const close = useCallback(() => {
    // Недописанное название или описание сохраняется по blur.
    (document.activeElement as HTMLElement | null)?.blur();
    setQuery((q) => ({ ...q, open: null }));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // В открытом списке буквы ищут по названиям, а не запускают команды.
      const typing = (e.target as HTMLElement).closest("input, textarea, [contenteditable], [popover]");
      // Сначала Esc закрывает открытый список, даже если фокус ещё на его кнопке.
      if (e.key === "Escape" && !document.querySelector("dialog[open], :popover-open")) close();
      if (e.key.toLowerCase() === "n" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        composer.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  /** Показать сразу, сохранить на сервере. Не вышло: React вернёт прежнее, а мы скажем об этом. */
  const save = (change: Change | null, action: () => Promise<{ ok: boolean }>) =>
    startTransition(async () => {
      if (change) optimistic(change);
      const result = await action().catch(() => ({ ok: false }));
      if (!result.ok) toast(ui.failed);
    });

  const patch = (task: HubTask, p: TaskPatch) => save({ type: "patch", id: task.id, patch: p }, () => patchTask(task.id, p));

  const setStatus = (task: HubTask, status: TaskStatus) => {
    patch(task, { status });
    if (status !== "done") return;
    setSettling((s) => new Set(s).add(task.id));
    setTimeout(
      () =>
        setSettling((s) => {
          const next = new Set(s);
          next.delete(task.id);
          return next;
        }),
      SETTLE_MS,
    );
    const before = task.status === "done" ? "todo" : task.status;
    toast(fill(copy.toast.done, { title: task.title }), () => patch(task, { status: before }));
  };
  const toggle = (task: HubTask) => setStatus(task, task.status === "done" ? "todo" : "done");

  const add = (input: NewTask) => {
    const parsed = newTaskSchema.safeParse(input);
    if (!parsed.success) return toast(ui.failed);
    const v = parsed.data;
    const task: HubTask = {
      ...v,
      id: crypto.randomUUID(),
      clientName: clients.find((c) => c.id === v.clientId)?.name ?? null,
      stepKey: null,
      position: 1_000_000,
      createdAt: new Date().toISOString(),
      doneAt: null,
      commentCount: 0,
    };
    save({ type: "add", task }, () => addTask({ ...v, id: task.id }));
  };

  const on: DetailHandlers = {
    onPatch: (task, p) => (p.status ? setStatus(task, p.status) : patch(task, p)),
    onToggle: toggle,
    onAddSubtask: (parent, title) => add({ title, parentId: parent.id, clientId: parent.clientId, assigneeId: parent.assigneeId }),
    onRemove: (task) => {
      go({ open: task.parentId });
      save({ type: "remove", id: task.id }, () => removeTask(task.id));
    },
    onOpen: (id) => go({ open: id }),
    onError: () => toast(ui.failed),
  };

  // Открытая задача: верхнего уровня или подзадача (тогда сверху ссылка на её задачу).
  const parentOf = nodes.find((n) => n.children.some((c) => c.id === open)) ?? null;
  const child = parentOf?.children.find((c) => c.id === open);
  const current: TaskNode | null = child ? { ...child, children: [] } : (nodes.find((n) => n.id === open) ?? null);

  const count = (f: Partial<TaskFilter>) =>
    nodes.filter((t) => matchesFilter(t, { view: "all", client: null, assignee: null, ...f }, me)).length;
  const settled = (t: TaskNode): TaskNode => (settling.has(t.id) ? { ...t, status: "todo" } : t);
  const visible = nodes.filter((t) => (layout === "board" ? matchesBoard(t, filter, me) : matchesFilter(settled(t), filter, me)));
  const groups =
    filter.view === "done"
      ? [{ bucket: "done" as const, tasks: [...visible].sort((a, b) => (b.doneAt ?? "9").localeCompare(a.doneAt ?? "9")) }]
      : groupByDue(visible.map(settled), today).map((g) => ({
          ...g,
          tasks: g.tasks.map((t) => (settling.has(t.id) ? { ...t, status: "done" as const } : t)),
        }));

  const pickView = (view: TaskView) =>
    go({ view, client: null, assignee: null, ...(view === "done" || view === "review" ? { layout: "list" } : {}) });
  // «Moje» вместе с чужим клиентом почти всегда пусто, поэтому выбор клиента или человека идёт по всем задачам.
  const pickClient = (client: TaskFilter["client"]) => go({ client, view: "all" });
  const pickPerson = (assignee: string | null) => go({ assignee, view: "all" });
  const narrowed = filter.client !== null || filter.assignee !== null;
  const viewOn = (id: TaskView) => !narrowed && filter.view === id;

  const clientFilters: Array<{ id: string; name: string; n: number }> = [
    ...clients.map((c) => ({ ...c, n: count({ client: c.id, assignee: filter.assignee }) })),
    { id: "internal", name: copy.filters.internal, n: count({ client: "internal", assignee: filter.assignee }) },
  ].filter((c) => c.n > 0 || c.id === filter.client);

  const views = VIEWS.map(({ id }) => ({ id, label: copy.views[id], count: id === "done" ? undefined : count({ view: id }) }));

  const hasOnboarding = (id: string) => nodes.some((n) => n.clientId === id && n.children.some((c) => c.stepKey));

  const detail = current && (
    <TaskDetail key={current.id} task={current} parent={child ? parentOf : null} lookups={lookups} on={on} cancelLabel={ui.cancel} />
  );

  return (
    <div className="zd">
      <header className="zd-head">
        <PageTitle text={copy.title} />
        <div className="ml-auto flex items-center gap-2">
          <Segmented
            label={copy.layout.label}
            value={layout}
            onChange={(l) => go({ layout: l, ...(l === "board" && (filter.view === "done" || filter.view === "review") ? { view: "all" } : {}) })}
            items={[
              { id: "list", label: copy.layout.list, icon: <List size={17} strokeWidth={1.75} /> },
              { id: "board", label: copy.layout.board, icon: <Columns3 size={17} strokeWidth={1.75} /> },
            ]}
          />
          <button type="button" className="hub-btn hub-btn-pri" onClick={() => composer.current?.focus()} aria-label={copy.composer.open}>
            <Plus size={17} strokeWidth={2} />
            <span className="max-sm:hidden">{copy.composer.open}</span>
          </button>
        </div>
      </header>

      <div className="zd-filters">
        <Segmented
          label={copy.views.label}
          className="max-md:hidden"
          value={narrowed ? "all" : filter.view}
          onChange={pickView}
          items={views}
        />
        {/* На телефоне пять видов в ряд не помещаются: выбор из списка. */}
        <Select
          label={copy.views.label}
          variant="pill"
          className="zd-value w-full md:!hidden"
          value={narrowed ? "all" : filter.view}
          onChange={pickView}
          options={views.map(({ id, label, count }) => ({ id, label, hint: count }))}
        />
        <Select
          label={copy.filters.clients}
          variant="pill"
          className="zd-value"
          search={copy.filters.findClient}
          value={filter.client ?? ""}
          onChange={(id) => pickClient(id || null)}
          options={[{ id: "", label: copy.filters.allClients }, ...clientFilters.map((c) => ({ id: c.id, label: c.name, hint: c.n }))]}
        />
        <Select
          label={copy.filters.team}
          variant="pill"
          className="zd-value"
          value={filter.assignee ?? ""}
          onChange={(id) => pickPerson(id || null)}
          options={[
            { id: "", label: copy.filters.allPeople },
            ...team.map((p) => ({
              id: p.userId,
              label: personName(p)!,
              icon: <Avatar profile={p} size={20} />,
              hint: count({ assignee: p.userId, client: filter.client }),
            })),
          ]}
        />
      </div>

      <div className="zd-body" data-detail={(wide && current !== null) || undefined}>
        <nav aria-label={copy.views.label} className="zd-side hub-scroll">
          <ul>
            {VIEWS.map(({ id, icon: Icon }) => (
              <li key={id}>
                <button type="button" aria-current={viewOn(id) || undefined} onClick={() => pickView(id)} className="zd-nav">
                  <Icon size={17} strokeWidth={1.75} aria-hidden />
                  <span className="flex-1 truncate">{copy.views[id]}</span>
                  {id !== "done" && <span className="zd-n">{count({ view: id }) || ""}</span>}
                </button>
              </li>
            ))}
          </ul>
          <h2 className="hub-sec">{copy.filters.team}</h2>
          <ul>
            {team.map((p) => (
              <li key={p.userId}>
                <button
                  type="button"
                  aria-pressed={filter.assignee === p.userId}
                  onClick={() => pickPerson(filter.assignee === p.userId ? null : p.userId)}
                  className="zd-nav"
                >
                  <Avatar profile={p} size={20} />
                  <span className="flex-1 truncate">{personName(p)}</span>
                  <span className="zd-n">{count({ assignee: p.userId, client: filter.client }) || ""}</span>
                </button>
              </li>
            ))}
          </ul>
          {clientFilters.length > 0 && (
            <>
              <h2 className="hub-sec">{copy.filters.clients}</h2>
              <ul>
                {clientFilters.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      aria-pressed={filter.client === c.id}
                      onClick={() => pickClient(filter.client === c.id ? null : c.id)}
                      className="zd-nav"
                    >
                      <Building2 size={16} strokeWidth={1.75} aria-hidden />
                      <span className="flex-1 truncate">{c.name}</span>
                      <span className="zd-n">{c.n || ""}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </nav>

        <div className="zd-main">
          <Composer
            key={`${filter.client}:${filter.assignee}:${filter.view === "unassigned"}`}
            lookups={lookups}
            defaults={{
              clientId: filter.client === "internal" ? null : filter.client,
              assigneeId: filter.assignee ?? (filter.view === "unassigned" ? null : me),
            }}
            inputRef={composer}
            onAdd={add}
            canOnboard={(id) => !hasOnboarding(id)}
            onOnboarding={(clientId, assigneeId) => save(null, () => addOnboarding(clientId, assigneeId))}
          />
          {layout === "board" ? (
            <Board tasks={visible} selected={open} lookups={lookups} onOpen={(id) => go({ open: id })} onMove={setStatus} />
          ) : (
            <div className="zd-list hub-card hub-scroll" key={`${filter.view}:${filter.client}:${filter.assignee}`}>
              {visible.length === 0 ? (
                <Empty title={narrowed ? copy.empty.filtered : copy.empty[filter.view]} />
              ) : (
                groups.map((g, i) => (
                  <motion.section
                    key={g.bucket}
                    aria-labelledby={`zd-${g.bucket}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, ease: EASE_OUT, delay: i * 0.04 }}
                  >
                    <h2 id={`zd-${g.bucket}`} className="zd-group" data-bucket={g.bucket}>
                      {copy.groups[g.bucket]}
                      <span className="font-normal text-ink-faint tabular-nums">{g.tasks.length}</span>
                    </h2>
                    <ul>
                      <AnimatePresence initial={false}>
                        {g.tasks.map((t) => (
                          <motion.li
                            key={t.id}
                            className="overflow-hidden"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25, ease: EASE_OUT }}
                          >
                            <TaskRow
                              task={t}
                              selected={t.id === (parentOf?.id ?? open)}
                              lookups={lookups}
                              onOpen={() => go({ open: t.id })}
                              onToggle={() => toggle(t)}
                            />
                          </motion.li>
                        ))}
                      </AnimatePresence>
                    </ul>
                  </motion.section>
                ))
              )}
            </div>
          )}
        </div>

        {wide && current && (
          <motion.aside
            aria-label={copy.detail.label}
            className="zd-detail hub-card"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.32, ease: EASE_OUT }}
          >
            <header className="flex flex-none items-center gap-3 border-b border-line py-2 pr-2 pl-5">
              <p className="min-w-0 flex-1 truncate font-semibold text-ink-soft">{current.clientName ?? copy.filters.internal}</p>
              <button type="button" onClick={close} aria-label={ui.close} className="hub-btn hub-btn-ghost hub-btn-icon">
                <X size={18} strokeWidth={1.75} />
              </button>
            </header>
            <div className="hub-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">{detail}</div>
          </motion.aside>
        )}
      </div>

      {!wide && (
        <Modal
          open={current !== null}
          onClose={close}
          title={current?.clientName ?? copy.filters.internal}
          closeLabel={ui.close}
          side
          width={480}
        >
          {detail}
        </Modal>
      )}
    </div>
  );
}
