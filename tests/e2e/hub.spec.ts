import { expect, test } from "@playwright/test";
import { lastCode } from "./resend-stub";

/**
 * OWO Hub: вход по коду из письма (письмо ловит заглушка Resend из global-setup), профиль, выход.
 * У каждого проекта (desktop/mobile) свой адрес из HUB_EMAILS в playwright.config.ts.
 */
test("Hub: вход по коду, профиль с подписью, выход", async ({ page }, testInfo) => {
  const email = `${testInfo.project.name}.e2e@owoads.com`;
  const firstName = testInfo.project.name[0].toUpperCase() + testInfo.project.name.slice(1);
  const noOverflow = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await page.goto("/");
  await expect(page).toHaveURL(/\/logowanie$/);
  await noOverflow();

  // Чужой адрес: кода не будет.
  await page.getByLabel("Adres e-mail").fill("obcy@example.com");
  await page.getByRole("button", { name: "Wyślij kod" }).click();
  await expect(page.locator("#login-error")).toHaveText("Ten adres nie ma dostępu do OWO Hub.");

  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByRole("button", { name: "Wyślij kod" }).click();
  await expect(page.getByText(`Kod wysłaliśmy na ${email}`)).toBeVisible();

  await page.getByLabel("Kod z maila").fill("000000");
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page.locator("#login-error")).toContainText("Nieprawidłowy kod. Pozostało prób: 4.");

  await page.getByLabel("Kod z maila").fill(await lastCode(email));
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Cześć, ${firstName}`);
  await expect(page.getByText("Uzupełnij profil")).toBeVisible();
  await noOverflow();

  await page.getByRole("link", { name: "Uzupełnij" }).click();
  await expect(page).toHaveURL(/\/profil$/);
  await page.getByLabel("Nazwisko").fill("Testowy");
  await page.getByLabel("Stanowisko").fill(`Account Manager ${firstName}`);
  await page.getByLabel("Telefon").fill("500 100 200");
  // Подпись обновляется сразу, ещё до сохранения.
  await expect(page.getByText("+48 500 100 200")).toBeVisible();
  await page.getByRole("button", { name: "Zapisz" }).click();
  await expect(page.getByText("Zapisano")).toBeVisible();
  await expect(page.getByLabel("Telefon")).toHaveValue("+48 500 100 200");
  await noOverflow();

  await page.goto("/");
  await expect(page.getByText("Uzupełnij profil")).toHaveCount(0);
  await expect(page.getByText(`Account Manager ${firstName}`)).toBeVisible();

  await page.goto("/profil");
  await page.getByRole("button", { name: "Wyloguj się" }).click();
  await expect(page).toHaveURL(/\/logowanie$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/logowanie$/);
});
