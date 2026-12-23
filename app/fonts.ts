import localFont from "next/font/local";

/**
 * Шрифты Barowo (Fontshare, бесплатная коммерческая лицензия ITF FFL), лежат в app/fonts.
 * Clash Display — заголовки и цифры, Satoshi — весь остальной текст.
 */
export const clash = localFont({
  src: [
    { path: "./fonts/ClashDisplay-Medium.woff2", weight: "500" },
    { path: "./fonts/ClashDisplay-Semibold.woff2", weight: "600" },
  ],
  variable: "--font-clash",
  display: "swap",
});

export const satoshi = localFont({
  src: [
    { path: "./fonts/Satoshi-Regular.woff2", weight: "400" },
    { path: "./fonts/Satoshi-Medium.woff2", weight: "500" },
    { path: "./fonts/Satoshi-Bold.woff2", weight: "700" },
  ],
  variable: "--font-satoshi",
  display: "swap",
});

/**
 * Inter (SIL OFL) — шрифт интерфейса после редизайна (решение 024): один шрифт на всё,
 * переменный 100–900, с польскими буквами. Clash/Satoshi остаются только для документов Barowo.
 */
export const inter = localFont({
  src: [{ path: "./fonts/InterVariable.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-inter",
  display: "swap",
});

/**
 * Newsreader (SIL OFL) — шрифт заголовков и цифр в кабинете агентства (OWO Ads, Adam).
 * Переменный 400–600. Польские буквы лежат в latin-ext, поэтому два файла с unicode-range;
 * в CSS они собираются в один стек: var(--font-serif-lat), var(--font-serif-ext).
 */
export const newsreaderLat = localFont({
  src: [{ path: "./fonts/NewsreaderLatin.woff2", weight: "400 600", style: "normal" }],
  variable: "--font-serif-lat",
  display: "swap",
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});
export const newsreaderExt = localFont({
  src: [{ path: "./fonts/NewsreaderLatinExt.woff2", weight: "400 600", style: "normal" }],
  variable: "--font-serif-ext",
  display: "swap",
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

/**
 * General Sans Semibold (Fontshare, ITF Free Font License) — заголовки OWO Hub по фирменному стилю
 * (docs/brand). Только 600: остальной текст Hub набран Inter.
 */
export const generalSans = localFont({
  src: [{ path: "./fonts/GeneralSans-Semibold.woff2", weight: "600", style: "normal" }],
  variable: "--font-gs",
  display: "swap",
});
