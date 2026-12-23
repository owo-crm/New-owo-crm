import { escapeHtml } from "./html.ts";

/** Поля шаблона: {imię} в звательном падеже («Cześć Marto»), {firma} как в карточке клиента. */
export type FieldValues = { imie: string; firma: string };
export const FIELD_TOKENS = { imie: "{imię}", firma: "{firma}" } as const;

// Исключения и частые мужские имена: по правилам звательный падеж угадывается не всегда.
const VOCATIVE: Record<string, string> = {
  paweł: "Pawle", piotr: "Piotrze", marek: "Marku", jacek: "Jacku", tomek: "Tomku", bartek: "Bartku",
  michał: "Michale", rafał: "Rafale", karol: "Karolu", kamil: "Kamilu", daniel: "Danielu", emil: "Emilu",
  andrzej: "Andrzeju", maciej: "Macieju", mikołaj: "Mikołaju", błażej: "Błażeju", jerzy: "Jerzy",
  ignacy: "Ignacy", aleksander: "Aleksandrze", wojciech: "Wojciechu", krzysztof: "Krzysztofie",
  jan: "Janie", franciszek: "Franciszku", leszek: "Leszku", grzegorz: "Grzegorzu",
  maria: "Mario", julia: "Julio", natalia: "Natalio", wiktoria: "Wiktorio", oliwia: "Oliwio",
  zofia: "Zofio", patrycja: "Patrycjo", kuba: "Kubo", ola: "Olu", ala: "Alu", ela: "Elu", ula: "Ulu", maja: "Maju", kaja: "Kaju",
};

/** «Marta» → «Marto». Если правила нет, имя остаётся как есть: лучше именительный, чем ошибка. */
export function vocative(firstName: string) {
  const name = firstName.trim();
  const known = VOCATIVE[name.toLowerCase()];
  if (known) return known;
  if (/(sia|zia|cia|nia)$/.test(name)) return name.slice(0, -1) + "u"; // Kasia → Kasiu
  if (/[^aeiouyąęó]a$/.test(name)) return name.slice(0, -1) + "o"; // Marta → Marto
  if (/(sz|rz|cz|ż|ź|ś|ć)$/.test(name)) return name + "u"; // Tomasz → Tomaszu
  if (/[mnwbpfs]$/.test(name)) return name + "ie"; // Adam → Adamie
  if (/d$/.test(name)) return name + "zie"; // Dawid → Dawidzie
  if (/[^t]rt$|[^r]t$/.test(name)) return name.slice(0, -1) + "cie"; // Robert → Robercie
  return name;
}

/** Подставляет значения. Пустое значение оставляет {поле}: отправка с ним не пройдёт. */
export function fillHtml(html: string, values: Partial<FieldValues>) {
  let out = html;
  for (const key of ["imie", "firma"] as const) {
    const value = values[key];
    if (value) out = out.replaceAll(FIELD_TOKENS[key], escapeHtml(value));
  }
  return out;
}

export function fillText(text: string, values: Partial<FieldValues>) {
  let out = text;
  for (const key of ["imie", "firma"] as const) {
    const value = values[key];
    if (value) out = out.replaceAll(FIELD_TOKENS[key], value);
  }
  return out;
}

/** Поля, которые остались пустыми: «{imię}», «{firma}». */
export const missingTokens = (...texts: string[]) =>
  Object.values(FIELD_TOKENS).filter((token) => texts.some((t) => t.includes(token)));
