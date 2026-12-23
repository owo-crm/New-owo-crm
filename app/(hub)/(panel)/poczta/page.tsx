import { z } from "zod";
import { ClientPanel } from "@/components/hub/poczta/client-panel";
import { ComposeButton } from "@/components/hub/poczta/compose";
import { ThreadList } from "@/components/hub/poczta/list";
import { ReportPeople, ReportTimeline } from "@/components/hub/poczta/reports";
import { FolderPicker, Sidebar } from "@/components/hub/poczta/sidebar";
import { ThreadView } from "@/components/hub/poczta/thread";
import { Empty } from "@/components/hub/ui";
import { getDb } from "@/lib/db";
import { t } from "@/lib/i18n";
import { listHref, type ListState } from "@/lib/hub/poczta/href";
import { loadOverview } from "@/lib/hub/poczta/load";
import { getClientCard, getThread, listReports, listThreads } from "@/lib/hub/poczta/repository";
import { groupReports } from "@/lib/hub/poczta/reports";
import { warsawDay } from "@/lib/hub/poczta/time";
import { FILTERS, FOLDERS, type Filter, type Folder } from "@/lib/hub/poczta/types";
import { requireHub } from "@/lib/hub/session";
import { listOpenTasks } from "@/lib/hub/tasks-repository";

const oneOf = <T extends string>(list: readonly T[], value: unknown, fallback: T) => list.find((x) => x === value) ?? fallback;
const uuid = (value: unknown) => z.uuid().safeParse(value).data;

/** Адрес хранит всё состояние: f папка, s ящик, filtr, q поиск, n сколько строк, w открытая ветка. */
export default async function MailPage({ searchParams }: PageProps<"/poczta">) {
  const { userId, organizationId } = await requireHub();
  const p = await searchParams;
  const state: ListState = {
    folder: oneOf<Folder>(FOLDERS, p.f, "wszystkie"),
    boxId: uuid(p.s),
    filter: oneOf<Filter>(FILTERS, p.filtr, "wszystkie"),
    q: typeof p.q === "string" ? p.q.slice(0, 200) : "",
    limit: Math.min(Math.max(Number(p.n) || 60, 60), 600),
    threadId: uuid(p.w),
    person: typeof p.o === "string" ? p.o.slice(0, 254) : undefined,
  };
  if (state.folder === "raporty" && !state.boxId) return <Reports state={state} />;
  const db = getDb();
  const [{ counts, templates }, rows, thread] = await Promise.all([
    loadOverview(),
    listThreads(db, userId, organizationId, state),
    state.threadId ? getThread(db, userId, organizationId, state.threadId) : null,
  ]);
  const [client, tasks] = thread?.clientId
    ? await Promise.all([
        getClientCard(db, userId, organizationId, thread.clientId),
        listOpenTasks(db, userId, organizationId, { clientId: thread.clientId }),
      ])
    : [null, []];
  const panel = { client, tasks: tasks.map(({ id, title, status, dueOn }) => ({ id, title, status, dueOn })) };
  const active = { folder: state.folder, boxId: state.boxId };
  const back = listHref(state, { threadId: undefined });
  // Ветка могла открыться по ссылке и не попасть в список: непрочитанность считаем и для неё.
  const unread = rows.find((r) => r.id === thread?.id)?.unread ?? thread?.waiting ?? false;

  return (
    <div className="min-h-0 flex-1 lg:grid lg:grid-cols-[208px_minmax(0,1fr)] lg:gap-2">
      <Sidebar active={active} counts={counts} templates={templates} />
      <div className={`mb-3 grid gap-3 lg:hidden ${state.threadId ? "hidden" : ""}`}>
        <h1 className="hub-h text-[26px]">{t("hub.mail.title")}</h1>
        <div className="flex items-center justify-between gap-3">
          <FolderPicker active={active} counts={counts} templates={templates} />
          <ComposeButton />
        </div>
      </div>
      <div className="hub-card min-h-0 overflow-hidden lg:grid lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[336px_minmax(0,1fr)_288px]">
        <div className={`min-h-0 min-w-0 lg:grid lg:grid-cols-1 lg:border-r lg:border-line ${state.threadId ? "hidden" : "grid"}`}>
          <ThreadList rows={rows} state={state} />
        </div>
        {thread ? (
          <>
            <ThreadView key={thread.id} thread={thread} backHref={back} unread={unread} panel={panel} />
            <aside aria-label={t("hub.mail.thread.details")} className="hub-scroll hidden min-h-0 overflow-y-auto border-l border-line p-4 xl:block">
              <ClientPanel key={thread.id} thread={thread} data={panel} />
            </aside>
          </>
        ) : (
          <div className={`place-items-center xl:col-span-2 lg:grid ${state.threadId ? "grid" : "hidden"}`}>
            <Empty
              title={state.threadId ? t("hub.mail.thread.notFound") : t("hub.mail.empty.pick")}
              text={state.threadId ? undefined : t("hub.mail.empty.pickText")}
            />
          </div>
        )}
      </div>
    </div>
  );
}

const plain = (s: string) => s.toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/\p{M}/gu, "");

/** «Raporty»: слева люди, справа таймлайн по месяцам вместо переписки. */
async function Reports({ state }: { state: ListState }) {
  const { userId, organizationId } = await requireHub();
  const db = getDb();
  const [{ counts, templates }, rows, thread] = await Promise.all([
    loadOverview(),
    listReports(db, userId, organizationId),
    state.threadId ? getThread(db, userId, organizationId, state.threadId) : null,
  ]);
  const all = groupReports(rows, warsawDay(new Date()));
  const q = plain(state.q.trim());
  // Поиск выбирает людей, а не отдельные рапорты: иначе спрятанные выглядели бы пропущенными.
  const people = q ? all.filter((p) => plain([p.name, p.email, p.clientName, ...p.months.flatMap((m) => m.items.map((x) => (x.type === "report" ? x.subject : "")))].join(" ")).includes(q)) : all;
  const chosen =
    all.find((p) => p.email === state.person) ??
    (thread ? all.find((p) => p.months.some((m) => m.items.some((x) => x.type === "report" && x.threadId === thread.id))) : undefined);
  // На компьютере место справа есть всегда: пока никого не выбрали, открыт первый.
  const person = chosen ?? people[0];
  return (
    <div className="min-h-0 flex-1 lg:grid lg:grid-cols-[208px_minmax(0,1fr)] lg:gap-2">
      <Sidebar active={{ folder: "raporty" }} counts={counts} templates={templates} />
      <div className={`mb-3 grid gap-3 lg:hidden ${chosen ? "hidden" : ""}`}>
        <h1 className="hub-h text-[26px]">{t("hub.mail.title")}</h1>
        <div className="flex items-center justify-between gap-3">
          <FolderPicker active={{ folder: "raporty" }} counts={counts} templates={templates} />
          <ComposeButton />
        </div>
      </div>
      <div className="hub-card min-h-0 overflow-hidden lg:grid lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[336px_minmax(0,1fr)]">
        <div className={`min-h-0 min-w-0 lg:grid lg:grid-cols-1 lg:border-r lg:border-line ${chosen ? "hidden" : "grid"}`}>
          <ReportPeople people={people} state={state} current={person?.email} />
        </div>
        {person && (
          <div className={`min-h-0 min-w-0 lg:grid lg:grid-cols-1 ${chosen ? "grid" : "hidden"}`}>
            <ReportTimeline key={person.email} person={person} state={state} thread={thread} />
          </div>
        )}
      </div>
    </div>
  );
}
