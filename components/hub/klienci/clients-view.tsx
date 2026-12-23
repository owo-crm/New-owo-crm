"use client";

import Link from "next/link";
import { useMemo, useOptimistic, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, LayoutGrid, Plus, Rows3, Search } from "lucide-react";
import { LIVE, STEPS, percent, type HubClient } from "@/lib/hub/clients";
import { fill } from "@/lib/hub/fill";
import { CLIENTS_VIEW_COOKIE, type ClientsLayout } from "@/lib/hub/look";
import { fullName } from "@/lib/hub/profile";
import { Avatar } from "../avatar";
import { Select, plain } from "../dropdown";
import { CountUp, EASE_MOVE, EASE_OUT, Empty, PageTitle, Segmented, Steps } from "../ui";
import { ClientForm } from "./client-form";
import {
  ClientTile, LINK_ICON, linkName, sinceText, stageName, useStageChange, type ClientPatch, type ClientsCopy, type Partner, type UiCopy,
} from "./shared";

type Filter = "all" | "archive" | `${number}`;

/** «Klienci»: карточки или список, этапы со счётчиками, закрыть шаг можно прямо отсюда. */
export function ClientsView({
  clients: fromServer,
  team,
  me,
  now,
  layout: initialLayout,
  copy,
  ui,
}: {
  clients: HubClient[];
  team: Partner[];
  me: string;
  now: string;
  layout: ClientsLayout;
  copy: ClientsCopy;
  ui: UiCopy;
}) {
  const [clients, patch] = useOptimistic(fromServer, (all, { id, next }: ClientPatch) =>
    all.map((c) => (c.id === id ? { ...c, ...next } : c)),
  );
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [mine, setMine] = useState(false);
  const [layout, setLayout] = useState(initialLayout);
  const [adding, setAdding] = useState(false);
  const change = useStageChange(copy, ui, patch);

  const owners = useMemo(() => new Map(team.map((p) => [p.userId, p])), [team]);
  const active = clients.filter((c) => !c.archived && (!mine || c.ownerId === me));
  const archived = clients.filter((c) => c.archived && (!mine || c.ownerId === me));
  const at = (stage: number) => active.filter((c) => c.stage === stage).length;
  const stages: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: copy.all, count: active.length },
    ...STEPS.map((s, i) => ({ id: `${i}` as const, label: copy.steps[s], count: at(i) })),
    { id: `${LIVE}`, label: copy.live, count: at(LIVE) },
    ...(archived.length || filter === "archive" ? [{ id: "archive" as const, label: copy.archive, count: archived.length }] : []),
  ];
  const q = plain(query.trim());
  const shown = (filter === "archive" ? archived : filter === "all" ? active : active.filter((c) => c.stage === Number(filter))).filter(
    (c) => !q || plain(`${c.name} ${c.about}`).includes(q),
  );
  const reset = () => {
    setFilter("all");
    setQuery("");
    setMine(false);
  };

  return (
    <div className="px-4 py-5 md:py-6 md:pr-6 md:pl-2">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-3">
        <PageTitle text={copy.title} />
        <span className="flex-1" />
        <label className="relative order-1 w-full md:order-none md:w-[260px]">
          <Search size={16} strokeWidth={1.75} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.search}
            aria-label={copy.search}
            className="hub-input !rounded-full !pl-10 md:!h-9"
          />
        </label>
        <button
          type="button"
          aria-pressed={mine}
          onClick={() => setMine(!mine)}
          className={`hub-btn ${mine ? "!bg-ink !text-bg" : ""}`}
        >
          {copy.mine}
        </button>
        <Segmented
          label={copy.view}
          className="max-md:hidden"
          value={layout}
          onChange={(next) => {
            setLayout(next);
            document.cookie = `${CLIENTS_VIEW_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
          }}
          items={[
            { id: "cards", label: copy.cards, icon: <LayoutGrid size={16} strokeWidth={1.75} /> },
            { id: "list", label: copy.list, icon: <Rows3 size={16} strokeWidth={1.75} /> },
          ]}
        />
        <button type="button" className="hub-btn hub-btn-pri" onClick={() => setAdding(true)}>
          <Plus size={17} strokeWidth={2} />
          <span className="max-sm:sr-only">{copy.add}</span>
        </button>
      </header>

      {clients.length === 0 ? (
        <div className="hub-card mt-5">
          <Empty
            title={copy.empty.title}
            text={copy.empty.text}
            action={
              <button type="button" className="hub-btn hub-btn-pri" onClick={() => setAdding(true)}>
                {copy.add}
              </button>
            }
          />
        </div>
      ) : (
        <>
          <Segmented<Filter> label={copy.filter} className="mt-4 max-md:hidden" value={filter} onChange={setFilter} items={stages} />
          {/* На телефоне девять этапов в ряд не помещаются: выбор из списка. */}
          <Select<Filter>
            label={copy.filter}
            className="mt-3 w-full md:hidden [&>span]:flex-1 [&>span]:text-left"
            variant="pill"
            value={filter}
            onChange={setFilter}
            options={stages.map(({ id, label, count }) => ({ id, label, hint: count }))}
          />
          {shown.length === 0 ? (
            <Empty
              title={copy.empty.none}
              text={copy.empty.noneText}
              action={
                <button type="button" className="hub-btn" onClick={reset}>
                  {copy.empty.reset}
                </button>
              }
            />
          ) : (
            <ul
              className={
                layout === "list"
                  ? "hub-card mt-4 grid overflow-hidden max-md:gap-0"
                  : "mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(100%,292px),1fr))] gap-3"
              }
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {shown.map((c) => (
                  <motion.li
                    key={`${layout}-${c.id}`}
                    layout="position"
                    className="min-w-0"
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
                    transition={{ duration: 0.28, ease: EASE_OUT, layout: { duration: 0.4, ease: EASE_MOVE } }}
                  >
                    <ClientItem
                      client={c}
                      owner={c.ownerId ? owners.get(c.ownerId) : undefined}
                      list={layout === "list"}
                      now={now}
                      copy={copy}
                      onStep={() => change(c, c.stage + 1)}
                    />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </>
      )}
      <ClientForm key={adding ? "open" : "closed"} open={adding} onClose={() => setAdding(false)} team={team} me={me} copy={copy} ui={ui} />
    </div>
  );
}

function ClientItem({
  client: c,
  owner,
  list,
  now,
  copy,
  onStep,
}: {
  client: HubClient;
  owner?: Partner;
  list: boolean;
  now: string;
  copy: ClientsCopy;
  onStep: () => void;
}) {
  const live = c.stage >= LIVE;
  const next = live ? null : copy.next[STEPS[c.stage]];
  const ownerName = owner ? fill(copy.owner, { name: fullName(owner) || owner.email }) : copy.noOwner;

  // Вся карточка ведёт на страницу клиента: ссылка-имя растянута на неё, остальные кнопки лежат выше (z-1).
  const name = (
    <Link href={`/klienci/${c.id}`} className="block truncate font-semibold after:absolute after:inset-0 after:rounded-[inherit]">
      {c.name}
    </Link>
  );
  const avatar = owner ? (
    <Avatar profile={owner} size={24} title={ownerName} />
  ) : (
    <span title={ownerName} role="img" aria-label={ownerName} className="block size-6 flex-none rounded-full border border-dashed border-line-strong" />
  );
  const steps = <Steps total={LIVE} done={c.stage} tone={live ? "ok" : "accent"} label={fill(copy.progress, { done: c.stage })} />;
  const action = next && (
    <div className="flex h-9 items-center gap-2.5 max-md:h-11">
      <StepCheck key={c.stage} label={fill(copy.done, { step: next })} onDone={onStep} />
      <motion.span
        key={next}
        className="min-w-0 flex-1 truncate"
        title={next}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: EASE_OUT }}
      >
        {next}
      </motion.span>
      <span className="text-[13px] whitespace-nowrap text-ink-faint">{sinceText(c, now, copy)}</span>
    </div>
  );
  const links = c.links.map((l) => {
    const Icon = LINK_ICON[l.kind];
    const label = linkName(l, copy);
    return (
      <a
        key={l.kind}
        href={l.url}
        target="_blank"
        rel="noreferrer"
        title={label}
        aria-label={`${label}: ${c.name}`}
        className="relative z-[1] grid h-8 w-9 place-items-center rounded-[10px] text-ink-faint transition-colors duration-150 hover:bg-surface-2 hover:text-ink max-md:h-11 max-md:w-11"
      >
        <Icon size={16} strokeWidth={1.75} />
      </a>
    );
  });

  if (list) {
    return (
      <div className="hub-row relative grid h-[52px] grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-x-4 border-b border-line px-3.5 md:grid-cols-[28px_minmax(130px,1.1fr)_24px_112px_44px_90px_minmax(200px,1.5fr)] xl:grid-cols-[28px_minmax(150px,1.1fr)_24px_120px_44px_130px_minmax(240px,1.4fr)_minmax(190px,auto)]">
        <ClientTile client={c} size={28} />
        <div className="min-w-0">{name}</div>
        <span className="max-md:hidden">{avatar}</span>
        <span className={`truncate text-[13px] ${live ? "font-semibold text-ok" : "text-ink-soft"}`}>{stageName(c.stage, copy)}</span>
        <span className="text-right font-semibold tabular-nums max-md:hidden">{percent(c.stage)}%</span>
        <div className="max-md:hidden">{steps}</div>
        <div className="max-md:hidden">{action ?? <span className="text-[13px] text-ink-faint">{sinceText(c, now, copy)}</span>}</div>
        <div className="flex justify-end max-xl:hidden">{links}</div>
      </div>
    );
  }

  return (
    <article
      className={`hub-card flex h-full flex-col px-3.5 pt-3.5 pb-2 transition-[background-color] duration-150 hover:bg-[var(--glass-2)] ${live ? "hub-client-live" : ""}`}
    >
      <div className="flex items-center gap-3">
        <ClientTile client={c} />
        <div className="min-w-0 flex-1 text-[15px]">
          {name}
          <p className="truncate text-[13px] text-ink-faint">{c.about || " "}</p>
        </div>
        <span className="relative z-[1]">{avatar}</span>
      </div>
      <div className="mt-3 mb-2 flex items-baseline justify-between gap-3">
        <span className={`truncate font-semibold ${live ? "text-ok" : ""}`}>{stageName(c.stage, copy)}</span>
        <span className={`hub-h text-[19px] leading-none ${live ? "text-ok" : ""}`}>
          <CountUp value={percent(c.stage)} suffix="%" />
        </span>
      </div>
      {steps}
      <div className="mt-1.5">
        {action ?? <p className="flex h-9 items-center text-[13px] text-ink-faint max-md:h-11">{sinceText(c, now, copy)}</p>}
      </div>
      {links.length > 0 && <div className="-mx-1.5 mt-auto flex flex-wrap border-t border-line pt-1.5">{links}</div>}
    </article>
  );
}

/** Галочка сначала дорисовывается, потом шаг закрывается. */
export function StepCheck({ label, onDone }: { label: string; onDone: () => void }) {
  const [on, setOn] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      data-on={on}
      disabled={on}
      className="hub-check z-[1]"
      onClick={() => {
        setOn(true);
        setTimeout(onDone, 240);
      }}
    >
      <Check aria-hidden />
    </button>
  );
}
