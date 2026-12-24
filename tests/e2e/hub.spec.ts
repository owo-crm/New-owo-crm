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

  // Клиент: добавить, закрыть этап, вернуть, ссылка и контакт, найти в списке.
  const client = `Żółta Łódź ${firstName}`;
  await page.getByRole("link", { name: "Klienci", exact: true }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Klienci");
  await page.getByRole("button", { name: "Dodaj klienta" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Dodaj" }).click();
  await expect(dialog.getByText("Uzupełnij to pole.")).toBeVisible();
  await dialog.getByLabel("Nazwa").fill(client);
  // Свой список внутри окна: Esc закрывает только его, выбор попадает в форму.
  const stage = dialog.getByRole("button", { name: /^Co teraz robimy/ });
  await stage.click();
  await expect(page.getByRole("listbox", { name: "Co teraz robimy" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(dialog).toBeVisible();
  // Нажатие мимо тоже: окно под списком остаётся.
  const pressOutside = (x: number, y: number) =>
    testInfo.project.use.hasTouch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
  await stage.click();
  await expect(page.getByRole("listbox", { name: "Co teraz robimy" })).toBeFocused();
  await pressOutside(5, 5);
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await page.waitForTimeout(400);
  await expect(dialog).toBeVisible();
  await stage.click();
  await expect(page.getByRole("listbox", { name: "Co teraz robimy" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(stage).toHaveAccessibleName("Co teraz robimy: Oferta");
  await dialog.getByRole("button", { name: "Dodaj" }).click();
  await expect(page).toHaveURL(/\/klienci\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(client);

  await page.getByRole("button", { name: "Zrobione: Wysłać ofertę" }).click();
  await expect(page.getByRole("button", { name: "Zrobione: Dostać akceptację oferty" })).toBeVisible();
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(page.getByRole("button", { name: "Zrobione: Wysłać ofertę" })).toBeVisible();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByText("Reklama działa od dziś")).toBeVisible();

  await page.getByRole("button", { name: "Dodaj linki" }).click();
  await dialog.getByLabel("Strona").fill("nie link");
  await dialog.getByRole("button", { name: "Zapisz" }).click();
  await expect(dialog.getByText("To nie wygląda na link.")).toBeVisible();
  await dialog.getByLabel("Strona").fill("example.com/start");
  await dialog.getByRole("button", { name: "Zapisz" }).click();
  await expect(page.getByRole("link", { name: "Strona example.com" })).toHaveAttribute("href", "https://example.com/start");
  await page.getByRole("button", { name: "Dodaj kontakt" }).click();
  await dialog.getByLabel("Imię i nazwisko").fill("Ola Mach");
  await dialog.getByLabel("Telefon").fill("500100200");
  await dialog.getByRole("button", { name: "Zapisz" }).click();
  await expect(page.getByRole("link", { name: "Zadzwoń: Ola Mach" })).toHaveAttribute("href", "tel:+48500100200");
  await noOverflow();

  // Реклама клиента: без ключей на сервере видно, чего не хватает, и куда идти.
  await page.getByRole("button", { name: "Przypisz konto" }).click();
  await dialog.getByRole("link", { name: "Otwórz Połączenia" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Połączenia");
  await expect(page.getByText("Niepołączone")).toHaveCount(2);
  await noOverflow();

  await page.goto("/klienci");
  await page.getByRole("searchbox").fill("zolta lodz " + firstName);
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
  const card = page.getByRole("link", { name: client, exact: true });
  await expect(card).toBeVisible();
  await noOverflow();
  const stages = page.getByRole("button", { name: /^Etap:/ });
  if (await stages.isVisible()) {
    // Телефон: нажатие на затемнение не открывает карточку под ним, следующее нажатие работает.
    await stages.click();
    await expect(page.getByRole("listbox", { name: "Etap" })).toBeFocused();
    const box = (await card.boundingBox())!;
    await pressOutside(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await page.waitForTimeout(400);
    await expect(page).toHaveURL(/\/klienci$/);
    await card.click();
    await expect(page).toHaveURL(/\/klienci\/[0-9a-f-]{36}$/);
  }

  // Тема: переключается сразу и остаётся после перезагрузки.
  await page.goto("/profil");
  await page.getByRole("button", { name: "Jasny" }).click();
  await page.getByRole("button", { name: "Sage" }).click();
  await page.reload();
  await expect(page.locator(".hub")).toHaveAttribute("data-theme", "light");
  await expect(page.locator(".hub")).toHaveAttribute("data-palette", "sage");
  await page.getByRole("button", { name: "Wyloguj się" }).click();
  await expect(page).toHaveURL(/\/logowanie$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/logowanie$/);
});
