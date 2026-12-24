import { expect, test, type Page } from "@playwright/test";
import pg from "pg";
import { seedMailDemo } from "../../lib/hub/poczta/demo";
import { seedReportDemo } from "../../lib/hub/raporty/demo";
import { lastCode } from "./resend-stub";

/** Poczta на примерных данных: ответ по шаблону, отложенная отправка, новое письмо, шаблоны. Наружу ничего не уходит. */
test.beforeAll(async () => {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  const tx = { query: (sql: string, params?: unknown[]) => client.query(sql, params) as never };
  await seedMailDemo(tx);
  await seedReportDemo(tx);
  await client.end();
});

const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test("Poczta: ответ, план, новое письмо, шаблон", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const mobile = testInfo.project.name === "mobile";
  const email = `${testInfo.project.name}.e2e@owoads.com`;
  await page.goto("/logowanie");
  await page.getByLabel("Adres e-mail").fill(email);
  await page.getByRole("button", { name: "Wyślij kod" }).click();
  await page.getByLabel("Kod z maila").waitFor();
  await page.getByLabel("Kod z maila").fill(await lastCode(email));
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/poczta");
  await noOverflow(page);
  await page.getByRole("link", { name: /pytanie o budżet/ }).click();
  const thread = page.getByRole("article");
  await expect(thread.getByText("nagranie rolki z eventu")).toBeVisible();
  await noOverflow(page);

  // Шаблон открывает редактор: имя подставлено, справа настоящее письмо.
  await page.getByRole("button", { name: /Odpowiedz jako/ }).click();
  await page.getByRole("button", { name: "Szablon", exact: true }).click();
  await page.getByRole("button", { name: /Odpowiedź na ofertę/ }).click();
  const editor = page.getByRole("dialog", { name: "Odpowiedź" });
  const body = editor.getByRole("textbox", { name: "Treść wiadomości" });
  await expect(body).toContainText("Cześć Marto,");
  await body.pressSequentially(` Test ${testInfo.project.name}`);
  if (mobile) await editor.getByRole("button", { name: "Podgląd" }).click();
  await expect(editor.frameLocator("iframe").getByText(`Pozdrawiam, Test ${testInfo.project.name}`)).toBeVisible();
  await expect(editor.frameLocator("iframe").getByText("ivan@owoads.com")).toBeVisible();
  await noOverflow(page);
  await editor.getByRole("button", { name: "Wyślij", exact: true }).click();
  await expect(page.getByText("To dane przykładowe, nic nie wyszło.")).toBeVisible();
  await expect(thread.getByText(`Pozdrawiam, Test ${testInfo.project.name}`)).toBeVisible();

  // Отложить и вернуть в черновики.
  await page.getByRole("button", { name: /Odpowiedz jako/ }).click();
  await thread.getByRole("textbox", { name: "Treść wiadomości" }).pressSequentially("Jeszcze jedno");
  await thread.getByRole("button", { name: "Wyślij później" }).click();
  await page.getByRole("button", { name: "Jutro o 8:00" }).click();
  await thread.getByRole("button", { name: "Cofnij do szkicu" }).click();
  await expect(thread.getByRole("textbox", { name: "Treść wiadomości" })).toHaveText("Jeszcze jedno");
  await thread.getByRole("button", { name: "Usuń szkic" }).click();
  await expect(page.getByRole("button", { name: /Odpowiedz jako/ })).toBeVisible();

  // Новое письмо: без адресата не уйдёт, с пустыми полями тоже.
  await page.goto("/poczta");
  await page.getByRole("button", { name: "Napisz" }).filter({ visible: true }).click();
  const letter = page.getByRole("dialog", { name: "Nowa wiadomość" });
  await letter.getByRole("textbox", { name: "Treść wiadomości" }).pressSequentially("Dzień dobry");
  await letter.getByRole("button", { name: "Wyślij", exact: true }).click();
  await expect(letter.getByRole("alert")).toHaveText("Dodaj adresata.");
  // Подсказка из контактов клиентов.
  await letter.getByRole("combobox", { name: "Do" }).fill("lila");
  await letter.getByRole("option", { name: /Anna Lis/ }).click();
  await expect(letter.getByRole("combobox", { name: "Do" })).toHaveValue("Anna Lis <anna@lila.example>");
  await letter.getByLabel("Temat").fill(`Nowy temat ${testInfo.project.name}`);
  await letter.getByRole("button", { name: "Zamknij" }).click();
  await expect(page.getByText("Zapisano w szkicach")).toBeVisible();
  await page.goto("/poczta?f=szkice");
  await page.getByRole("link", { name: new RegExp(`Nowy temat ${testInfo.project.name}`) }).click();
  await expect(thread.getByRole("textbox", { name: "Temat" })).toHaveValue(`Nowy temat ${testInfo.project.name}`);

  // Свой шаблон.
  await page.goto("/poczta/szablony");
  await noOverflow(page);
  await page.getByRole("button", { name: "Nowy szablon" }).click();
  await page.getByLabel("Nazwa").fill(`Szablon ${testInfo.project.name}`);
  await page.getByRole("button", { name: "Zapisz" }).click();
  await expect(page.getByRole("button", { name: new RegExp(`Szablon ${testInfo.project.name}`) })).toBeVisible();

  // Подключение ящиков: без настроек сервера честно сказано, что нужно, и на сайт Zoho никто не уходит.
  await page.goto("/poczta/skrzynki");
  await expect(page.getByRole("heading", { name: "Połączone skrzynki" })).toBeVisible();
  await expect(page.getByText("ivan@owoads.com")).toBeVisible();
  await noOverflow(page);
  await page.goto("/poczta/zoho/start");
  await expect(page).toHaveURL(/skrzynki\?zoho=notconfigured$/);
  await page.goto("/poczta/zoho/callback?code=x&state=y");
  await expect(page).toHaveURL(/skrzynki\?zoho=state$/);
  await expect(page.locator("select, input[type=date], input[type=datetime-local]")).toHaveCount(0);
  if (mobile) {
    await page.getByRole("button", { name: /^Foldery/ }).click();
    await page.getByRole("option", { name: "Raporty" }).click();
    await expect(page).toHaveURL(/f=raporty$/);
  } else await page.goto("/poczta?f=raporty");
  // Рапорты: слева клиенты, справа таймлайн по месяцам с пропуском.
  await page.getByRole("list", { name: "Klienci z raportami" }).getByRole("link", { name: /^Agent w Kapeluszu/ }).click();
  const timeline = page.getByRole("article", { name: "Agent w Kapeluszu" });
  await expect(timeline.getByText("Nie wysłano")).toHaveCount(1);
  await timeline.getByRole("link", { name: /Raport tygodniowy/ }).first().click();
  await expect(timeline.getByText(/Wydatki łącznie/)).toBeVisible();
  await expect(timeline.getByRole("link", { name: /google-ads\.pdf/ })).toBeVisible();
  await noOverflow(page);

  // Свой рапорт: данные из источников, слово от нас, предпросмотр, отправка с подтверждением. Каждый проект берёт свою неделю.
  await page.goto("/poczta?f=raporty");
  await page.getByRole("link", { name: "Przygotuj raport" }).click();
  await expect(page.getByRole("button", { name: "Późniejszy okres" })).toBeDisabled();
  if (mobile) await page.getByRole("button", { name: "Wcześniejszy okres" }).click();
  if (mobile) await expect(page.getByRole("button", { name: "Późniejszy okres" })).toBeEnabled();
  await page.getByRole("list", { name: "Klienci" }).getByRole("link", { name: /^Barowo/ }).click();
  const report = page.getByRole("article", { name: "Barowo" });
  const preview = report.frameLocator("iframe");
  await report.getByLabel("Zasięg organiczny").fill("12 400");
  await report.getByLabel("Kilka słów od Ciebie").fill(`Notatka ${testInfo.project.name}`);
  await report.getByLabel("Nowi klienci").click();
  await expect(preview.getByText(`Notatka ${testInfo.project.name}`)).toBeVisible();
  await expect(preview.getByText(/^12\s400$/)).toBeVisible();
  await expect(report.getByRole("checkbox", { name: "Wysyłaj co poniedziałek o 8:00" })).not.toBeChecked();
  const href = await report.getByRole("link", { name: "Otwórz meta-ads.pdf" }).getAttribute("href");
  const file = await page.request.get(href!);
  expect(file.headers()["content-type"]).toBe("application/pdf");
  expect((await file.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await noOverflow(page);
  await report.getByRole("button", { name: "Wyślij", exact: true }).click();
  const confirm = page.getByRole("dialog", { name: "Wysłać raport?" });
  await expect(confirm.getByText("marta@barowo.example")).toBeVisible();
  await confirm.getByRole("button", { name: "Wyślij", exact: true }).click();
  await expect(page.getByText("To dane przykładowe, nic nie wyszło.")).toBeVisible();
  await report.getByRole("link", { name: "Zobacz w Raportach" }).click();
  await expect(page.getByRole("article", { name: "Barowo" }).getByText(/Wydatki na reklamę/)).toBeVisible();
});
