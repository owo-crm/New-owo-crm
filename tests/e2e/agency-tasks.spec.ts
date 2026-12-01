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
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Auto-Serwis Tasks");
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

  // Własny termin (liczba dni) i usunięcie zadania.
  const extra = spine
    .getByRole("listitem")
    .filter({ has: page.getByRole("checkbox", { name: "Sprawdzić stronę klienta" }) })
    .last();
  await extra.getByRole("button", { name: "Termin" }).click();
  await page.getByRole("option", { name: /Inna data lub liczba dni/ }).click();
  await page.getByLabel("Za ile dni").fill("14");
  await page.getByRole("button", { name: "Ustaw za podaną liczbę dni" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await extra.getByRole("button", { name: "Usuń zadanie" }).click();
  await extra.getByRole("button", { name: "Usunąć?" }).click();
  await expect(spine.getByText("Sprawdzić stronę klienta")).toHaveCount(0);

  // Przejście dalej tworzy zadania z szablonu.
  await spine.getByRole("button", { name: /Przejdź: Spotkanie/ }).click();
  await expect(spine.getByRole("heading", { name: "Spotkanie" })).toBeVisible();
  await expect(spine.getByRole("checkbox", { name: "Przeprowadzić spotkanie" })).toBeVisible();
});

test("Kalendarz to lista zadań z terminami (bez osobnej zakładki Zadania)", async ({
  page,
}, info) => {
  await login(page);
  await expect(page.getByRole("link", { name: "Zadania", exact: true })).toHaveCount(0);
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

test("lead → klient, ustawienia, usuwanie; Poczta pokazuje lead bez korespondencji", async ({
  page,
}, info) => {
  const tag = `${info.project.name}${Date.now() % 100000}`;
  const id = await db(async (c) => {
    const org = (await c.query("select id from public.organizations where slug='owo-ads-e2e'"))
      .rows[0].id;
    return (
      await c.query(
        "insert into public.leads (organization_id, client_name, phone_e164, email, stage_key) values ($1,$2,'+48600100111',$3,'new') returning id",
        [org, `Do usunięcia ${tag}`, `del-${tag}@example.com`],
      )
    ).rows[0].id as string;
  });
  await login(page);
  // Poczta: lead jest na liście od razu, choć nikt nic nie napisał.
  await page.goto("/poczta");
  await expect(page.getByText(`Do usunięcia ${tag}`).first()).toBeVisible();
  await page.goto(`/leady/${id}`);
  await expect(page.getByText("Lead", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Ustawienia" }).click();
  await expect(page.getByRole("dialog").getByText("Usługi")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.click(5, 5);
  await page.getByRole("button", { name: "Przekształć w klienta" }).click();
  await expect(page.getByText(/Klient od/).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Ustawienia klienta" })).toBeVisible();
  // Klient bez zleceń usuwa się razem z leadem.
  await page.getByRole("button", { name: "Usuń", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Usuń", exact: true }).click();
  await expect(page).toHaveURL(/\/leady$/);
  await expect(page.getByText(`Do usunięcia ${tag}`)).toHaveCount(0);
});

test("Zlecenia: lista otwiera się, zlecenie z kilkoma usługami i wysyłka podsumowania", async ({
  page,
}, info) => {
  await login(page);
  const res = await page.goto("/agencja/zlecenia");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zlecenia");
  const client = `Multi ${info.project.name} ${Date.now() % 100000}`;
  await page.goto("/agencja/uslugi");
  const starterBox = page.getByTestId("starter-catalog");
  if (await starterBox.isVisible())
    await starterBox.getByRole("button", { name: "Utwórz zaznaczone usługi" }).click();
  await expect(page.getByTestId("service-list")).toBeVisible();
  await page.goto("/agencja/klienci/nowy");
  await page.getByLabel("Nazwa firmy").fill(client);
  await page.getByRole("button", { name: "Zapisz klienta" }).click();
  await page.getByRole("link", { name: "Nowe zlecenie" }).first().click();
  await page.getByLabel("Cena pozycji 1").fill("1000");
  await page.getByLabel("Nazwa pozycji 1").fill("Pozycjonowanie");
  await page.getByRole("button", { name: "Dodaj usługę" }).click();
  await page.getByLabel("Nazwa pozycji 2").fill("Logo");
  await page.getByLabel("Cena pozycji 2").fill("500");
  await expect(page.getByTestId("order-total")).toContainText(/1500,00\s*zł/);
  const orderName = `Pakiet ${info.project.name} ${Date.now() % 100000}`;
  await page.getByLabel("Nazwa zlecenia").fill(orderName);
  // Każda pozycja ma usługę, a usługa — swojego wykonawcę.
  await page.getByLabel("Usługa 1").click();
  await page.getByRole("option").nth(1).click();
  await page.getByLabel("Usługa 2").click();
  await page.getByRole("option").nth(2).click();
  await expect(page.getByText(/Wykonawca:/).first()).toBeVisible();
  await expect(page.getByText("Kto wykonał pracę")).toHaveCount(0);
  await page.getByRole("button", { name: "Zapisz zlecenie" }).click();
  await expect(page.getByTestId("client-orders")).toContainText(orderName);
  await page.goto("/agencja/zlecenia");
  await expect(page.getByText(orderName)).toBeVisible();
  await expect(
    page.getByRole("link", { name: new RegExp(orderName) }).getByText(/2 usług/),
  ).toBeVisible();
  await page.getByRole("link", { name: new RegExp(orderName) }).click();
  await expect(page.getByLabel("Nazwa pozycji 2")).toHaveValue("Logo");
  await page.getByRole("button", { name: "Wyślij klientowi" }).click();
  await expect(page.getByLabel("Treść")).toHaveValue(/Pozycjonowanie — 1000,00\s*zł/);
  await expect(page.getByLabel("Treść")).toHaveValue(/Razem netto: 1500,00\s*zł/);
  await page.screenshot({
    path: `tests/screenshots/cabinet-zlecenie-${info.project.name}.png`,
    fullPage: true,
  });
});
