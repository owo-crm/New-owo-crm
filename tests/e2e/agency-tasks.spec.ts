import { expect, test, type Page } from "@playwright/test";
import pg from "pg";

/** Kabinet agencji (nowy interfejs): karta klienta, zadania, «+», Zadania/Kalendarz, etapy. */
test.describe.configure({ mode: "serial" });

async function db<T>(fn: (c: pg.Client) => Promise<T>) {
  const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  try {
    return await fn(c);
  } finally {
    await c.end();
  }
}

async function login(page: Page) {
  await page.goto("/logowanie");
  await page.getByLabel("Login lub e-mail").fill("e2e@owo.test");
  await page.getByLabel("Hasło").fill("e2e-haslo-123");
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/dzisiaj/);
  const org = await db(
    async (c) =>
      (await c.query("select id from public.organizations where slug='owo-ads-e2e'")).rows[0].id,
  );
  await page.context().addCookies([{ name: "owo_org", value: org, url: "http://localhost:3200" }]);
}

let leadId = "";
test.beforeAll(async () => {
  leadId = await db(async (c) => {
    const org = (await c.query("select id from public.organizations where slug='owo-ads-e2e'"))
      .rows[0].id;
    const r = await c.query(
      "insert into public.leads (organization_id, client_name, phone_e164, email, stage_key) values ($1,'Auto-Serwis Tasks','+48600100999','serwis@example.com','new') returning id",
      [org],
    );
    await c.query("update public.leads set stage_key='contacted' where id=$1", [r.rows[0].id]);
    return r.rows[0].id as string;
  });
});

test("pulpit i menu nowego interfejsu", async ({ page }, info) => {
  await login(page);
  await page.goto("/dzisiaj");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Dzień dobry");
  await expect(page.getByRole("link", { name: "Zadania" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Do zrobienia teraz" })).toBeVisible();
  await page.screenshot({
    path: `tests/screenshots/cabinet-pulpit-${info.project.name}.png`,
    fullPage: true,
  });
});

test("karta klienta: oś etapów, zadania, bramka, podzadania i komentarze, «+»", async ({
  page,
}, info) => {
  await login(page);
  await page.goto(`/leady/${leadId}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Auto-Serwis Tasks");
  // Bez starych bloków Barowo.
  for (const h of ["Szybkie działania", "Wydarzenie", "Dane do umowy"])
    await expect(page.getByRole("heading", { name: h, exact: true })).toHaveCount(0);
  const spine = page.getByRole("list", { name: "Droga klienta" });
  await expect(spine.getByRole("heading", { name: "Kontakt" })).toBeVisible();
  await expect(spine.getByText(/do przejścia dalej: 1 wymaganych/)).toBeVisible();
  await expect(spine.getByRole("button", { name: /Przejdź: Spotkanie/ })).toBeDisabled();
  await page.screenshot({
    path: `tests/screenshots/cabinet-lead-${info.project.name}.png`,
    fullPage: true,
  });

  // Podzadanie i komentarz — rozwijanie zadania.
  const row = spine
    .getByRole("listitem")
    .filter({ has: page.getByRole("checkbox", { name: "Wysłać wiadomość po rozmowie" }) })
    .first();
  await row.getByRole("button", { name: "Rozwiń" }).first().click();
  await row.getByLabel("Dodaj podzadanie").first().fill("Przygotować szablon wiadomości");
  await row.getByRole("button", { name: "Dodaj podzadanie" }).click();
  await expect(row.getByText("Przygotować szablon wiadomości")).toBeVisible();
  await row.getByPlaceholder("Napisz komentarz…").fill("Zaczynam jutro rano");
  await row.getByRole("button", { name: "Wyślij" }).click();
  await expect(row.getByText("Zaczynam jutro rano")).toBeVisible();
  await row.getByRole("button", { name: "Zwiń" }).first().click();
  await expect(row.getByText("Zaczynam jutro rano")).toHaveCount(0);

  // Rozmowa z «+» (bez czasu trwania) zamyka zadanie z automatyką.
  await page.getByRole("button", { name: "Dodaj do klienta" }).click();
  await page.getByRole("menuitem", { name: "Zapisz rozmowę" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Czas trwania")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Zapisz" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(spine.getByRole("checkbox", { name: "Zadzwonić do klienta" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(spine.getByRole("button", { name: /Przejdź: Spotkanie/ })).toBeEnabled();

  // Nowe zadanie przyciskiem w karcie.
  await spine.getByRole("button", { name: "Dodaj zadanie" }).click();
  await page.getByRole("dialog").getByLabel("Nazwa zadania").fill("Sprawdzić stronę klienta");
  await page.getByRole("dialog").getByRole("button", { name: "Zapisz" }).click();
  await expect(spine.getByText("Sprawdzić stronę klienta")).toBeVisible();

  // Przejście dalej tworzy zadania z szablonu.
  await spine.getByRole("button", { name: /Przejdź: Spotkanie/ }).click();
  await expect(spine.getByRole("heading", { name: "Spotkanie" })).toBeVisible();
  await expect(spine.getByRole("checkbox", { name: "Przeprowadzić spotkanie" })).toBeVisible();
});

test("Zadania i Kalendarz to listy zadań", async ({ page }, info) => {
  await login(page);
  await page.goto("/zadania");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zadania zespołu");
  await expect(page.getByText("Przeprowadzić spotkanie").first()).toBeVisible();
  await page.screenshot({
    path: `tests/screenshots/cabinet-zadania-${info.project.name}.png`,
    fullPage: true,
  });
  await page.goto("/kalendarz");
  await expect(page.getByText("Przeprowadzić spotkanie").first()).toBeVisible();
  await page.screenshot({
    path: `tests/screenshots/cabinet-kalendarz-${info.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole("checkbox", { name: "Przeprowadzić spotkanie" }).first().click();
});

test("Leady i Klienci w nowym wyglądzie", async ({ page }, info) => {
  await login(page);
  await page.goto("/leady");
  await expect(page.getByRole("link", { name: /Auto-Serwis Tasks/ }).first()).toBeVisible();
  await page.screenshot({
    path: `tests/screenshots/cabinet-leady-${info.project.name}.png`,
    fullPage: true,
  });
  await page.goto("/agencja/klienci");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Klienci");
  await page.screenshot({
    path: `tests/screenshots/cabinet-klienci-${info.project.name}.png`,
    fullPage: true,
  });
});

test("konfiguracja etapów: nowy etap i nowe zadanie szablonowe", async ({ page }, info) => {
  await login(page);
  await page.goto("/ustawienia/etapy");
  await page.getByLabel("Nowy etap").fill("Wdrożenie");
  await page.getByRole("button", { name: "Dodaj etap" }).click();
  await expect(page.getByRole("button", { name: "Wdrożenie" })).toBeVisible();
  await page.getByRole("button", { name: "Wdrożenie" }).click();
  await page.getByRole("button", { name: "Dodaj zadanie" }).click();
  await expect(page.getByLabel("Nazwa zadania").first()).toHaveValue("Nowe zadanie");
  await page.screenshot({
    path: `tests/screenshots/cabinet-config-${info.project.name}.png`,
    fullPage: true,
  });
});
