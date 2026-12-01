import { expect, test, type Page } from "@playwright/test";
import pg from "pg";

/** Кабинет агентства: клиент → заказ с живым расчётом → сводка «мозга». Телефон и компьютер. */
test.describe.configure({ mode: "serial" });

async function agencyId() {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const r = await c.query<{ id: string }>(
    "select id from public.organizations where slug='owo-ads-e2e'",
  );
  await c.end();
  return r.rows[0].id;
}

async function login(page: Page) {
  await page.goto("/logowanie");
  await page.getByLabel("Login lub e-mail").fill("e2e@owo.test");
  await page.getByLabel("Hasło").fill("e2e-haslo-123");
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/dzisiaj/);
}

test("в обычном бизнесе кабинета агентства нет", async ({ page }) => {
  await login(page);
  await expect(page.getByRole("link", { name: "Agencja" })).toHaveCount(0);
  const res = await page.goto("/agencja");
  expect(res?.status()).toBe(404);
});

test("клиент → заказ с расчётом до сохранения → раздел в сводке", async ({ page }, info) => {
  await login(page);
  await page
    .context()
    .addCookies([{ name: "owo_org", value: await agencyId(), url: "http://localhost:3200" }]);
  // Katalog usług (zlecenie wymaga usługi przy każdej pozycji).
  await page.goto("/agencja/uslugi");
  const starterBox = page.getByTestId("starter-catalog");
  if (await starterBox.isVisible()) {
    await starterBox.getByRole("button", { name: "Utwórz zaznaczone usługi" }).click();
  }
  await expect(page.getByTestId("service-list")).toBeVisible();
  await page.goto("/agencja");
  // Заголовка раздела сверху больше нет (решение 033) — проверяем сам экран.
  await expect(page.getByRole("link", { name: "Nowy klient" }).first()).toBeVisible();

  const client = `Studio ${info.project.name} ${Date.now() % 100000}`;
  await page.goto("/agencja/klienci/nowy");
  await page.getByLabel("Nazwa firmy").fill(client);
  await page.getByLabel("NIP").fill("123-456-78-90");
  await page.getByRole("button", { name: "Zapisz klienta" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(client);
  await expect(page.getByTestId("setup-checklist").getByRole("listitem")).toHaveCount(11);
  // Ручной шаг отмечается кликом, автоматический — нет.
  await page.getByRole("checkbox", { name: /Nazwa, kolor, logo/ }).click();
  await expect(page.getByRole("checkbox", { name: /Nazwa, kolor, logo/ })).toHaveAttribute(
    "aria-checked",
    "true",
  );

  await page.getByRole("link", { name: "Nowe zlecenie" }).click();
  await expect(page).toHaveURL(/zlecenia\/nowe\?klient=/);
  await page.getByLabel("Nazwa zlecenia").fill("Landing page");
  await page.getByLabel("Cena pozycji 1").fill("1100");
  // Прямые расходы строкой: логистика оплачивается партнёру и идёт ему, а не в 65 %.
  await page.getByRole("button", { name: "Dodaj koszt" }).click();
  await page.getByLabel("Za co").fill("Transport sprzętu");
  await page.getByLabel("Kwota (zł)").fill("100");
  await page.getByLabel("Budżet reklamowy klienta (zł)").fill("5000");
  const preview = page.getByTestId("split-preview");
  // Без часов работа видна как нераспределённая.
  await expect(preview).toContainText("Nierozdzielone");
  // Wykonawca wynika z usługi pozycji (bez osobnego bloku «kto wykonał»).
  await page.getByLabel("Usługa 1").click();
  await page.getByRole("option").nth(1).click();
  await expect(page.getByText(/Wykonawca:/)).toBeVisible();
  // База 1000 zł: 10 % sprzedaż + 65 % praca = 750 zł — видно до сохранения.
  await expect(preview).toContainText(/Ty dostaniesz: 750,00\s*zł/);
  await expect(preview).not.toContainText("Nierozdzielone");
  await page.getByLabel("Status").click();
  await page.getByRole("option", { name: "Opłacono" }).click();
  await page.screenshot({
    path: `tests/screenshots/${info.project.name}-agencja-zlecenie.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Zapisz zlecenie" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(client);
  await expect(page.getByTestId("client-orders")).toContainText("Landing page");
  await page.screenshot({
    path: `tests/screenshots/${info.project.name}-agencja-klient.png`,
    fullPage: true,
  });

  await page.goto("/dzisiaj");
  const split = page.getByTestId("agency-split");
  await expect(split).toContainText("E2E Tester");
  await expect(split).toContainText("Koszty zewnętrzne");
  await expect(page.getByText("Fundusz wspólny OWO Ads")).toBeVisible();
  await expect(page.getByText(/nie zgadza się/)).toHaveCount(0);
  await expect(page.getByTestId("agency-clients")).toContainText(client);

  // Ничего не вылезает за ширину экрана (телефон 390 px).
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.screenshot({
      path: `tests/screenshots/${info.project.name}-agencja-${scheme}.png`,
      fullPage: true,
    });
  }
});

test("CRM klienta: kreator bez cen, wszystkie moduły włączone", async ({ page }, info) => {
  await login(page);
  const agency = await agencyId();
  await page
    .context()
    .addCookies([{ name: "owo_org", value: agency, url: "http://localhost:3200" }]);
  const client = `Foto ${info.project.name} ${Date.now() % 100000}`;
  await page.goto("/agencja/klienci/nowy");
  await page.getByLabel("Nazwa firmy").fill(client);
  await page.getByRole("button", { name: "Zapisz klienta" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(client);

  // Kreator nie pokazuje cen ani modułów do wyboru.
  const wizard = page.getByTestId("crm-wizard");
  await expect(wizard.getByText(/zł/)).toHaveCount(0);
  await wizard.getByRole("button", { name: "Utwórz CRM" }).click();
  await expect(page.getByText("Kabinet CRM klienta jest podłączony.")).toBeVisible();
  await page.screenshot({
    path: `tests/screenshots/${info.project.name}-crm-klienta.png`,
    fullPage: true,
  });

  // W CRM klienta wszystkie moduły działają (Kalendarz bez blokady), nie ma strony abonamentu.
  await page.getByRole("button", { name: "Otwórz CRM klienta" }).click();
  await expect(page).toHaveURL(/\/dzisiaj/);
  await page.goto("/kalendarz");
  await expect(page.getByText("nie jest włączony")).toHaveCount(0);
  const res = await page.goto("/ustawienia/abonament");
  expect(res?.status()).toBe(404);
});

test("услуги: каталог с ответственными → услуга клиенту → заказ, 65 % ответственному", async ({
  page,
}, info) => {
  await login(page);
  await page
    .context()
    .addCookies([{ name: "owo_org", value: await agencyId(), url: "http://localhost:3200" }]);
  await page.goto("/agencja/uslugi");
  // Первый проход создаёт каталог; второй (mobile) видит уже готовый список.
  const starter = page.getByTestId("starter-catalog");
  if (await starter.isVisible()) {
    await starter.getByRole("button", { name: "Utwórz zaznaczone usługi" }).click();
  }
  await expect(page.getByTestId("service-list")).toBeVisible();

  const client = `Usługi ${info.project.name} ${Date.now() % 100000}`;
  await page.goto("/agencja/klienci/nowy");
  await page.getByLabel("Nazwa firmy").fill(client);
  await page.getByRole("button", { name: "Zapisz klienta" }).click();
  const panel = page.getByTestId("client-services");
  await panel.getByLabel("Wybierz usługę").click();
  // Список рисуется порталом в <body> (решение 033), поэтому ищем его на странице.
  await page.getByRole("option", { name: "Strony internetowe" }).click();
  await panel.getByRole("button", { name: "Przypisz" }).click();
  await expect(panel).toContainText("Strony internetowe");

  // Цены у услуги нет: сумма заказа договорная и вводится руками (решение владельца 12.11).
  await panel.getByRole("link", { name: "Utwórz zlecenie" }).click();
  await page.getByLabel("Cena pozycji 1").fill("3500");
  await expect(page.getByText(/Wykonawca:/)).toBeVisible();
  await expect(page.getByTestId("split-preview")).toContainText(/Ty dostaniesz: 2625,00\s*zł/);
  await page.screenshot({
    path: `tests/screenshots/${info.project.name}-usluga-zlecenie.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Zapisz zlecenie" }).click();
  await expect(page.getByTestId("client-orders")).toContainText("Strony internetowe");
});
