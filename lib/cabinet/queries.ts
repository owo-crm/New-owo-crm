import "server-only";
import { withOrg } from "@/lib/db/user";
import { avatarUrl } from "@/lib/avatars/image";

export type NextTask = { title: string; due_at: string; assignee: string | null };

/** Строки списка лидов с ближайшей открытой задачей каждого. */
export type LeadListRow = {
  id: string;
  client_name: string;
  stage_key: string;
  event_city: string | null;
  topic: string | null;
  source_label: string;
  phone: string | null;
  created_at: string;
  next: NextTask | null;
};

export function getCabinetLeads(q: string, stage: string | null) {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<
      LeadListRow & { nt: string | null; nd: string | null; na: string | null }
    >(
      `select l.id, l.client_name, l.stage_key, l.event_city, l.topic, l.source_label, l.phone_e164 as phone, l.created_at,
              nt.title as nt, nt.due_at as nd,
              coalesce(nullif(m.display_name,''), nullif(p.full_name,'')) as na
         from public.leads l
         left join lateral (
           select title, due_at, assigned_to from public.lead_tasks t
            where t.organization_id = l.organization_id and t.lead_id = l.id and t.done_at is null
            order by due_at limit 1) nt on true
         left join public.memberships m on m.organization_id = l.organization_id and m.user_id = nt.assigned_to
         left join public.profiles p on p.user_id = nt.assigned_to
        where l.organization_id = $1 and l.deleted_at is null and l.stage_key <> 'spam'
          and ($2::text = '' or l.client_name ilike '%' || $2 || '%' or coalesce(l.email,'') ilike '%' || $2 || '%' or coalesce(l.phone_e164,'') like '%' || $2 || '%')
          and ($3::text is null or l.stage_key = $3)
        order by l.created_at desc limit 100`,
      [organization.id, q, stage],
    );
    return rows.map((r) => ({
      id: r.id,
      client_name: r.client_name,
      stage_key: r.stage_key,
      event_city: r.event_city,
      topic: r.topic,
      source_label: r.source_label,
      phone: r.phone,
      created_at: r.created_at,
      next: r.nt && r.nd ? { title: r.nt, due_at: r.nd, assignee: r.na } : null,
    })) as LeadListRow[];
  });
}

export type ClientCardRow = {
  id: string;
  name: string;
  status: "lead" | "active" | "paused" | "lost";
  city: string | null;
  lead_id: string | null;
  open_tasks: number;
  next_title: string | null;
  next_due: string | null;
  services: string[];
  people: string[];
  topic: string | null;
  stage_label: string | null;
  orders_count: number;
  orders_total: number;
  done_tasks: number;
  all_tasks: number;
};

export function getClientCards(includeLost = false) {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<ClientCardRow>(
      `select c.id, c.name, c.status, c.city, c.lead_id,
              (select l.topic from public.leads l where l.organization_id = c.organization_id and l.id = c.lead_id) as topic,
              (select s.label_pl from public.leads l join public.pipeline_stages s on s.organization_id = l.organization_id and s.key = l.stage_key where l.organization_id = c.organization_id and l.id = c.lead_id) as stage_label,
              (select count(*)::int from public.agency_orders o where o.organization_id = c.organization_id and o.client_id = c.id and o.status <> 'cancelled') as orders_count,
              (select coalesce(sum(o.amount_grosze), 0)::bigint::float8 from public.agency_orders o where o.organization_id = c.organization_id and o.client_id = c.id and o.status <> 'cancelled') as orders_total,
              (select count(*)::int from public.lead_tasks t where t.organization_id = c.organization_id and t.lead_id = c.lead_id and t.parent_id is null and t.done_at is not null) as done_tasks,
              (select count(*)::int from public.lead_tasks t where t.organization_id = c.organization_id and t.lead_id = c.lead_id and t.parent_id is null) as all_tasks,
              coalesce((select count(*) from public.lead_tasks t where t.organization_id = c.organization_id and t.lead_id = c.lead_id and t.done_at is null and t.parent_id is null), 0)::int as open_tasks,
              (select t.title from public.lead_tasks t where t.organization_id = c.organization_id and t.lead_id = c.lead_id and t.done_at is null order by t.due_at limit 1) as next_title,
              (select t.due_at from public.lead_tasks t where t.organization_id = c.organization_id and t.lead_id = c.lead_id and t.done_at is null order by t.due_at limit 1) as next_due,
              coalesce((select array_agg(distinct o.title) from public.agency_orders o where o.organization_id = c.organization_id and o.client_id = c.id and o.status <> 'cancelled'), '{}') as services,
              coalesce((select array_agg(distinct coalesce(nullif(m.display_name,''), nullif(p.full_name,''), 'OWO'))
                          from public.lead_tasks t
                          join public.memberships m on m.organization_id = t.organization_id and m.user_id = t.assigned_to
                          left join public.profiles p on p.user_id = t.assigned_to
                         where t.organization_id = c.organization_id and t.lead_id = c.lead_id), '{}') as people
         from public.agency_clients c where c.organization_id = $1 and ($2::boolean or c.status <> 'lost') order by c.created_at desc`,
      [organization.id, includeLost],
    );
    return rows;
  });
}

export type Dash = {
  newLeads7: number;
  monthLeads: number;
  clients: number;
  adSpendGrosze: number;
  perDay: number[]; // пн..вс текущей недели
  todo: {
    id: string;
    title: string;
    lead_id: string;
    lead_name: string;
    due_at: string;
    assignee: string | null;
    assignee_avatar: string | null;
  }[];
  newest: LeadListRow[];
  meetings: { id: string; title: string; at: string; lead_id: string; lead_name: string }[];
  openTasks: number;
  overdue: number;
};

