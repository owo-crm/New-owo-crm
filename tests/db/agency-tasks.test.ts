import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createTestDb, createUser } from "./harness";

/** Kabinet agencji: zadania z wykonawcą, szablony na etapach, zarządzanie etapami. */
const IWAN = "c0000000-0000-4000-8000-000000000001";
const NIKON = "c0000000-0000-4000-8000-000000000002";
const OBCY = "c0000000-0000-4000-8000-000000000003";

let db: PGlite;
let org: string;
let events: string;

beforeAll(async () => {
  db = await createTestDb();
  for (const id of [IWAN, NIKON, OBCY]) await createUser(db, id);
  const make = async (user: string, slug: string, preset: string) =>
    (
      await asUser(db, user, () =>
        db.query<{ id: string }>("select public.create_organization($1,$2,$3) as id", [
          slug,
          slug,
          preset,
        ]),
      )
    ).rows[0].id;
  org = await make(IWAN, "owo-ads-tasks", "agency");
  events = await make(OBCY, "event-tasks", "event-services");
  await db.query(
    "insert into public.memberships (organization_id, user_id, role) values ($1,$2,'member')",
    [org, NIKON],
  );
});
afterAll(() => db.close());

const newLead = async (o: string, stage = "new") =>
  (
    await db.query<{ id: string }>(
      `insert into public.leads (organization_id, client_name, stage_key, phone_e164) values ($1,'Klient',$2,'+48600100200') returning id`,
      [o, stage],
    )
  ).rows[0].id;

describe("szablony zadań", () => {
  it("nowa agencja dostaje domyślne szablony, inne presety nie", async () => {
    const a = await db.query("select 1 from public.stage_task_templates where organization_id=$1", [
      org,
    ]);
    const b = await db.query("select 1 from public.stage_task_templates where organization_id=$1", [
      events,
    ]);
    expect(a.rows.length).toBeGreaterThan(3);
    expect(b.rows.length).toBe(0);
  });

  it("wejście na etap tworzy zadania z wykonawcą i terminem", async () => {
    await db.query(
      "update public.stage_task_templates set assignee_user_id=$2 where organization_id=$1 and stage_key='contacted' and position=0",
      [org, NIKON],
    );
    const lead = await newLead(org);
    await db.query("update public.leads set stage_key='contacted' where id=$1", [lead]);
    const { rows } = await db.query<{
      title: string;
      assigned_to: string | null;
      required: boolean;
      auto_action: string | null;
    }>(
      "select title,assigned_to,required,auto_action from public.lead_tasks where lead_id=$1 and stage_key='contacted' order by title",
      [lead],
    );
    expect(rows.length).toBe(2);
    const call = rows.find((r) => r.auto_action === "call")!;
    expect(call.assigned_to).toBe(NIKON);
    expect(call.required).toBe(true);
  });

  it("powrót na ten sam etap nie dubluje otwartych zadań", async () => {
    const lead = await newLead(org);
    await db.query("update public.leads set stage_key='contacted' where id=$1", [lead]);
    await db.query("update public.leads set stage_key='meeting' where id=$1", [lead]);
    await db.query("update public.leads set stage_key='contacted' where id=$1", [lead]);
    const { rows } = await db.query(
      "select 1 from public.lead_tasks where lead_id=$1 and stage_key='contacted'",
      [lead],
    );
    expect(rows.length).toBe(2);
  });

  it("w firmie innego presetu zadania się nie tworzą", async () => {
    const lead = await newLead(events);
    await db.query("update public.leads set stage_key='contacted' where id=$1", [lead]);
    const { rows } = await db.query("select 1 from public.lead_tasks where lead_id=$1", [lead]);
    expect(rows.length).toBe(0);
  });

  it("zwykły członek nie edytuje szablonów, admin tak; obcy nie widzi", async () => {
    const own = await asUser(db, NIKON, () =>
      db.query(
        "update public.stage_task_templates set title='x' where organization_id=$1 returning id",
        [org],
      ),
    );
    expect(own.rows.length).toBe(0);
    const owner = await asUser(db, IWAN, () =>
      db.query(
        "update public.stage_task_templates set due_days=4 where organization_id=$1 and stage_key='meeting' returning id",
        [org],
      ),
    );
    expect(owner.rows.length).toBeGreaterThan(0);
    const foreign = await asUser(db, OBCY, () =>
      db.query("select 1 from public.stage_task_templates where organization_id=$1", [org]),
    );
    expect(foreign.rows.length).toBe(0);
  });
});

