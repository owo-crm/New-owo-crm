import { describe, expect, it } from "vitest";
import { fillHtml, fillText, missingTokens, vocative } from "@/lib/hub/poczta/fields";
import { htmlToText, inlineFileIds, isEmptyHtml, safeUrl, sanitizeHtml, textToHtml } from "@/lib/hub/poczta/html";
import { letterHtml } from "@/lib/hub/poczta/letter";
import { daysBetween, messageTime, schedulePresets, shortTime, warsawToIso } from "@/lib/hub/poczta/time";
import { parseRecipients, replySubject } from "@/lib/hub/poczta/types";

const FILE = "/poczta/plik/00000000-0000-4000-8000-000000000001";

describe("Poczta: очистка HTML", () => {
  it("оставляет оформление письма", () => {
    const html = '<p>Cześć <span data-field="imie">Marto</span>,</p><ul><li>raz</li><li><strong>dwa</strong></li></ul>';
    expect(sanitizeHtml(html)).toBe(html);
  });
  it.each([
    ["<p>a<script>alert(1)</script>b</p>", "<p>ab</p>"],
    ['<p onclick="x()">a</p>', "<p>a</p>"],
    ['<a href="javascript:alert(1)">x</a>', "<p>x</p>"],
    ['<a href="java&#115;cript:alert(1)">x</a>', "<p>x</p>"],
    ['<img src="https://zly.example/x.png" onerror="x()">', ""],
    ['<img src="x" onerror=alert(1)//', "<p>&lt;img src=\"x\" onerror=alert(1)//</p>"],
    ["<p>a<!-- x --><style>p{}</style></p>", "<p>a</p>"],
    ["<scr<script>x</script>ipt>alert(1)", "<p>&lt;scr</p>"],
    ['<span data-field="zle">a</span>', "<p>a</p>"],
  ])("%s", (input, output) => {
    const out = sanitizeHtml(input);
    expect(out).not.toMatch(/<(?!\/?(p|ul|ol|li|strong|em|a|span|br|img)\b)/);
    if (!input.startsWith("<scr<")) expect(out).toBe(output);
  });
  it("div и голый текст становятся абзацами, незакрытые теги закрываются", () => {
    expect(sanitizeHtml("raz<div>dwa</div><div><b>trzy</div>")).toBe("<p>raz</p><p>dwa</p><p><strong>trzy</strong></p>");
  });
  it("повторная очистка ничего не меняет", () => {
    const once = sanitizeHtml(`a<div>b &amp; c<br></div><img src="${FILE}" alt='"x"'><ul><li>p<p>q</ul>`);
    expect(sanitizeHtml(once)).toBe(once);
    expect(inlineFileIds(once)).toEqual(["00000000-0000-4000-8000-000000000001"]);
  });
  it("ссылки, текст, пустота", () => {
    expect(safeUrl("owoads.com/oferta")).toBe("https://owoads.com/oferta");
    expect(safeUrl("data:text/html,x")).toBeNull();
    expect(htmlToText("<p>a &amp; b</p><ul><li>c</li></ul>")).toBe("a & b\n- c");
    expect(isEmptyHtml("<p><br></p>")).toBe(true);
    expect(textToHtml("a <b>\nc\n\nd")).toBe("<p>a &lt;b&gt;<br>c</p><p>d</p>");
  });
});

describe("Poczta: поля шаблона", () => {
  it.each([
    ["Marta", "Marto"], ["Kasia", "Kasiu"], ["Ania", "Aniu"], ["Anna", "Anno"], ["Paweł", "Pawle"], ["Tomasz", "Tomaszu"],
    ["Adam", "Adamie"], ["Robert", "Robercie"], ["Dawid", "Dawidzie"], ["Maria", "Mario"], ["Ola", "Olu"], ["Nico", "Nico"], ["", ""],
  ])("%s → %s", (name, expected) => expect(vocative(name)).toBe(expected));
  it("подстановка экранирует и сообщает о пустых полях", () => {
    const html = "<p>{imię} z {firma}</p>";
    expect(fillHtml(html, { imie: "Marto", firma: "Bar & Co" })).toBe("<p>Marto z Bar &amp; Co</p>");
    expect(fillText("{firma}: oferta", { firma: "Bar & Co" })).toBe("Bar & Co: oferta");
    expect(missingTokens(fillHtml(html, { imie: "Marto" }), "temat")).toEqual(["{firma}"]);
  });
});

describe("Poczta: письмо «papier»", () => {
  const profile = { email: "ivan@owoads.com", firstName: "Ivan", lastName: "Tarasiuk", title: "Founder", phone: "+48500100200" };
  const labels = { phone: "Telefon", title: "Stanowisko", cities: "Gdańsk" };
  it("крупное приветствие, подпись из профиля, без опасного HTML", () => {
    const html = letterHtml({
      bodyHtml: '<p>Cześć <span data-field="imie">Marto</span>,</p><p></p><p>treść<script>x</script></p>',
      profile, labels, assets: "/hub",
    });
    expect(html).toMatch(/font-size:40px[^>]*>Cześć <span style="color:#2B2BFF">Marto<\/span>,<\/div>/);
    expect(html).toContain("Ivan Tarasiuk");
    expect(html).toContain("+48 500 100 200");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("data-field");
  });
});

describe("Poczta: время и адресаты", () => {
  const now = new Date("2026-12-23T19:40:00Z");
  it("показывает по Варшаве", () => {
    expect(shortTime("2026-12-23T09:41:00Z", now)).toBe("10:41");
    expect(shortTime("2026-12-01T07:00:00Z", now)).toBe("1 gru");
    expect(messageTime("2026-12-22T09:02:00Z", now)).toMatch(/^wt\.? 10:02$/);
    expect(daysBetween(new Date("2026-12-22T22:30:00Z"), now)).toBe(1);
    expect(daysBetween(new Date("2026-12-22T23:30:00Z"), now)).toBe(0);
  });
  it("отложенная отправка: зима и лето", () => {
    expect(warsawToIso("2026-12-24T08:00")).toBe("2026-12-24T07:00:00.000Z");
    expect(warsawToIso("2026-07-01T08:00")).toBe("2026-07-01T06:00:00.000Z");
    expect(warsawToIso("jutro")).toBeNull();
    expect(schedulePresets(now)).toEqual({ tomorrow: "2026-12-24T08:00", monday: "2026-12-28T08:00" });
    expect(schedulePresets(new Date("2026-12-28T10:00:00Z")).monday).toBe("2027-01-04T08:00");
  });
  it("разбирает адреса", () => {
    expect(parseRecipients("Marta W <Marta@Firma.pl>, biuro@firma.pl; zle, marta@firma.pl")).toEqual({
      people: [{ name: "Marta W", email: "marta@firma.pl" }, { name: "", email: "biuro@firma.pl" }],
      invalid: ["zle"],
    });
    expect(replySubject("Oferta")).toBe("Re: Oferta");
    expect(replySubject("RE: Oferta")).toBe("RE: Oferta");
  });
});
