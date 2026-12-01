import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { asUser, createTestDb, createUser } from "./harness";
it("0057 przechodzi na danych produkcyjnych (usługa systemowa crm + abonament)", async () => {
  const db = await createTestDb();
  const U = "d0000000-0000-4000-8000-000000000001";
  await createUser(db, U);
  const org = (
    await asUser(db, U, () =>
      db.query<{ id: string }>(
        "select public.create_organization('Agencja Test','agencja-test','agency') as id",
      ),
    )
  ).rows[0].id;
  await db.query(
    "insert into public.agency_services (organization_id,name,owner_id,kind,system_key) values ($1,'Abonament CRM',$2,'retainer','crm'),($1,'Reklama',$2,'retainer','ads')",
    [org, U],
  );
  const c = (
    await db.query<{ id: string }>(
      "insert into public.agency_clients (organization_id,name) values ($1,'K') returning id",
      [org],
    )
  ).rows[0].id;
  await db.query(
    "insert into public.agency_orders (organization_id,client_id,title,kind,amount_grosze,period_month) values ($1,$2,'Abon','retainer',100,date_trunc('month',now())::date)",
    [org, c],
  );
  await db.exec(readFileSync("db/migrations/20261201000057_remove_subscriptions.sql", "utf8"));
  expect(
    (await db.query("select 1 from public.agency_services where system_key='crm'")).rows.length,
  ).toBe(0);
  expect(
    (await db.query("select kind from public.agency_services where system_key='ads'")).rows[0],
  ).toEqual({ kind: "project" });
  expect(
    (await db.query("select 1 from public.agency_orders where kind='retainer'")).rows.length,
  ).toBe(0);
  // ochrona wróciła
  await expect(
    db.query("delete from public.agency_services where system_key='ads'"),
  ).rejects.toThrow();
});