describe("zadania z wykonawcą", () => {
  it("członek zmienia wykonawcę i termin, ale nie cudzego organizacji", async () => {
    const lead = await newLead(org);
    const t = (
      await asUser(db, NIKON, () =>
        db.query<{ id: string }>(
          "insert into public.lead_tasks (organization_id,lead_id,title,due_at,assigned_to,created_by) values ($1,$2,'Test',now(),$3,$3) returning id",
          [org, lead, NIKON],
        ),
      )
    ).rows[0].id;
    await asUser(db, NIKON, () =>
      db.query("update public.lead_tasks set assigned_to=$2 where id=$1", [t, IWAN]),
    );
    expect(
      (
        await db.query<{ assigned_to: string }>(
          "select assigned_to from public.lead_tasks where id=$1",
          [t],
        )
      ).rows[0].assigned_to,
    ).toBe(IWAN);
    await expect(
      db.query("update public.lead_tasks set assigned_to=$2 where id=$1", [t, OBCY]),
    ).rejects.toThrow();
  });
});

describe("zarządzanie etapami", () => {
  it("admin dodaje etap przed końcowymi, zmienia kolejność i usuwa pusty etap", async () => {
    const key = (
      await asUser(db, IWAN, () =>
        db.query<{ k: string }>("select public.agency_stage_add($1,'Wdrożenie') as k", [org]),
      )
    ).rows[0].k;
    const stages = async () =>
      (
        await db.query<{ key: string; kind: string }>(
          "select key,kind from public.pipeline_stages where organization_id=$1 order by position",
          [org],
        )
      ).rows;
    let s = await stages();
    const idx = s.findIndex((x) => x.key === key);
    expect(s[idx + 1].kind).not.toBe("open");
    const open = s.filter((x) => x.kind === "open").map((x) => x.key);
    const reversed = [open[0], ...open.slice(1).reverse()];
    await asUser(db, IWAN, () =>
      db.query("select public.agency_stage_reorder($1,$2::text[])", [org, reversed]),
    );
    s = await stages();
    expect(s.filter((x) => x.kind === "open").map((x) => x.key)).toEqual(reversed);
    await asUser(db, IWAN, () => db.query("select public.agency_stage_delete($1,$2)", [org, key]));
    expect((await stages()).some((x) => x.key === key)).toBe(false);
  });

  it("nie usuwa etapu z leadami, etapów chronionych ani nie pozwala zwykłemu członkowi", async () => {
    const lead = await newLead(org, "meeting");
    await expect(
      asUser(db, IWAN, () => db.query("select public.agency_stage_delete($1,'meeting')", [org])),
    ).rejects.toThrow();
    await expect(
      asUser(db, IWAN, () => db.query("select public.agency_stage_delete($1,'client')", [org])),
    ).rejects.toThrow();
    await expect(
      asUser(db, NIKON, () => db.query("select public.agency_stage_add($1,'Hack')", [org])),
    ).rejects.toThrow();
    await expect(
      asUser(db, OBCY, () => db.query("select public.agency_stage_add($1,'X')", [events])),
    ).rejects.toThrow();
    expect(lead).toBeTruthy();
  });
});