export function getDashboard(): Promise<Dash> {
  return withOrg(async (tx, { organization }) => {
    const org = organization.id;
    const one = async (sql: string) => (await tx.query<{ n: number }>(sql, [org])).rows[0]?.n ?? 0;
    const newLeads7 = await one(
      "select count(*)::int as n from public.leads where organization_id=$1 and deleted_at is null and stage_key<>'spam' and created_at > now() - interval '7 days'",
    );
    const monthLeads = await one(
      "select count(*)::int as n from public.leads where organization_id=$1 and deleted_at is null and stage_key<>'spam' and created_at >= date_trunc('month', now() at time zone 'Europe/Warsaw') at time zone 'Europe/Warsaw'",
    );
    const clients = await one(
      "select count(*)::int as n from public.agency_clients where organization_id=$1 and status in ('lead','active')",
    ).catch(() => 0);
    const openTasks = await one(
      "select count(*)::int as n from public.lead_tasks where organization_id=$1 and done_at is null and parent_id is null",
    );
    const overdue = await one(
      "select count(*)::int as n from public.lead_tasks where organization_id=$1 and done_at is null and parent_id is null and due_at < date_trunc('day', now() at time zone 'Europe/Warsaw') at time zone 'Europe/Warsaw'",
    );
    const money = (
      await tx
        .query<{ ad: string }>(
          `select coalesce(sum(ad_budget_grosze),0) as ad
           from public.agency_orders where organization_id=$1 and status <> 'cancelled'
            and period_month = date_trunc('month', now() at time zone 'Europe/Warsaw')::date`,
          [org],
        )
        .catch(() => ({ rows: [{ ad: "0" }] }))
    ).rows[0];
    const days = (
      await tx.query<{ dow: number; n: number }>(
        `select extract(isodow from created_at at time zone 'Europe/Warsaw')::int as dow, count(*)::int as n
           from public.leads where organization_id=$1 and deleted_at is null and stage_key<>'spam'
            and created_at at time zone 'Europe/Warsaw' >= date_trunc('week', now() at time zone 'Europe/Warsaw') group by 1`,
        [org],
      )
    ).rows;
    const perDay = [0, 0, 0, 0, 0, 0, 0];
    for (const r of days) perDay[r.dow - 1] = r.n;
    const todo = (
      await tx.query<
        Omit<Dash["todo"][number], "assignee_avatar"> & {
          assignee_avatar_v: number | null;
          assignee_id: string | null;
        }
      >(
        `select t.id, t.title, t.lead_id, l.client_name as lead_name, t.due_at,
                coalesce(nullif(m.display_name,''), nullif(p.full_name,'')) as assignee,
                (select extract(epoch from a.updated_at)::int from public.profile_avatars a where a.user_id = t.assigned_to) as assignee_avatar_v, t.assigned_to as assignee_id
           from public.lead_tasks t join public.leads l on l.organization_id=t.organization_id and l.id=t.lead_id and l.deleted_at is null
           left join public.memberships m on m.organization_id=t.organization_id and m.user_id=t.assigned_to
           left join public.profiles p on p.user_id=t.assigned_to
          where t.organization_id=$1 and t.done_at is null and t.parent_id is null order by t.due_at limit 5`,
        [org],
      )
    ).rows.map((r) => ({
      id: r.id,
      title: r.title,
      lead_id: r.lead_id,
      lead_name: r.lead_name,
      due_at: r.due_at,
      assignee: r.assignee,
      assignee_avatar: r.assignee_id ? avatarUrl("u", r.assignee_id, r.assignee_avatar_v) : null,
    }));
    const meetings = (
      await tx.query<Dash["meetings"][number]>(
        `select e.id, e.payload->>'title' as title, e.payload->>'at' as at, e.lead_id, l.client_name as lead_name
           from public.lead_events e join public.leads l on l.organization_id=e.organization_id and l.id=e.lead_id
          where e.organization_id=$1 and e.type='meeting' and (e.payload->>'at')::timestamptz >= now()
          order by (e.payload->>'at')::timestamptz limit 4`,
        [org],
      )
    ).rows;
    return {
      newLeads7,
      monthLeads,
      clients,
      adSpendGrosze: Number(money.ad),
      perDay,
      todo,
      newest: [],
      meetings,
      openTasks,
      overdue,
    };
  });
}

export type OrderListRow = {
  id: string;
  title: string;
  client_id: string;
  client_name: string;
  kind: "retainer" | "project";
  amount_grosze: number;
  status: "draft" | "invoiced" | "paid" | "cancelled";
  period_month: string;
  due_date: string | null;
  items: number;
};

/** Список zleceń za miesiąc (strona «Zlecenia»). */
export function getOrderList(month: string) {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<OrderListRow>(
      `select o.id, o.title, o.client_id, c.name as client_name, o.kind, o.amount_grosze::int as amount_grosze,
              o.status, o.period_month::text, o.due_date::text,
              (select count(*)::int from public.agency_order_items i where i.organization_id = o.organization_id and i.order_id = o.id) as items
         from public.agency_orders o
         join public.agency_clients c on c.organization_id = o.organization_id and c.id = o.client_id
        where o.organization_id = $1 and o.period_month = $2::date
        order by o.created_at desc`,
      [organization.id, month],
    );
    return rows;
  });
}

export type ClientContact = {
  id: string;
  name: string;
  email: string | null;
  lead_id: string | null;
  contact_name: string | null;
};

export function getClientContact(clientId: string) {
  return withOrg(async (tx, { organization }) => {
    const { rows } = await tx.query<ClientContact>(
      "select id, name, email, lead_id, contact_name from public.agency_clients where organization_id=$1 and id=$2",
      [organization.id, clientId],
    );
    return rows[0] ?? null;
  });
}
