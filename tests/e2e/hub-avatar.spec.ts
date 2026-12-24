import { expect, test, type Locator, type Page } from "@playwright/test";
import { lastCode } from "./resend-stub";

/** OWO Hub, фото партнёра: загрузка в профиле, показ в доке, «Dziś» и задачах, удаление. */
async function signIn(page: Page, email: string) {
  await page.goto("/logowanie");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByRole("button", { name: "Wyślij kod" }).click();
  await expect(page.getByText(`Kod wysłaliśmy na ${email}`)).toBeVisible();
  await page.getByLabel("Kod z maila").fill(await lastCode(email));
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("Hub: zdjęcie w profilu widać w zadaniach", async ({ page }, testInfo) => {
  const project = testInfo.project.name;
  await signIn(page, `${project}.e2e@owoads.com`);
  // Картинка не просто есть в разметке, а загрузилась.
  const loaded = (photo: Locator) =>
    expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(256);

  await page.goto("/profil");
  const picker = page.getByRole("group", { name: "Zdjęcie" });
  const file = picker.locator('input[type="file"]');
  await file.setInputFiles({ name: "notatka.png", mimeType: "image/png", buffer: Buffer.from("to nie jest obraz") });
  await expect(picker.getByRole("alert")).toContainText("Nie udało się odczytać tego pliku");
  await expect(picker.locator("img")).toHaveCount(0);

  await file.setInputFiles("public/crm-icon-512.png");
  await expect(picker.getByRole("button", { name: "Zmień" })).toBeVisible();
  await loaded(picker.locator("img"));
  await loaded(page.getByRole("link", { name: "Profil" }).filter({ visible: true }).locator(".hub-av img"));
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await page.goto("/");
  await loaded(page.getByRole("region", { name: "Zespół" }).getByRole("listitem").filter({ has: page.getByText("Ty", { exact: true }) }).locator(".hub-av img"));

  const title = `Zdjęcie ${project}`;
  await page.goto("/zadania");
  await page.getByRole("textbox", { name: "Nowe zadanie" }).fill(title);
  await page.getByRole("button", { name: "Dodaj", exact: true }).click();
  await loaded(page.locator(".zd-row").filter({ hasText: title }).locator(".hub-av img"));

  // Без входа фото не отдаётся.
  const src = await page.locator(".zd-row .hub-av img").first().getAttribute("src");
  const guest = await page.context().browser()!.newContext();
  expect((await guest.request.get(new URL(src!, page.url()).href)).status()).toBe(401);
  await guest.close();

  await page.goto("/profil");
  await picker.getByRole("button", { name: "Usuń" }).click();
  await expect(picker.getByRole("button", { name: "Dodaj zdjęcie" })).toBeVisible();
  await expect(page.locator(".hub-av img")).toHaveCount(0);
});