describe("podzadania i komentarze", () => {
  it("podzadanie tylko jednego poziomu i tego samego leada", async () => {
    const lead = await newLead(org);
    const other = await newLead(org);
    const mk = (l: string, parent: string | null) =>
      db.query<{ id: string }>(
        "insert into public.lead_tasks (organization_id,lead_id,title,due_at,parent_id) values ($1,$2,'T',now(),$3) returning id",
        [org, l, parent],
      );
    const parent = (await mk(lead, null)).rows[0].id;
    const child = (await mk(lead, parent)).rows[0].id;
    await expect(mk(lead, child)).rejects.toThrow();
    await expect(mk(other, parent)).rejects.toThrow();
  });

  it("komentarze: członek dodaje jako siebie, obcy nie widzi, usunięcie zadania kasuje komentarze", async () => {
    const lead = await newLead(org);
    const task = (
      await db.query<{ id: string }>(
        "insert into public.lead_tasks (organization_id,lead_id,title,due_at) values ($1,$2,'Z',now()) returning id",
        [org, lead],
      )
    ).rows[0].id;
    await asUser(db, NIKON, () =>
      db.query(
        "insert into public.task_comments (organization_id,task_id,author_user_id,body) values ($1,$2,$3,'Zrobione')",
        [org, task, NIKON],
      ),
    );
    await expect(
      asUser(db, NIKON, () =>
        db.query(
          "insert into public.task_comments (organization_id,task_id,author_user_id,body) values ($1,$2,$3,'x')",
          [org, task, IWAN],
        ),
      ),
    ).rejects.toThrow();
    const foreign = await asUser(db, OBCY, () =>
      db.query("select 1 from public.task_comments where task_id=$1", [task]),
    );
    expect(foreign.rows.length).toBe(0);
    await db.query("delete from public.lead_tasks where id=$1", [task]);
    expect(
      (await db.query("select 1 from public.task_comments where task_id=$1", [task])).rows.length,
    ).toBe(0);
  });
});

describe("usuwanie leada / klienta", () => {
  it("admin usuwa lead (miękko) i klienta bez zleceń; klient ze zleceniem blokuje usunięcie", async () => {
    const l1 = await newLead(org);
    const c1 = (
      await db.query<{ id: string }>("select public.agency_client_from_lead($1,$2) as id", [
        org,
        l1,
      ])
    ).rows[0].id;
    await asUser(db, IWAN, () => db.query("select public.cabinet_delete_lead($1,$2)", [org, l1]));
    expect(
      (await db.query("select 1 from public.leads where id=$1 and deleted_at is not null", [l1]))
        .rows.length,
    ).toBe(1);
    expect(
      (await db.query("select 1 from public.agency_clients where id=$1", [c1])).rows.length,
    ).toBe(0);

    const l2 = await newLead(org);
    const c2 = (
      await db.query<{ id: string }>("select public.agency_client_from_lead($1,$2) as id", [
        org,
        l2,
      ])
    ).rows[0].id;
    await db.query(
      "insert into public.agency_orders (organization_id, client_id, title, kind, amount_grosze, period_month) values ($1,$2,'Abonament','retainer',100000,date_trunc('month',now())::date)",
      [org, c2],
    );
    await expect(
      asUser(db, IWAN, () => db.query("select public.cabinet_delete_lead($1,$2)", [org, l2])),
    ).rejects.toThrow();
    expect(
      (await db.query("select 1 from public.leads where id=$1 and deleted_at is null", [l2])).rows
        .length,
    ).toBe(1);
  });

  it("zwykły członek i obca firma nie usuwają", async () => {
    const l = await newLead(org);
    await expect(
      asUser(db, NIKON, () => db.query("select public.cabinet_delete_lead($1,$2)", [org, l])),
    ).rejects.toThrow();
    await expect(
      asUser(db, OBCY, () => db.query("select public.cabinet_delete_lead($1,$2)", [events, l])),
    ).rejects.toThrow();
  });
});

