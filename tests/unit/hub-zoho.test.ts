import { describe, expect, it } from "vitest";
import { baseSubject, decodeEntities, isRobot, mailToText, parseAddresses } from "@/lib/hub/poczta/incoming";
import { isReport, isSecretMail, resendTime, systemDomains } from "@/lib/hub/poczta/system";
import { accountAddresses, authUrl, mainFolder, regionOf, SCOPES, zohoApi, ZohoError } from "@/lib/hub/poczta/zoho";

describe("Входящее письмо", () => {
  it("HTML → текст: таблицы, списки, ссылки, без скриптов", () => {
    const html = `<html><head><title>x</title><style>p{}</style></head><body><div>Dzie&#324; dobry,</div><p>oferta&nbsp;&oacute;k</p>
      <ul><li>raz</li><li>dwa</li></ul><table><tr><td>A</td><td>B</td></tr></table><script>alert(1)</script>
      <a href="https://firma.pl/oferta?a=1&amp;b=2">Zobacz</a> <a href="https://www.firma.pl/">firma.pl</a> <a href="javascript:alert(1)">zło</a></body></html>`;
    const text = mailToText(html);
    expect(text).toContain("Dzień dobry,\noferta ók");
    expect(text).toContain("- raz\n\n- dwa");
    expect(text).toContain("A B");
    expect(text).toContain("Zobacz (https://firma.pl/oferta?a=1&b=2) firma.pl zło");
    expect(text).not.toMatch(/alert|javascript|<|x\n/);
    expect(mailToText("a\u0000b&#0;c")).toBe("abc");
    expect(mailToText("&lt;b&gt; 2 &amp;lt; 3")).toBe("<b> 2 &lt; 3");
    expect(decodeEntities("&#x1F600;&#xD800;&unknown;")).toBe("😀&unknown;");
  });
  it("адреса Zoho", () => {
    expect(parseAddresses("&quot;Marta W&quot; &lt;Marta@Firma.pl&gt;,biuro@firma.pl, Not Provided,biuro@firma.pl")).toEqual([
      { name: "Marta W", email: "marta@firma.pl" }, { name: "", email: "biuro@firma.pl" },
    ]);
    expect(parseAddresses("Not Provided,")).toEqual([]);
  });
  it("тема и роботы", () => {
    expect(baseSubject("Re: ODP: Oferta")).toBe("oferta");
    expect(isRobot("no-reply@zoho.com")).toBe(true);
    expect(isRobot("noreply+1@x.pl")).toBe(true);
    expect(isRobot("norbert@firma.pl")).toBe(false);
  });
});

describe("Zoho", () => {
  const env = { ZOHO_CLIENT_ID: "id", ZOHO_CLIENT_SECRET: "secret" };
  it("ссылка входа и регион только из списка", () => {
    const url = new URL(authUrl(env, "https://owocrm.com/poczta/zoho/callback", "s1"));
    expect(url.origin).toBe("https://accounts.zoho.eu");
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.search).not.toContain("secret");
    expect(SCOPES.join()).not.toMatch(/ALL|DELETE|UPDATE/);
    expect(regionOf("https://accounts.zoho.com", "eu")).toBe("com");
    expect(regionOf(null, "eu")).toBe("eu");
    expect(regionOf("https://accounts.zoho.eu.evil.example", "eu")).toBeNull();
  });
  it("адреса аккаунта и папки", () => {
    expect(accountAddresses({
      accountId: "1", primaryEmailAddress: "Nikon@owoads.com", emailAddress: [{ mailId: "nikon@owoads.com" }],
      sendMailDetails: [{ fromAddress: "kontakt@owoads.com", status: true }, { fromAddress: "x@owoads.com", status: false }],
    })).toEqual(["nikon@owoads.com", "kontakt@owoads.com"]);
    expect(mainFolder([{ folderId: "2", folderType: "Inbox", path: "/test" }, { folderId: "1", folderType: "Inbox", path: "/Inbox" }], "Inbox")).toBe("1");
  });
  it("просроченный токен обновляется один раз, обрыв связи считается неизвестностью", async () => {
    const seen: string[] = [];
    const api = zohoApi("eu", async (fresh) => (fresh ? "new" : "old"), (async (_url: string, init: RequestInit) => {
      const auth = (init.headers as Record<string, string>).Authorization;
      seen.push(auth);
      return auth.endsWith("old") ? new Response("{}", { status: 401 }) : Response.json({ status: { code: 200 }, data: [] });
    }) as never);
    expect(await api.folders("1")).toEqual([]);
    expect(seen).toEqual(["Zoho-oauthtoken old", "Zoho-oauthtoken new"]);
    const broken = zohoApi("eu", async () => "t", (async () => { throw new TypeError("fetch failed"); }) as never);
    await expect(broken.folders("1")).rejects.toMatchObject({ kind: "unknown" });
    const refused = zohoApi("eu", async () => "t", (async () => Response.json({ status: { code: 400 }, data: {} })) as never);
    await expect(refused.folders("1")).rejects.toBeInstanceOf(ZohoError);
    await expect(refused.folders("1")).rejects.toMatchObject({ kind: "rejected" });
  });
});

describe("Письма системы", () => {
  it("коды входа не показываем, рапорты узнаём", () => {
    for (const s of ["Kod do OWO Hub: 123 456", "Reset hasła", "Your login code", "Zaloguj się do OWO", "Resetowanie konta"]) expect(isSecretMail(s)).toBe(true);
    for (const s of ["Raport tygodniowy Google Ads", "Nowy lead: Anna", "Kodak: raport"]) expect(isSecretMail(s)).toBe(false);
    expect(isReport("Raport tygodniowy")).toBe(true);
    expect(isReport("Nowy lead")).toBe(false);
    expect(resendTime("2026-12-22 07:00:01.123+00")).toBe("2026-12-22T07:00:01.123Z");
    expect(systemDomains({})).toEqual(["owocrm.com", "owoads.com"]);
  });
});
