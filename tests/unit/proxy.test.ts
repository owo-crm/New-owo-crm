import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

/**
 * Прокси разводит домены. owocrm.com: закрытых страниц больше нет (старая CRM удалена),
 * прокси ничего не перенаправляет. agentwkapeluszu.pl: статичный сайт Адама + его CRM под /crm.
 * Решение «вошёл или нет» принимает layout /crm, который смотрит в базу, а не прокси.
 */

const request = (url: string, cookie?: string) =>
  new NextRequest(new URL(url), { headers: { host: new URL(url).host, ...(cookie ? { cookie } : {}) } });

const STALE = "owo_session=deadbeefdeadbeefdeadbeefdeadbeef";

describe("proxy: owocrm.com", () => {
  it("ничего не перенаправляет, даже без cookie и со старой cookie", () => {
    for (const path of ["/", "/ads", "/intro", "/crm", "/api/intake/abc", "/leady/123"]) {
      expect(proxy(request(`https://owocrm.com${path}`)).headers.get("location"), path).toBeNull();
      expect(proxy(request(`https://owocrm.com${path}`, STALE)).headers.get("location"), path).toBeNull();
    }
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
