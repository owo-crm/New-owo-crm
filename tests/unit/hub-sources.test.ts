import { describe, expect, it } from "vitest";
import { metaVersion } from "@/lib/ads/platforms";
import { googleRedirectUri } from "@/lib/hub/google-login";
import { metaId, siteHost, siteLabel } from "@/lib/hub/sources";

describe("источники Hub", () => {
  it("один аккаунт Meta узнаётся в любой записи", () => {
    expect([metaId("act_123"), metaId("123"), metaId("12-3")]).toEqual(["123", "123", "123"]);
  });
  it("домен и адрес сайта — один сайт", () => {
    expect(siteHost("sc-domain:Agent.pl")).toBe("agent.pl");
    expect(siteHost("https://www.agent.pl/")).toBe("agent.pl");
    expect(siteLabel("https://www.agent.pl/")).toBe("www.agent.pl");
  });
  it("старая версия Meta из переменной не действует, новая действует", () => {
    expect([undefined, "v21.0", "v25.0", "bzdura", "v26.0"].map((v) => metaVersion({ META_API_VERSION: v }))).toEqual([
      "v25.0", "v25.0", "v25.0", "v25.0", "v26.0",
    ]);
  });
  it("адрес возврата Google", () => {
    expect(googleRedirectUri("owocrm.com")).toBe("https://owocrm.com/polaczenia/google/callback");
    expect(googleRedirectUri("localhost:3200")).toBe("http://localhost:3200/polaczenia/google/callback");
  });
});
