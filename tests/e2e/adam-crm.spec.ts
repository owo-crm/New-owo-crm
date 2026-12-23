import { expect, test } from "@playwright/test";

/** CRM Адама после удаления старой CRM: заявка с сайта Адама → его CRM; owocrm.com: Hub, /ads, /adam. */
const KEY = "00000000-0000-4000-8000-000000000e2e";
// Każde zgłoszenie z innego IP: limit 10/h na IP działa naprawdę i nie blokuje testów.
const ip = () => ({
  "x-real-ip": `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`,
});

test("заявка с сайта → вход в CRM Адама → заявка в списке", async ({ page, request }, info) => {
  const name = `Anna ${info.project.name} ${Date.now()}`;
  const res = await request.post(`/api/intake/${KEY}`, {
    // Свой номер на каждый прогон: одинаковый телефон склеивается с прошлой заявкой (антидубли).
    data: { name, phone: `5${String(Date.now()).slice(-8)}`, consent: true },
    headers: ip(),
  });
  expect(res.status()).toBe(200);

  await page.goto("/crm/logowanie");
  await page.getByLabel("Login").fill("admin");
  await page.getByLabel("Hasło").fill("zle-haslo");
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page.getByText("Nieprawidłowe hasło.")).toBeVisible();
  await page.getByLabel("Hasło").fill("e2e-haslo-123");
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/crm$/);

  await page.goto("/crm/leady");
  await expect(page.getByText(name).first()).toBeVisible();
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("owocrm.com: главная = OWO Hub (без входа → /logowanie), /ads открыт, старый /adam — на домен Адама", async ({ request }) => {
  const home = await request.get("/", { maxRedirects: 0 });
  expect(home.headers()["location"]).toContain("/logowanie");
  const ads = await request.get("/ads");
  expect(ads.status()).toBe(200);
  const adam = await request.get("/adam/poradnik", { maxRedirects: 0 });
  expect(adam.status()).toBe(308);
  expect(adam.headers()["location"]).toBe("https://agentwkapeluszu.pl/poradnik");
});
