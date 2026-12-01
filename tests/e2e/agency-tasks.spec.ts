import { expect, test, type Page } from "@playwright/test";
import pg from "pg";

/** Kabinet agencji: karta «Droga», zadania z wykonawcą, przycisk «+», kalendarz-lista, etapy. */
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
      "insert into public.leads (organization_id, client_name, phone_e164, stage_key) values ($1,'Auto-Serwis Tasks','+48600100999','new') returning id",
      [org],
    );
    await c.query("update public.leads set stage_key='contacted' where id=$1", [r.rows[0].id]);
    return r.rows[0].id as string;
  });
});

test("karta klienta: etap z zadaniami, bramka wymaganych, nowe zadanie z «+»", async ({
  page,
}, info) => {
  await login(page);
  await page.goto(`/leady/${leadId}`);
  const journey = page.getByRole("region", { name: "Droga klienta" });
  await expect(journey.getByRole("heading", { name: "Kontakt" })).toBeVisible();
  // Bez duplikatów: «Szybkie działania», pole notatki i bloki wydarzenia/umowy zniknęły.
  await expect(page.getByRole("heading", { name: "Szybkie działania" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Wydarzenie" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Dodaj notatkę" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Telefon" })).toBeVisible();
  await expect(journey.getByRole("checkbox", { name: "Zadzwonić do klienta" })).toBeVisible();
  // Wymagane zadanie blokuje zwykłe przejście.
  await expect(journey.getByText(/brakuje wymaganych zadań: 1/)).toBeVisible();
  await expect(journey.getByRole("button", { name: /Przejdź: Spotkanie/ })).toHaveCount(0);
  await page.screenshot({
    path: `tests/screenshots/agency-journey-${info.project.name}.png`,
    fullPage: true,
  });

  // «+» → Zapisz rozmowę (bez czasu trwania) zamyka zadanie z automatyką.
  await page.getByRole("button", { name: "Dodaj do klienta" }).click();
  await page.getByRole("menuitem", { name: "Zapisz rozmowę" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Czas trwania")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Zapisz" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(journey.getByRole("checkbox", { name: "Zadzwonić do klienta" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(journey.getByRole("button", { name: /Przejdź: Spotkanie/ })).toBeVisible();

  // Nowe zadanie z wykonawcą i terminem.
  await page.getByRole("button", { name: "Dodaj do klienta" }).click();
  await page.getByRole("menuitem", { name: "Zadanie" }).click();
  await page.getByRole("dialog").getByLabel("Nazwa zadania").fill("Sprawdzić stronę klienta");
  await page.getByRole("dialog").getByRole("button", { name: "Zapisz" }).click();
  await expect(journey.getByText("Sprawdzić stronę klienta")).toBeVisible();

  // Przejście na kolejny etap tworzy zadania z szablonu.
  await journey.getByRole("button", { name: /Przejdź: Spotkanie/ }).click();
  await expect(journey.getByRole("heading", { name: "Spotkanie" })).toBeVisible();
  await expect(journey.getByRole("checkbox", { name: "Przeprowadzić spotkanie" })).toBeVisible();
});

test("kalendarz agencji to lista zadań z terminami", async ({ page }, info) => {
  await login(page);
  await page.goto("/kalendarz");
  await expect(page.getByText("Przeprowadzić spotkanie")).toBeVisible();
  await expect(page.getByRole("link", { name: "Auto-Serwis Tasks" }).first()).toBeVisible();
  await page.screenshot({
    path: `tests/screenshots/agency-calendar-${info.project.name}.png`,
    fullPage: true,
  });
  // Zadanie można odhaczyć z listy.
  await page.getByRole("checkbox", { name: "Przeprowadzić spotkanie" }).click();
  await expect(page.getByText("Przeprowadzić spotkanie")).toHaveCount(0);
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
    path: `tests/screenshots/agency-config-${info.project.name}.png`,
    fullPage: true,
  });
});
