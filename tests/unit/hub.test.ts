import { describe, expect, it, vi } from "vitest";
import { DEFAULT_HUB_EMAILS, canSignIn, firstNameFromEmail, hubEmails } from "@/lib/hub/access";
import { formatPhone, hubAvatarUrl, initials, missingFields, normalizePhone, profileSchema } from "@/lib/hub/profile";
import { codeEmail, mailConfig, sendLoginCode } from "@/lib/hub/mail";
import { signatureHtml } from "@/lib/hub/signature";

describe("hub: доступ", () => {
  it("по умолчанию три ящика @owoads.com, иначе список из HUB_EMAILS", () => {
    expect(hubEmails(undefined)).toEqual(DEFAULT_HUB_EMAILS);
    expect(hubEmails("  ")).toEqual(DEFAULT_HUB_EMAILS);
    expect(hubEmails("A@x.pl, b@y.pl;c@z.pl")).toEqual(["a@x.pl", "b@y.pl", "c@z.pl"]);
  });
  it("регистр и пробелы не мешают, чужой адрес не пускает", () => {
    expect(canSignIn(" Ivan@OWOads.com ", DEFAULT_HUB_EMAILS)).toBe(true);
    expect(canSignIn("ivan@owoads.pl", DEFAULT_HUB_EMAILS)).toBe(false);
  });
  it("имя по умолчанию из адреса", () => {
    expect(firstNameFromEmail("ivan.tarasiuk@owoads.com")).toBe("Ivan");
    expect(firstNameFromEmail("nikon@owoads.com")).toBe("Nikon");
    expect(firstNameFromEmail("123@owoads.com")).toBe("");
  });
});

describe("hub: профиль", () => {
  it.each([
    ["500 100 200", "+48500100200"],
    ["0048 500-100-200", "+48500100200"],
    ["+48 (500) 100 200", "+48500100200"],
    ["+380 67 123 4567", "+380671234567"],
    ["", ""],
  ])("телефон %s → %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });
  it("польский номер показывается группами", () => {
    expect(formatPhone("+48500100200")).toBe("+48 500 100 200");
    expect(formatPhone("+380671234567")).toBe("+380671234567");
  });
  it("схема: имя обязательно, телефон проверяется", () => {
    expect(profileSchema.safeParse({ firstName: " ", lastName: "", title: "", phone: "" }).success).toBe(false);
    expect(profileSchema.safeParse({ firstName: "Ivan", lastName: "", title: "", phone: "12" }).success).toBe(false);
    expect(profileSchema.parse({ firstName: " Ivan ", lastName: "Tarasiuk", title: "CEO", phone: "500100200" })).toEqual({
      firstName: "Ivan",
      lastName: "Tarasiuk",
      title: "CEO",
      phone: "+48500100200",
    });
  });
  it("инициалы и недостающие поля", () => {
    const p = { userId: "u", email: "nikon@owoads.com", firstName: "Nikon", lastName: "", title: "", phone: "", avatarVersion: null };
    expect(hubAvatarUrl(p)).toBeNull();
    expect(hubAvatarUrl({ ...p, avatarVersion: 5 })).toBe("/profil/awatar/u?v=5");
    expect(initials(p)).toBe("N");
    expect(initials({ ...p, lastName: "Kowalski" })).toBe("NK");
    expect(missingFields(p)).toEqual(["lastName", "title", "phone"]);
  });
});

describe("hub: письмо с кодом", () => {
  it("код в теме и тексте, без лишних данных", () => {
    const mail = codeEmail("123456");
    expect(mail.subject).toBe("Kod do OWO Hub: 123 456");
    expect(mail.text).toContain("123 456");
    expect(mail.html).toContain("123 456");
  });
  it("без ключа: в разработке код в консоль, в продакшене ошибка, письмо не уходит", async () => {
    const fetchMock = vi.fn();
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    expect(await sendLoginCode("a@owoads.com", "123456", mailConfig({}), fetchMock)).toEqual({ status: "logged" });
    expect(await sendLoginCode("a@owoads.com", "123456", mailConfig({ NODE_ENV: "production" }), fetchMock)).toEqual({
      status: "not_configured",
    });
    expect(fetchMock).not.toHaveBeenCalled();
    info.mockRestore();
  });
  it("с ключом: один запрос в Resend на нужный адрес", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "x" }), { status: 200 }));
    const config = mailConfig({ RESEND_API_KEY: "test", NOTIFICATION_EMAIL_FROM: "OWO <hub@owocrm.com>", RESEND_API_URL: "http://stub/" });
    expect(await sendLoginCode("ivan@owoads.com", "123456", config, fetchMock)).toEqual({ status: "sent" });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://stub/emails");
    expect(JSON.parse(String(init.body))).toMatchObject({ to: ["ivan@owoads.com"], from: "OWO <hub@owocrm.com>" });
  });
});

describe("hub: подпись письма", () => {
  const labels = { phone: "Telefon", title: "Stanowisko", cities: "Gdańsk / Gdynia / Sopot" };
  it("полный профиль: имя, адрес, телефон группами, должность, города заглавными", () => {
    const html = signatureHtml(
      { email: "ivan@owoads.com", firstName: "Ivan", lastName: "Tarasiuk", title: "Founder & CEO", phone: "+48500100200" },
      labels,
      "https://owocrm.com/hub/sygnet.png",
    );
    expect(html).toContain("Ivan Tarasiuk");
    expect(html).toContain('href="tel:+48500100200"');
    expect(html).toContain("+48 500 100 200");
    expect(html).toContain("Founder &amp; CEO");
    expect(html).toContain("GDAŃSK / GDYNIA / SOPOT");
  });
  it("пустые поля не выводятся, текст экранируется", () => {
    const html = signatureHtml(
      { email: "a@owoads.com", firstName: "<b>Jan</b>", lastName: "", title: "", phone: "" },
      labels,
      "/hub/sygnet.png",
    );
    expect(html).toContain("&lt;b&gt;Jan&lt;/b&gt;");
    expect(html).not.toContain("<b>");
    expect(html).not.toContain("TELEFON");
    expect(html).not.toContain("STANOWISKO");
  });
});
