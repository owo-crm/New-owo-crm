// Katalog ofert: dane z data/offers.json (na produkcji tylko prawdziwe oferty; poza produkcją dodatkowo oznaczone dane testowe).
import { site, offers } from "./config.mjs";
import { fixtures } from "./fixtures.mjs";

const prod = site.env === "production";
export const activeOffers = [...offers, ...(prod ? [] : fixtures)].filter((o) => o.status === "active");
/** Bez aktywnych ofert katalog w ogóle nie istnieje: ani strona, ani linki w menu. */
export const catalogOn = activeOffers.length > 0;
