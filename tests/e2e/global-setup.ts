import { execSync } from "node:child_process";
import pg from "pg";
import { RESEND_STUB_PORT, startResendStub } from "./resend-stub";

/**
 * Чистая база для e2e: пересоздаём схемы, миграции, пользователь + фирма + канал сайта.
 * Плюс заглушка Resend: письма с кодом входа в Hub попадают в неё, а не в настоящую почту.
 */
export default async function globalSetup() {
  const stub = await startResendStub(RESEND_STUB_PORT);
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("E2E wymaga DATABASE_URL (osobna, testowa baza!)");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query(
    "drop schema if exists hub cascade; drop schema if exists public cascade; drop schema if exists auth cascade; create schema public;",
  );
  await client.end();
  execSync("npm run db:migrate", { stdio: "inherit" });
  execSync("npm run user:create -- --email e2e@owo.test --name 'E2E Tester' --org 'Firma E2E'", {
    stdio: "inherit",
    env: { ...process.env, USER_PASSWORD: "e2e-haslo-123" },
  });
  const c2 = new pg.Client({ connectionString: url });
  await c2.connect();
  await c2.query(
    `insert into public.channels(organization_id,type,name,public_key)
     select id,'website','Strona','00000000-0000-4000-8000-000000000e2e' from public.organizations
      where name = 'Firma E2E'`,
  );
  await c2.end();
  return () => stub.close();
}
