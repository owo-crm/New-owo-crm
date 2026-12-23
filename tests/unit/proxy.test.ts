import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

/**
 * Прокси разводит домены. owocrm.com: OWO Hub (вход проверяет layout Hub по базе, не прокси),
 * старые ссылки /crm уводят на домен Адама. agentwkapeluszu.pl: статичный сайт Адама + его CRM под /crm.
 * Решение «вошёл или нет» принимают layout'ы, которые смотрят в базу, а не прокси.
 */

const request = (url: string, cookie?: string) =>
  new NextRequest(new URL(url), { headers: { host: new URL(url).host, ...(cookie ? { cookie } : {}) } });

const STALE = "owo_session=deadbeefdeadbeefdeadbeefdeadbeef";

describe("proxy: owocrm.com", () => {
  it("Hub и сайты не перенаправляет, даже без cookie и со старой cookie", () => {
    for (const path of ["/", "/logowanie", "/profil", "/ads", "/intro", "/api/intake/abc", "/crm-icon-192.png"]) {
      expect(proxy(request(`https://owocrm.com${path}`)).headers.get("location"), path).toBeNull();
      expect(proxy(request(`https://owocrm.com${path}`, STALE)).headers.get("location"), path).toBeNull();
    }
  });

  it("CRM Адама только на его домене: /crm уводит туда с тем же путём", () => {
    expect(proxy(request("https://owocrm.com/crm")).headers.get("location")).toBe("https://agentwkapeluszu.pl/crm");
    expect(proxy(request("https://owocrm.com/crm/leady?x=1")).headers.get("location")).toBe(
      "https://agentwkapeluszu.pl/crm/leady?x=1",
    );
    expect(proxy(request("https://owocrm.com/crm")).status).toBe(308);
  });

  it("локально (localhost) /crm открыт: e2e и разработка", () => {
    expect(proxy(request("http://localhost:3000/crm")).headers.get("location")).toBeNull();
  });
});

describe("proxy: agentwkapeluszu.pl", () => {
  it("www → основной домен", () => {
    const location = proxy(request("https://www.agentwkapeluszu.pl/poradnik")).headers.get("location");
    expect(location).toBe("https://agentwkapeluszu.pl/poradnik");
  });

  it("CRM Адама и приём заявок открыты как есть", () => {
    for (const path of ["/crm", "/crm/leady", "/crm/logowanie", "/api/intake/abc"]) {
      const response = proxy(request(`https://agentwkapeluszu.pl${path}`));
      expect(response.headers.get("location"), path).toBeNull();
      expect(response.headers.get("x-middleware-rewrite"), path).toBeNull();
    }
  });

  it("старый адрес входа ведёт во вход CRM", () => {
    const location = proxy(request("https://agentwkapeluszu.pl/logowanie")).headers.get("location");
    expect(location).toBe("https://agentwkapeluszu.pl/crm/logowanie");
  });

  it("страницы сайта отдаются из статичной сборки, неизвестные — 404", () => {
    const home = proxy(request("https://agentwkapeluszu.pl/"));
    expect(home.headers.get("x-middleware-rewrite")).toContain("/agent-site/index.html");
    const missing = proxy(request("https://agentwkapeluszu.pl/leady/123"));
    expect(missing.status).toBe(404);
    expect(missing.headers.get("x-middleware-rewrite")).toContain("/agent-site/404.html");
  });
});
