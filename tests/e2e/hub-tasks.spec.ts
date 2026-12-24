import { expect, test, type Page } from "@playwright/test";
import pg from "pg";
import { lastCode } from "./resend-stub";

/** OWO Hub, «Zadania»: новая задача, карточка, подзадача, комментарий, отметка с отменой, онбординг, доска. */
async function signIn(page: Page, email: string) {
  await page.goto("/logowanie");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByRole("button", { name: "Wyślij kod" }).click();
  await expect(page.getByText(`Kod wysłaliśmy na ${email}`)).toBeVisible();
  await page.getByLabel("Kod z maila").fill(await lastCode(email));
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("Hub: zadania od dodania do zamknięcia", async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  const client = `Klient ${project}`;
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  await db.query(
    "insert into hub.clients (organization_id, name) select id, $1 from public.organizations where slug = 'owo-hub'",
    [client],
  );
  await signIn(page, `${project}.e2e@owoads.com`);
  const title = `Raport Meta ${project}`;
  const noOverflow = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const row = (name: string) => page.locator(".zd-row").filter({ hasText: name });
  // Своё меню вместо системного: кнопка «Поле: значение», внутри варианты.
  const choose = async (field: string, option: string) => {
    await page.getByRole("button", { name: new RegExp(`^${field}: `) }).filter({ visible: true }).last().click();
    await page.getByRole("option", { name: option, exact: true }).click();
    await expect(page.locator(":popover-open")).toHaveCount(0);
  };
  const closeDetail = () => page.getByRole("button", { name: "Zamknij" }).click();

  await page.goto("/zadania");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zadania");

  // Новая задача: клиент, сегодня, я.
  await page.getByRole("textbox", { name: "Nowe zadanie" }).fill(title);
  await choose("Klient", client);
  await page.getByRole("button", { name: "Termin: Bez terminu" }).click();
  await page.locator(":popover-open").getByRole("button", { name: "Dziś", exact: true }).click();
  await expect(page.getByRole("button", { name: "Termin: Dziś" })).toBeVisible();
  await page.getByRole("button", { name: "Dodaj", exact: true }).click();
  await expect(row(title)).toContainText("Dziś");
  await expect(row(title)).toContainText(client);

  // Карточка: статус, подзадача, комментарий.
  await row(title).locator(".zd-open").click();
  await choose("Status", "W trakcie");
  // Esc закрывает только список, карточка остаётся.
  await page.getByRole("button", { name: /^Osoba: / }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(":popover-open")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Status: W trakcie" })).toBeVisible();
  await page.getByLabel("Dodaj podzadanie").fill("Zebrać dane");
  await page.keyboard.press("Enter");
  await expect(page.locator(".zd-child")).toHaveText([/Zebrać dane/]);
  await page.getByLabel("Napisz komentarz").fill("Dane są w folderze");
  await page.getByRole("button", { name: "Wyślij" }).click();
  await expect(page.getByText("Dane są w folderze")).toBeVisible();
  await expect(page.getByText(/: status w trakcie/)).toBeVisible();
  await noOverflow();
  await page.screenshot({ path: `tests/screenshots/hub-zadanie-${project}.png` });
  await closeDetail();

  // Всё сохранилось на сервере.
  await page.reload();
  await expect(row(title)).toContainText("0/1");

  // Отметили и отменили: вернулся прежний статус.
  await row(title).getByRole("checkbox").click();
  await expect(row(title)).toHaveCount(0);
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(row(title)).toBeVisible();
  await expect
    .poll(async () => (await db.query("select status from hub.tasks where title = $1", [title])).rows[0].status)
    .toBe("doing");

  // Онбординг клиента: семь шагов, второй раз кнопки нет.
  await page.getByRole("textbox", { name: "Nowe zadanie" }).focus();
  await choose("Klient", client);
  await page.getByRole("button", { name: /Dodaj onboarding/ }).click();
  await expect(row("Onboarding")).toContainText("0/7");
  await expect(page.getByRole("button", { name: /Dodaj onboarding/ })).toHaveCount(0);
  await noOverflow();
  await page.screenshot({ path: `tests/screenshots/hub-zadania-${project}.png` });

  // Закрыли первый шаг: у клиента вырос процент. Вернули этап на его странице: шаг снова открыт.
  await row("Onboarding").locator(".zd-open").click();
  await page.locator(".zd-child").first().getByRole("checkbox").click();
  await expect(page.locator(".zd-child").first().getByRole("checkbox")).toBeChecked();
  const stage = async () => (await db.query("select stage from hub.clients where name = $1", [client])).rows[0].stage;
  await expect.poll(stage).toBe(1);
  await closeDetail();
  await page.goto("/klienci");
  await page.getByRole("link", { name: client }).first().click();
  await expect(page.getByText("14%")).toBeVisible();
  await page.screenshot({ path: `tests/screenshots/hub-klient-krok-${project}.png` });
  await page.getByRole("button", { name: /Spotkanie/ }).first().click();
  await expect.poll(stage).toBe(0);
  await page.goto("/zadania");
  await expect(row("Onboarding")).toContainText("0/7");

  // Доска: четыре колонки; мышью задача переезжает в «Do sprawdzenia».
  await page.getByRole("button", { name: "Tablica" }).click();
  const column = (name: string) => page.getByRole("region", { name, exact: true });
  await expect(column("W trakcie")).toContainText(title);
  if (project === "desktop") {
    const from = (await column("W trakcie").getByText(title).boundingBox())!;
    const to = (await column("Do sprawdzenia").boundingBox())!;
    await page.mouse.move(from.x + 10, from.y + 5);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + 120, { steps: 12 });
    await page.mouse.up();
    await expect(column("Do sprawdzenia")).toContainText(title);
  }
  await noOverflow();

  // Удаление спрашивает подтверждение.
  await page.locator(".zd-drag").filter({ hasText: title }).click();
  await page.getByRole("button", { name: "Usuń zadanie" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń zadanie" }).click();
  await expect(page.locator(".zd-drag").filter({ hasText: title })).toHaveCount(0);
  await expect.poll(async () => (await db.query("select 1 from hub.tasks where title = $1", [title])).rows.length).toBe(0);
  await db.end();
});
