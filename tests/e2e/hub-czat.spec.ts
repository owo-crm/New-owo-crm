import { expect, test, type Page } from "@playwright/test";
import pg from "pg";
import { lastCode } from "./resend-stub";

/** OWO Hub, «Czat»: канал клиента, ветка, реакция, правка, удаление с отменой, задача, живое обновление вдвоём, личная переписка. */
async function signIn(page: Page, email: string) {
  await page.goto("/logowanie");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByRole("button", { name: "Wyślij kod" }).click();
  await expect(page.getByText(`Kod wysłaliśmy na ${email}`)).toBeVisible();
  await page.getByLabel("Kod z maila").fill(await lastCode(email));
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("Hub: rozmowa o kliencie we dwoje", async ({ page, browser }, testInfo) => {
  test.setTimeout(60_000);
  const project = testInfo.project.name;
  const phone = project === "mobile";
  const client = `Czat ${project}`;
  const other = phone ? "desktop" : "mobile";
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  await db.query("insert into hub.clients (organization_id, name) select id, $1 from public.organizations where slug = 'owo-hub'", [client]);
  // Входят двое, а кодов не больше пяти в час на адрес: иначе лимит кончится у остальных тестов Hub.
  const resetCodes = () => db.query("delete from hub.login_codes");
  await resetCodes();
  // Второй человек всегда за компьютером (настройки телефона из проекта сюда не переносим).
  const second = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })).newPage();
  await signIn(page, `${project}.e2e@owoads.com`);
  await signIn(second, `${other}.e2e@owoads.com`);

  await resetCodes();
  await db.end();

  const row = (p: Page, name: string) => p.getByRole("navigation", { name: "Rozmowy" }).getByRole("button", { name: new RegExp(`^${name}`) });
  const message = (p: Page, text: string) => p.locator(".cz-msg").filter({ hasText: text }).last();
  const send = async (p: Page, label: string, text: string) => {
    await p.locator(`textarea[aria-label="${label}"]`).fill(text);
    await p.locator(".cz-composer").filter({ has: p.locator(`textarea[aria-label="${label}"]`) }).getByRole("button", { name: "Wyślij", exact: true }).click();
  };
  // Действия с сообщением: на телефоне лист по касанию, на компьютере меню «Więcej».
  const act = async (text: string, action: string) => {
    if (phone) await message(page, text).locator(".cz-text").click();
    else {
      await message(page, text).hover();
      await message(page, text).getByRole("button", { name: "Więcej" }).click();
    }
    await page.locator(".cz-item").filter({ hasText: action, visible: true }).click();
  };

  // Канал клиента появился сам, вместе с клиентом.
  await second.goto("/czat");
  await row(second, client).click();
  await page.goto("/czat");
  await row(page, client).click();
  await expect(page.getByRole("heading", { level: 1, name: client })).toBeVisible();
  const composer = page.locator(".cz-composer").first();
  await expect(composer).toBeInViewport({ ratio: 1 });
  if (phone) await expect(page.locator(".hub-dock-bar")).toBeHidden();

  // Сообщение видно у второго человека без обновления страницы.
  await send(page, `Napisz do ${client}`, "Budżet potwierdzony");
  await expect(message(second, "Budżet potwierdzony")).toBeVisible();

  // Второй отвечает в ветке и ставит реакцию.
  await message(second, "Budżet potwierdzony").hover();
  await message(second, "Budżet potwierdzony").getByRole("button", { name: "Reakcja 👍" }).first().click();
  await expect(message(page, "Budżet potwierdzony").locator(".cz-reaction")).toContainText("1");
  await message(second, "Budżet potwierdzony").hover();
  await message(second, "Budżet potwierdzony").getByRole("button", { name: "Odpowiedz w wątku" }).first().click();
  await send(second, "Odpowiedz w wątku", "Świetnie, ruszamy");
  await message(page, "Budżet potwierdzony").getByRole("button", { name: /1 odpowiedź/ }).click();
  await expect(message(page, "Świetnie, ruszamy")).toBeVisible();
  await page.getByRole("button", { name: "Zamknij wątek" }).click();

  // Правка, удаление, отмена.
  await act("Budżet potwierdzony", "Edytuj");
  await page.locator(".cz-area").first().fill("Budżet potwierdzony na styczeń");
  await page.getByRole("button", { name: "Zapisz zmiany" }).click();
  await expect(message(second, "na styczeń")).toContainText("edytowano");
  await send(page, `Napisz do ${client}`, "Pomyłka");
  await expect(message(second, "Pomyłka")).toBeVisible();
  await act("Pomyłka", "Usuń");
  await expect(message(second, "Pomyłka")).toHaveCount(0);
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(message(second, "Pomyłka")).toBeVisible();

  // Задача из сообщения: клиент канала уже выбран, из задачи есть путь обратно.
  await act("na styczeń", "Zrób zadanie");
  await expect(page.getByRole("button", { name: `Klient: ${client}` })).toBeVisible();
  await page.getByRole("button", { name: "Utwórz zadanie" }).click();
  const task = message(page, "na styczeń").locator(".cz-task");
  await expect(task).toContainText("Budżet potwierdzony na styczeń");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await task.click();
  await expect(page).toHaveURL(/\/zadania\?z=/);
  await page.getByRole("link", { name: "Otwórz wiadomość, z której powstało zadanie" }).click();
  await expect(page).toHaveURL(/\/czat\?k=.*m=/);
  await expect(message(page, "na styczeń")).toBeInViewport();

  // Личное сообщение: счётчик в меню у получателя.
  await second.goto("/");
  await expect(second.getByRole("link", { name: "Czat", exact: true })).toBeVisible();
  const name = phone ? "Desktop" : "Mobile";
  if (phone) await page.getByRole("button", { name: "Wróć do listy rozmów" }).click();
  await row(page, name).click();
  await send(page, `Napisz do ${name}`, "Masz chwilę?");
  await expect(second.getByRole("link", { name: /^Czat, / })).toBeVisible();
  await second.context().close();
});
