import { describe, expect, it } from "vitest";
import { contactSchema, daysSince, hostOf, normalizeUrl, percent, stageAfterClick } from "@/lib/hub/clients";

describe("OWO Hub: клиенты", () => {
  it("прогресс: 0, 5 и 7 шагов из 7", () => {
    expect([0, 5, 7].map(percent)).toEqual([0, 71, 100]);
  });

  it("нажатие на шаг: открытый закрывает всё до него, закрытый открывает заново", () => {
    expect(stageAfterClick(2, 2)).toBe(3);
    expect(stageAfterClick(2, 5)).toBe(6);
    expect(stageAfterClick(5, 1)).toBe(1);
    expect(stageAfterClick(7, 6)).toBe(6);
  });

  it("дни считаются по календарю Варшавы, а не по 24 часам", () => {
    // 22:30 и 23:30 UTC = 23:30 и уже 00:30 следующего дня в Варшаве.
    expect(daysSince("2026-12-23T22:30:00Z", new Date("2026-12-23T23:30:00Z"))).toBe(1);
    expect(daysSince("2026-12-23T07:00:00+00:00", new Date("2026-12-23T20:00:00Z"))).toBe(0);
    // Через смену времени на летнее (29.03.2026).
    expect(daysSince("2026-03-28T12:00:00Z", new Date("2026-03-30T12:00:00Z"))).toBe(2);
    expect(daysSince("2026-12-24T12:00:00Z", new Date("2026-12-23T12:00:00Z"))).toBe(0);
  });

  it("ссылки: дописывает https, пропускает только web-адреса", () => {
    expect(normalizeUrl(" barowo.pl ")).toBe("https://barowo.pl/");
    expect(normalizeUrl("http://a.pl/x?y=1")).toBe("http://a.pl/x?y=1");
    expect(normalizeUrl("")).toBe("");
    for (const bad of ["javascript:alert(1)", "ftp://a.pl", "nie link", "strona", "https://user:pass@a.pl"]) {
      expect(normalizeUrl(bad)).toBeNull();
    }
    expect(hostOf("https://www.barowo.pl/kontakt")).toBe("barowo.pl");
  });

  it("контакт: телефон приводится к +48, почта и телефон могут быть пустыми", () => {
    expect(contactSchema.parse({ name: " Ola ", role: "", email: "", phone: "500 100 200" })).toEqual({
      name: "Ola", role: "", email: "", phone: "+48500100200",
    });
    expect(contactSchema.safeParse({ name: "Ola", role: "", email: "ola@", phone: "" }).error?.issues[0].message).toBe("email");
    expect(contactSchema.safeParse({ name: "Ola", role: "", email: "", phone: "123" }).error?.issues[0].message).toBe("phone");
  });
});
