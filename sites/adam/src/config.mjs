// Jedno miejsce na wszystkie dane, które Adam potwierdza lub dostarcza.
// Zmienne środowiskowe (przy budowaniu): SITE_ENV, SITE_URL, CRM_URL, INTAKE_KEY.

const env = process.env;

export const site = {
  /** "production" → indeksowanie włączone; wszystko inne (staging, dev) → noindex. */
  env: env.SITE_ENV === "production" ? "production" : "staging",
  url: (env.SITE_URL || "http://localhost:4300").replace(/\/+$/, ""),
  /** Prefiks ścieżek, gdy strona działa w podkatalogu (np. "/adam" w OWO CRM). Na własnej domenie — pusty. */
  basePath: (env.BASE_PATH || "").replace(/\/+$/, ""),
  name: "Adam Dąbrówka — refinansowanie kredytu hipotecznego",
  locale: "pl_PL",
  /** Data ostatniej weryfikacji założeń kalkulatorów. */
  calcUpdated: "2026-11-24",
};

/** Analityka i weryfikacja (ustawiane przy budowaniu; puste = wyłączone).
 *  GA_ID=G-XXXXXXXXXX, GADS_ID=AW-XXXXXXXXX + GADS_LABEL (konwersja Google Ads), META_PIXEL_ID, GSC_VERIFICATION (treść meta google-site-verification). */
export const tracking = {
  ga: env.GA_ID || "",
  gadsId: env.GADS_ID || "",
  gadsLabel: env.GADS_LABEL || "",
  metaPixel: env.META_PIXEL_ID || "",
  gsc: env.GSC_VERIFICATION || "",
};

/** Formularz → publiczny endpoint OWO CRM (kanał „Strona WWW”, domena strony na liście dozwolonych).
 *  CRM_URL puste + INTAKE_KEY → ten sam serwer (strona podana z OWO CRM pod /adam). */
export const crm = {
  url: (env.CRM_URL || "").replace(/\/+$/, ""),
  intakeKey: env.INTAKE_KEY || "",
};

/** Dane Adama. null = jeszcze nie dostarczone → element nie jest wyświetlany. */
export const adam = {
  name: "Adam",
  surname: "Dąbrówka",
  role: "Agent nieruchomości",
  area: "Trójmiasto — Gdańsk, Sopot, Gdynia i okolice",
  phone: "+48 660 480 415",
  email: "Adam.dabrowka@expander.pl",
  maps: "https://share.google/35wJXyTaKH1TW3aJz",
  instagram: "https://www.instagram.com/agentwkapeluszu",
  otodom: "", // link do profilu Adama na Otodom — po uzupełnieniu ikona pojawi się w menu
  photo: "/img/adam-laptop.webp", // prawdziwe zdjęcie Adama (strona główna)
  company: "AD PRO Adam Dąbrówka",
  nip: "5851500797",
  regon: "525017528",
  address: "ul. Władysława Cieszyńskiego 12 lok. 73, 81-881 Sopot",
};

/** Fakty z flagą potwierdzenia. Niepotwierdzone nie trafiają na produkcję. */
export const facts = [
  { value: "5 lat", label: "pracy z klientami", confirmed: true },
  { value: "200+", label: "obsłużonych klientów", confirmed: false },
  { value: "Trójmiasto", label: "główny obszar działania", confirmed: true },
];

/**
 * Oferty nieruchomości — w pliku data/offers.json (format i walidacja: src/offers.mjs, opis: README).
 * Pusty plik = pusty katalog (noindex). Na stronie katalogu tylko status "active".
 */
export { loaded as offersSource } from "./offers.mjs";
import { loaded } from "./offers.mjs";
export const offers = loaded.offers;

/** Opinie — tylko prawdziwe, za zgodą klienta: { text, author: "Marta K.", city, date, consent: true }. */
export const reviews = [
  { author: "Julia", consent: true, text: "Od dłuższego czasu zastanawiałam się nad refinansowaniem kredytu hipotecznego, ale nie wiedziałam, od czego zacząć. Adam spokojnie wyjaśnił mi dostępne możliwości i pomógł uporządkować wszystkie kolejne kroki. Cała współpraca przebiegła sprawnie i w bardzo miłej atmosferze." },
  { author: "Klaudia", consent: true, text: "Nigdy wcześniej nie interesowałam się refinansowaniem kredytu hipotecznego. Nie wiedziałam, że można przenieść kredyt do innego banku i spróbować uzyskać korzystniejsze warunki. Dopiero po rozmowie z Adamem zrozumiałam, na czym polega cały proces i jakie możliwości mogę mieć. Wszystko zostało mi spokojnie wyjaśnione, bez skomplikowanych terminów i niepotrzebnego stresu." },
  { author: "Bartosz", consent: true, text: "Przez kilka lat nie zwracałem większej uwagi na warunki mojego kredytu hipotecznego. Dopiero rozmowa z Adamem uświadomiła mi, że nie muszę ograniczać się do umowy, którą podpisałem kilka lat temu. Dowiedziałem się, czym jest refinansowanie i jakie możliwości warto sprawdzić. Adam wszystko wyjaśnił mi prostym językiem i pomógł zrobić pierwszy krok. Bardzo doceniam taką pomoc." },
];
