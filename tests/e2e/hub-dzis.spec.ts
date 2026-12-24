import { expect, test, type Page } from "@playwright/test";
import pg from "pg";
import { lastCode } from "./resend-stub";

/** OWO Hub, «Dziś»: срочные задачи, письма без ответа, застрявшие клиенты; отметка с отменой, переход к делу. */
async function signIn(page: Page, email: string) {
  await page.goto("/logowanie");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByRole("button", { name: "Wyślij kod" }).click();
  await expect(page.getByText(`Kod wysłaliśmy na ${email}`)).toBeVisible();
  await page.getByLabel("Kod z maila").fill(await lastCode(email));
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("Hub: Dziś zbiera sprawy i pozwala je zamknąć", async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  const email = `${project}.e2e@owoads.com`;
  await signIn(page, email);
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const one = async (sql: string, params: unknown[]) => (await db.query(sql, params)).rows[0];
  const org = (await one("select id from public.organizations where slug = 'owo-hub'", [])).id;
  const me = (await one("select user_id as id from hub.profiles where email = $1", [email])).id;
  const client = (
    await one("insert into hub.clients (organization_id, name, stage) values ($1, $2, 1) returning id", [org, `Stoi ${project}`])
  ).id;
  await db.query("update hub.clients set created_at = now() - interval '40 days', stage_since = now() - interval '16 days' where id = $1", [client]);
  const title = `Pilna sprawa ${project}`;
  await db.query(
    "insert into hub.tasks (organization_id, client_id, title, assignee_id, due_on) values ($1, $2, $3, $4, current_date - 2)",
    [org, client, title, me],
  );
  const subject = `Pytanie ${project}`;
  const thread = (
    await one(
      `insert into hub.mail_threads (organization_id, box_id, client_id, subject)
       select $1, id, $2, $3 from hub.mail_boxes where organization_id = $1 and address = 'kontakt@owoads.com' returning id`,
      [org, client, subject],
    )
  ).id;
  await db.query(
    `insert into hub.mail_messages (organization_id, thread_id, direction, status, from_name, from_email, subject, body_text, sent_at)
     values ($1, $2, 'in', 'received', 'Marta Test', 'marta@test.example', $3, 'Dzień dobry', now() - interval '2 days')`,
    [org, thread, subject],
  );

  await page.reload();
  const row = (text: string) => page.locator(".zd-row").filter({ hasText: text });
  const noOverflow = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await expect(row(title)).toContainText("Spóźnione 2 d");
  await expect(row(subject)).toContainText("Czeka 2 d");
  await expect(page.locator("#klienci")).toContainText("16 dni");
  await noOverflow();

  // Задача: отметили, отменили, отметили снова.
  await row(title).getByRole("checkbox").click();
  await expect(row(title)).toHaveCount(0);
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(row(title)).toBeVisible();
  await expect.poll(async () => (await one("select status from hub.tasks where title = $1", [title])).status).toBe("todo");
  await row(title).getByRole("checkbox").click();
  await expect(page.getByText("Wszystko na dziś zrobione")).toBeVisible();

  // Письмо: «не требует ответа» и обратно.
  await page.getByRole("button", { name: `Nie wymaga odpowiedzi: ${subject}` }).click();
  await expect(row(subject)).toHaveCount(0);
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(row(subject)).toBeVisible();
  await row(subject).getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/poczta\\?f=odpowiedz&w=${thread}`));

  // Клиент: шаг закрыт с «Dziś», клиент больше не стоит на месте.
  await page.goto("/");
  await page.getByRole("button", { name: `Zrobione: Wysłać ofertę, Stoi ${project}` }).click();
  await expect(page.locator("#klienci").getByText(`Stoi ${project}`)).toHaveCount(0);
  await expect.poll(async () => (await one("select stage from hub.clients where id = $1", [client])).stage).toBe(2);
  await page.reload();
  await expect(page.locator("#klienci").getByText(`Stoi ${project}`)).toHaveCount(0);

  // Выбор «Zespół» остаётся после перезагрузки.
  await page.getByRole("button", { name: "Zespół" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Zespół" })).toHaveAttribute("aria-pressed", "true");
  await noOverflow();
  await db.query("delete from hub.mail_threads where id = $1", [thread]);
  await db.query("delete from hub.tasks where client_id = $1", [client]);
  await db.query("delete from hub.clients where id = $1", [client]);
  await db.end();
});
