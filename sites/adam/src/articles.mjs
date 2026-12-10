// Artykuły poradnika. Format treści: ["h2"|"h3"|"p"|"ul", tekst | [punkty]]. Teksty ogólne, bez gwarancji wyników.
import more from "./articles-more.mjs";
import more3 from "./articles-more3.mjs";
import more2 from "./articles-more2.mjs";
import local from "./articles-local.mjs";

const base = [
  {
    slug: "jak-zmniejszyc-rate-kredytu-hipotecznego",
    title: "Jak zmniejszyć ratę kredytu hipotecznego?",
    lead: "Rata za wysoka? Sprawdź, kiedy warto rozważyć refinansowanie, nadpłatę albo rozmowę z obecnym bankiem.",
    tag: "Refinansowanie", img: "salon-jasny",
    body: [
      ["p", "Masz kredyt hipoteczny i coraz częściej czujesz, że rata za mocno obciąża budżet? Nie musisz od razu zakładać, że jedynym wyjściem jest płacenie jej dalej. Kredyt warto co jakiś czas przeanalizować na nowo — zwłaszcza gdy od podpisania umowy minęło kilka lat, zmieniły się oferty banków albo Twoje dochody."],
      ["h2", "Dlaczego rata bywa dziś za wysoka"],
      ["p", "Wysokość raty zależy nie tylko od pożyczonej kwoty. Wpływ mają marża banku, oprocentowanie, okres spłaty, ubezpieczenia, prowizje i warunki zapisane w umowie. Kredyt podpisany kilka lat temu mógł być wtedy rozsądną decyzją, ale dziś niekoniecznie jest najlepszym możliwym rozwiązaniem."],
      ["p", "Warto wrócić do liczb, jeśli:"],
      ["ul", ["rata zaczęła za mocno ciążyć w miesięcznym budżecie,", "masz kredyt od kilku lat i nigdy nie sprawdzałeś nowych warunków,", "Twoje dochody wzrosły albo się ustabilizowały,", "nie masz pewności, czy obecna marża jest nadal konkurencyjna."]],
      ["h2", "Trzy sposoby na zmniejszenie raty"],
      ["h3", "1. Refinansowanie kredytu"],
      ["p", "Polega najczęściej na przeniesieniu kredytu do innego banku na nowych warunkach. Może obniżyć ratę, zmienić okres spłaty albo zmniejszyć całkowity koszt. Sama niższa rata w symulacji to jednak za mało — trzeba policzyć koszty przeniesienia, wycenę nieruchomości i warunki wcześniejszej spłaty obecnego kredytu."],
      ["h3", "2. Nadpłata"],
      ["p", "Nadpłata może obniżyć ratę albo skrócić okres kredytowania. Obniżenie raty daje większy luz w miesięcznym budżecie, a skrócenie okresu zwykle mocniej zmniejsza koszt odsetek. Nie ma jednej dobrej odpowiedzi — liczy się cel i to, ile środków chcesz przeznaczyć na nadpłatę."],
      ["h3", "3. Zmiana warunków w obecnym banku"],
      ["p", "Nie zawsze trzeba od razu przenosić kredyt. Można zapytać obecny bank o obniżenie marży lub zmianę warunków. Nie każdy bank się zgodzi i nie każda propozycja będzie korzystna, ale warto znać swoje opcje."],
      ["h2", "Niższa rata nie zawsze oznacza lepszy kredyt"],
      ["p", "Ratę można obniżyć przez wydłużenie okresu spłaty, ale wtedy zapłacisz więcej odsetek. Można przenieść kredyt do innego banku, ale część zysku stracić na kosztach dodatkowych. Dlatego zamiast pytać tylko „czy rata będzie niższa?”, lepiej zapytać:"],
      ["ul", ["czy całkowity koszt kredytu będzie niższy,", "czy zmiana poprawi bezpieczeństwo budżetu,", "czy koszty dodatkowe nie zjedzą oszczędności,", "czy nowe warunki będą korzystne także za kilka lat."]],
      ["h2", "Sprawdź liczby, zanim zdecydujesz"],
      ["p", "Pierwsze wyliczenia zrobisz w naszym kalkulatorze refinansowania. Wynik jest orientacyjny, ale pomoże ocenić, czy temat jest wart dalszej rozmowy. A jeśli chcesz przeanalizować go ze mną, umów bezpłatną konsultację."],
    ],
  },
  {
    slug: "czy-refinansowanie-kredytu-sie-oplaca",
    title: "Czy refinansowanie kredytu się opłaca?",
    lead: "Od czego zależy, czy niższa rata faktycznie przełoży się na oszczędność i jak to policzyć.",
    tag: "Refinansowanie", img: "kuchnia-salon",
    body: [
      ["p", "Refinansowanie nie jest dobre ani złe samo w sobie. Opłaca się wtedy, gdy oszczędność wynikająca z lepszych warunków przewyższa koszty zmiany — i to w całym horyzoncie, a nie tylko w pierwszych miesiącach."],
      ["h2", "Co decyduje o opłacalności"],
      ["ul", ["różnica w oprocentowaniu lub marży między obecnym a nowym kredytem,", "wysokość pozostałego kapitału,", "pozostały okres spłaty,", "koszty zmiany: prowizje, wycena nieruchomości, ubezpieczenia, opłaty związane z zabezpieczeniem."]],
      ["p", "Im więcej kapitału i czasu zostało do spłaty, tym mocniej różnica w oprocentowaniu odbija się na budżecie. Przy niewielkim saldzie i krótkim pozostałym okresie koszty zmiany łatwo zjadają zysk."],
      ["h2", "Jak to policzyć w praktyce"],
      ["p", "Porównaj dwie rzeczy: miesięczną różnicę w racie oraz jednorazowe koszty zmiany. Podziel koszty przez miesięczną oszczędność — wyjdzie orientacyjny czas, po którym zmiana zaczyna się zwracać. Pomaga w tym kalkulator refinansowania."],
      ["h2", "Kiedy refinansowanie może nie mieć sensu"],
      ["ul", ["gdy różnica w oprocentowaniu jest niewielka,", "gdy do końca kredytu zostało niewiele czasu,", "gdy bank może pobrać prowizję za wcześniejszą spłatę, a umowa jest jeszcze w początkowym okresie,", "gdy sytuacja zawodowa lub dochodowa jest niestabilna."]],
      ["h2", "Uczciwa odpowiedź"],
      ["p", "Czasem najlepszą decyzją jest zostać przy obecnym kredycie albo spróbować renegocjacji. Jeśli po policzeniu okaże się, że zmiana nie ma sensu — warto to wiedzieć, zanim zaczniesz formalności."],
    ],
  },
  {
    slug: "refinansowanie-czy-renegocjacja",
    title: "Refinansowanie czy renegocjacja warunków?",
    lead: "Dwie drogi do lepszych warunków — kiedy wystarczy rozmowa z obecnym bankiem, a kiedy lepsza zmiana banku.",
    tag: "Refinansowanie", img: "wnetrze-proste",
    body: [
      ["p", "Gdy kredyt zaczyna być za drogi, możesz spróbować dwóch ścieżek: porozmawiać z obecnym bankiem albo przenieść kredyt do innego. Każda ma swoje plusy i ograniczenia."],
      ["h2", "Renegocjacja w obecnym banku"],
      ["p", "To rozmowa o zmianie warunków umowy, np. marży. Oszczędzasz część formalności i kosztów, a proces jest zwykle krótszy. Bank nie ma jednak obowiązku się zgodzić, a propozycja może okazać się mniej korzystna niż oferta rynkowa."],
      ["h2", "Refinansowanie w innym banku"],
      ["p", "Polega na spłacie obecnego kredytu środkami z nowego. Daje dostęp do aktualnych ofert, ale wiąże się z formalnościami i kosztami. Opłaca się, gdy różnica w warunkach jest wyraźna."],
      ["h2", "Jak wybrać"],
      ["ul", ["zacznij od sprawdzenia, jak wygląda Twoja marża na tle aktualnych ofert,", "zapytaj obecny bank o możliwość zmiany warunków,", "policz koszty i oszczędność obu dróg,", "porównaj wyniki zamiast kierować się samą ratą."]],
      ["p", "Pomogę Ci porównać obie drogi i ocenić, która ma sens w Twojej sytuacji — rozmowa jest bezpłatna i bez zobowiązań."],
    ],
  },
  {
    slug: "koszty-zmiany-kredytu-hipotecznego",
    title: "Koszty zmiany kredytu hipotecznego",
    lead: "Prowizje, wycena, ubezpieczenia — o czym pamiętać, zanim policzysz oszczędność.",
    tag: "Koszty", img: "salon-widok",
    body: [
      ["p", "Zmiana kredytu to nie tylko niższa rata. Zanim ocenisz opłacalność, zbierz wszystkie koszty, jakie mogą się pojawić."],
      ["h2", "Z jakimi kosztami się liczyć"],
      ["ul", ["prowizja za udzielenie nowego kredytu (nie każdy bank ją pobiera),", "wycena nieruchomości — orientacyjnie około 800 zł, płatna osobie wykonującej wycenę,", "ubezpieczenia wymagane przez nowy bank,", "opłaty związane z ustanowieniem lub zmianą zabezpieczeń."]],
      ["h2", "Wcześniejsza spłata obecnego kredytu"],
      ["p", "W początkowym okresie obowiązywania umowy bank może pobrać prowizję za wcześniejszą spłatę. Sprawdź zapisy swojej umowy, zanim zaczniesz liczyć oszczędność."],
      ["h2", "Jak je uwzględnić"],
      ["p", "Zsumuj jednorazowe koszty i porównaj z miesięczną oszczędnością. Po ilu miesiącach zmiana się zwróci? Jeśli to kilkanaście miesięcy przy kilkunastoletnim kredycie — temat wygląda obiecująco. Jeśli kilkadziesiąt — warto się dobrze zastanowić."],
      ["p", "Moja pomoc w kontakcie i organizacji procesu jest bezpłatna. Dokładne koszty i to, czy wycena będzie potrzebna, potwierdzamy indywidualnie."],
    ],
  },
  {
    slug: "oprocentowanie-stale-czy-zmienne",
    title: "Oprocentowanie stałe czy zmienne?",
    lead: "Czym się różnią i jak wpływają na ratę — krótko, bez żargonu.",
    tag: "Oprocentowanie", img: "pokoj-okna",
    body: [
      ["p", "Rodzaj oprocentowania decyduje o tym, jak będzie zachowywać się Twoja rata w czasie. Każde rozwiązanie ma swoje plusy i ryzyka."],
      ["h2", "Oprocentowanie zmienne"],
      ["p", "Zależy od wskaźnika rynkowego i marży banku, więc rata może rosnąć lub maleć wraz z rynkiem. Daje elastyczność, ale utrudnia planowanie budżetu."],
      ["h2", "Oprocentowanie stałe"],
      ["p", "Przez ustalony w umowie okres stawka się nie zmienia, więc rata jest przewidywalna. Po tym czasie warunki zwykle się zmieniają, a stałe oprocentowanie bywa początkowo wyższe niż zmienne."],
      ["h2", "Jak podjąć decyzję"],
      ["ul", ["zastanów się, jak duże wahania raty możesz bezpiecznie znieść,", "sprawdź, na jaki okres obowiązuje stawka stała,", "porównaj całkowity koszt, a nie tylko wysokość raty na starcie."]],
      ["p", "Przy refinansowaniu warto przeanalizować kilka scenariuszy — pomogę Ci je zestawić."],
    ],
  },
  {
    slug: "nadplata-czy-refinansowanie",
    title: "Nadpłata kredytu czy refinansowanie?",
    lead: "Dwa sposoby na niższy koszt kredytu — kiedy który ma sens.",
    tag: "Nadpłata", img: "sypialnia",
    body: [
      ["p", "Gdy masz wolne środki, możesz je przeznaczyć na nadpłatę. Gdy warunki kredytu są niekorzystne, możesz je zmienić przez refinansowanie. Czasem najlepiej połączyć obie drogi."],
      ["h2", "Kiedy nadpłata"],
      ["p", "Gdy masz nadwyżkę i poduszkę finansową, a oprocentowanie kredytu jest wysokie. Nadpłata zmniejsza kapitał, więc maleją odsetki."],
      ["h2", "Kiedy refinansowanie"],
      ["p", "Gdy kredyt ma niekorzystną marżę lub oprocentowanie, a koszty zmiany są niskie względem oszczędności."],
      ["h2", "O czym pamiętać"],
      ["ul", ["nie pozbywaj się całej poduszki finansowej,", "sprawdź, czy umowa przewiduje opłaty za nadpłatę,", "zdecyduj, czy chcesz niższą ratę, czy krótszy okres."]],
    ],
  },
  {
    slug: "co-to-jest-marza-kredytu",
    title: "Co to jest marża kredytu i jak wpływa na ratę?",
    lead: "Marża banku to stały element kosztu kredytu — sprawdź, dlaczego warto ją porównywać.",
    tag: "Oprocentowanie", img: "wnetrze-zielen",
    body: [
      ["p", "Na oprocentowanie kredytu składa się wskaźnik rynkowy oraz marża banku. O ile wskaźnik zmienia się z rynkiem, marża jest zapisana w umowie i zwykle pozostaje stała."],
      ["h2", "Dlaczego marża ma znaczenie"],
      ["p", "Nawet niewielka różnica w marży przy dużym saldzie i długim okresie przekłada się na znaczącą różnicę w kosztach. Dlatego porównując oferty, patrz nie tylko na ratę, ale też na marżę."],
      ["h2", "Czy można ją zmienić"],
      ["p", "Możesz spróbować renegocjacji w obecnym banku albo refinansowania w innym, na nowych warunkach. Efekt zależy od banku i Twojej sytuacji."],
      ["h2", "Sprawdź swoją"],
      ["p", "Marżę znajdziesz w umowie kredytowej. Jeśli masz wątpliwości, jak ją odczytać, omówimy to w rozmowie."],
    ],
  },
  {
    slug: "jakie-dokumenty-do-refinansowania",
    title: "Jakie dokumenty przygotować do refinansowania?",
    lead: "Lista rzeczy, które warto mieć pod ręką — choć na pierwszą rozmowę nie potrzebujesz żadnych.",
    tag: "Formalności", img: "fotel",
    body: [
      ["p", "Na pierwszą rozmowę ze mną nie potrzebujesz dokumentów — wystarczy, że opowiesz o swoim kredycie. Dopiero gdy zdecydujesz się iść dalej, przydadzą się konkretne papiery."],
      ["h2", "Dokumenty dotyczące kredytu"],
      ["ul", ["umowa kredytowa i aktualny harmonogram spłat,", "zaświadczenie o pozostałym zadłużeniu z obecnego banku,", "dokumenty dotyczące nieruchomości."]],
      ["h2", "Dokumenty dotyczące dochodów"],
      ["p", "Zakres zależy od źródła dochodu i wymagań banku. Najczęściej są to zaświadczenia lub dokumenty potwierdzające dochód z ostatnich miesięcy."],
      ["h2", "Jak się przygotować"],
      ["p", "Najpierw rozmowa — ustalimy, czy zmiana ma sens i jakie dokumenty będą potrzebne w Twoim przypadku. Dzięki temu nie zbierzesz niczego na zapas."],
    ],
  },
  {
    slug: "kredyt-konsolidacyjny-kiedy-warto",
    title: "Kredyt konsolidacyjny — kiedy warto go rozważyć?",
    lead: "Masz kilka zobowiązań? Sprawdź, czym jest konsolidacja i kiedy może obniżyć miesięczne obciążenie.",
    tag: "Kredyty i finanse", img: "salon-bez",
    body: [
      ["p", "Konsolidacja polega na połączeniu kilku zobowiązań w jedno. Może obniżyć miesięczną ratę i uporządkować płatności, ale nie zawsze zmniejsza całkowity koszt."],
      ["h2", "Kiedy może mieć sens"],
      ["ul", ["spłacasz kilka rat w różnych bankach,", "chcesz uporządkować terminy płatności,", "nowa rata jest niższa przy akceptowalnym całkowitym koszcie."]],
      ["h2", "Na co uważać"],
      ["p", "Niższa rata często oznacza dłuższy okres spłaty i więcej odsetek. Dlatego porównuj całkowity koszt, a nie tylko miesięczną ratę."],
      ["h2", "Co dalej"],
      ["p", "Jeśli masz kredyt hipoteczny i inne zobowiązania, opowiedz o swojej sytuacji — wspólnie sprawdzimy, jakie masz opcje."],
    ],
  },
];

// Rozszerzenia wstawiamy przed ostatnią sekcją (odesłanie do kalkulatora / konsultacji).
export const articles = [...base, ...local].map((a) => {
  const extra = [...(more[a.slug] || []), ...(more3[a.slug] || []), ...(more2[a.slug] || [])];
  if (!extra.length) return a;
  const at = a.body.map((b) => b[0]).lastIndexOf("h2");
  return { ...a, body: [...a.body.slice(0, at), ...extra, ...a.body.slice(at)] };
});