describe("szablony real-estate", () => {
  it("nowy kabinet agenta dostaje własne szablony; ponowne zasianie ich nie nadpisuje", async () => {
    const re = (
      await asUser(db, OBCY, () =>
        db.query<{ id: string }>(
          "select public.create_organization('Agent','agent-re','real-estate') as id",
        ),
      )
    ).rows[0].id;
    const n = async () =>
      (
        await db.query<{ title: string }>(
          "select title from public.stage_task_templates where organization_id=$1",
          [re],
        )
      ).rows;
    const first = await n();
    expect(first.length).toBeGreaterThan(3);
    expect(first.some((r) => r.title === "Wysłać ofertę")).toBe(false);
    await db.query(
      "update public.stage_task_templates set title='Własne' where organization_id=$1 and stage_key='new'",
      [re],
    );
    await db.query("select public.seed_real_estate_task_templates($1)", [re]);
    const after = await n();
    expect(after.length).toBe(first.length);
    expect(after.some((r) => r.title === "Własne")).toBe(true);
  });
});

describe("usuwanie kabinetu", () => {
  it("tylko administrator platformy usuwa kabinet; właściciel, członek i obcy nie mogą", async () => {
    const tmp = (
      await asUser(db, IWAN, () =>
        db.query<{ id: string }>(
          "select public.create_organization('Do skasowania','do-skasowania','agency') as id",
        ),
      )
    ).rows[0].id;
    await db.query(
      "insert into public.memberships (organization_id, user_id, role) values ($1,$2,'member')",
      [tmp, NIKON],
    );
    const lead = await newLead(tmp, "contacted");
    await db.query(
      "insert into public.lead_tasks (organization_id,lead_id,title,due_at) values ($1,$2,'T',now())",
      [tmp, lead],
    );
    const client = (
      await db.query<{ id: string }>("select public.agency_client_from_lead($1,$2) as id", [
        tmp,
        lead,
      ])
    ).rows[0].id;
    await db.query(
      "insert into public.agency_orders (organization_id, client_id, title, kind, amount_grosze, period_month) values ($1,$2,'Z','project',1000,date_trunc('month',now())::date)",
      [tmp, client],
    );
    await expect(
      asUser(db, NIKON, () => db.query("select public.delete_organization_cabinet($1)", [tmp])),
    ).rejects.toThrow();
    await expect(
      asUser(db, OBCY, () => db.query("select public.delete_organization_cabinet($1)", [tmp])),
    ).rejects.toThrow();
    // IWAN jest właścicielem, ale nie administratorem platformy — odmowa.
    await expect(
      asUser(db, IWAN, () => db.query("select public.delete_organization_cabinet($1)", [tmp])),
    ).rejects.toThrow();
    await db.query("update auth.users set is_platform_admin = true where id = $1", [IWAN]);
    await asUser(db, IWAN, () => db.query("select public.delete_organization_cabinet($1)", [tmp]));
    expect(
      (await db.query("select 1 from public.organizations where id=$1", [tmp])).rows.length,
    ).toBe(0);
    expect(
      (await db.query("select 1 from public.leads where organization_id=$1", [tmp])).rows.length,
    ).toBe(0);
  });
});

describe("usuwanie klienta bez leada", () => {
  it("admin usuwa klienta dodanego ręcznie; ze zleceniem — blokada", async () => {
    const mk = async (name: string) =>
      (
        await db.query<{ id: string }>(
          "insert into public.agency_clients (organization_id,name) values ($1,$2) returning id",
          [org, name],
        )
      ).rows[0].id;
    const a = await mk("Ręczny");
    await asUser(db, IWAN, () => db.query("select public.cabinet_delete_client($1,$2)", [org, a]));
    expect(
      (await db.query("select 1 from public.agency_clients where id=$1", [a])).rows.length,
    ).toBe(0);
    const b = await mk("Ze zleceniem");
    await db.query(
      "insert into public.agency_orders (organization_id, client_id, title, kind, amount_grosze, period_month) values ($1,$2,'Z','project',1,date_trunc('month',now())::date)",
      [org, b],
    );
    await expect(
      asUser(db, IWAN, () => db.query("select public.cabinet_delete_client($1,$2)", [org, b])),
    ).rejects.toThrow();
    await expect(
      asUser(db, NIKON, () => db.query("select public.cabinet_delete_client($1,$2)", [org, a])),
    ).rejects.toThrow();
  });
});
