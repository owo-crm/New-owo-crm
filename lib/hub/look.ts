/** Вид Hub: тема и палитра из CRM Адама (решение 072). Хранятся в cookie, чтобы сервер сразу рисовал нужный вид. */
export const HUB_PALETTES = ["adam", "mono", "pastel", "ocean", "sage"] as const;
export type HubPalette = (typeof HUB_PALETTES)[number];
export type HubTheme = "light" | "dark";
export type HubLook = { theme: HubTheme; palette: HubPalette };

export const THEME_COOKIE = "hub-theme";
export const PALETTE_COOKIE = "hub-palette";

/** Из cookie в вид. Неизвестное или пустое значение → тёмная тема, палитра «adam». */
export function parseLook(theme: string | undefined, palette: string | undefined): HubLook {
  return {
    theme: theme === "light" ? "light" : "dark",
    palette: HUB_PALETTES.find((p) => p === palette) ?? "adam",
  };
}

/** Цвета-образцы для выбора палитры в профиле. */
export const PALETTE_SWATCHES: Record<HubPalette, [string, string, string, string]> = {
  adam: ["#bd4f35", "#171412", "#f6f4f0", "#efe9df"],
  mono: ["#121212", "#ffffff", "#e2e2de", "#a6a6a1"],
  pastel: ["#a9d2f1", "#a7e1ca", "#f1e08f", "#f6b4a3"],
  ocean: ["#173f5f", "#9fcbef", "#9fdce0", "#8fc6d6"],
  sage: ["#234a3a", "#bfe0c4", "#ece2a8", "#e9c9a7"],
};

/** «Klienci»: карточки или список. */
export type ClientsLayout = "cards" | "list";
export const CLIENTS_VIEW_COOKIE = "hub-clients-view";
