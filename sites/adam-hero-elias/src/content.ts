// Treść strony /nowa — wszystko po polsku, w jednym miejscu.

export const PHONE = { label: '660 480 415', href: '#kontakt' }

/** Dane firmy (te same co `sites/adam/src/config.mjs` → adam) — stopka strony głównej. */
export const COMPANY = {
  name: 'AD PRO Adam Dąbrówka',
  nip: '5851500797',
  regon: '525017528',
  address: 'ul. Władysława Cieszyńskiego 12 lok. 73, 81-881 Sopot',
  maps: 'https://share.google/35wJXyTaKH1TW3aJz',
  otodom: 'https://www.otodom.pl/pl/profil/agenci-nieruchomosci/adam-dabrowka-ID413',
  instagram: 'https://www.instagram.com/agentwkapeluszu'
}

/** Prawdziwe opinie (te same co na stronie głównej, sites/adam/src/config.mjs). **pogrubienie** = korzyść klienta.
 *  saved = ile raty zaoszczędził klient (dane od Adama). */
export const REVIEWS = [
  { author: 'Julia', saved: '≈ 1%', short: 'Adam spokojnie wyjaśnił mi dostępne możliwości i **pomógł uporządkować wszystkie kroki**.',
    text: 'Od dłuższego czasu zastanawiałam się nad refinansowaniem kredytu hipotecznego, ale nie wiedziałam, od czego zacząć. Adam spokojnie wyjaśnił mi dostępne możliwości i **pomógł uporządkować wszystkie kolejne kroki**. Cała współpraca przebiegła **sprawnie** i w bardzo miłej atmosferze.' },
  { author: 'Klaudia', saved: '≈ 1,5%', short: 'Nie wiedziałam, że można przenieść kredyt i **uzyskać korzystniejsze warunki**.',
    text: 'Nigdy wcześniej nie interesowałam się refinansowaniem kredytu hipotecznego. Nie wiedziałam, że można przenieść kredyt do innego banku i **spróbować uzyskać korzystniejsze warunki**. Dopiero po rozmowie z Adamem zrozumiałam, na czym polega cały proces. Wszystko zostało mi spokojnie wyjaśnione, **bez niepotrzebnego stresu**.' },
  { author: 'Bartosz', saved: '≈ 0,7%', short: 'Adam wszystko wyjaśnił mi prostym językiem i **pomógł zrobić pierwszy krok**.',
    text: 'Przez kilka lat nie zwracałem większej uwagi na warunki mojego kredytu hipotecznego. Dopiero rozmowa z Adamem uświadomiła mi, że **nie muszę ograniczać się do umowy, którą podpisałem kilka lat temu**. Adam wszystko wyjaśnił mi prostym językiem i **pomógł zrobić pierwszy krok**.' }
]

export const STEPS = [
  { tag: 'Dziś', title: 'Krótki telefon', text: 'Pytam o bank, kwotę kredytu, pozostały kapitał, liczbę rat, marżę, ratę i składkę ubezpieczenia na życie. Umawiamy spotkanie.' },
  { tag: 'W biurze', title: 'Spotkanie', text: 'Spotykamy się w biurze w Gdańsku lub w Gdyni, ewentualnie online, jeśli nie chcesz wychodzić z domu.' },
  { tag: 'Porównanie', title: 'Najlepsza oferta', text: 'Mam dostęp do ofert wielu banków. Zestawiamy je i wybieramy najkorzystniejszą w Twojej sytuacji.' },
  { tag: 'Do podpisu', title: 'Przenosimy kredyt', text: 'Przygotowuję dokumenty, omawiam umowy i prowadzę Cię przez formalności. Potem płacisz niższą ratę.' }
]

export const FAQ = [
  ['Czy refinansowanie kredytu hipotecznego się opłaca?', 'Zależy od Twojej obecnej umowy kredytowej. Dlatego na początku sprawdzam ją i mówię wprost, czy zmiana ma sens oraz ile możesz zyskać. Jeśli się nie opłaca, nie namawiam.'],
  ['Po jakim czasie można przenieść kredyt do innego banku?', 'To kwestia indywidualna i nie wynika z jednego, ogólnego przepisu, który można by opisać na stronie. Zależy od Twojej umowy i banku. Sprawdzę Twój kredyt i powiem Ci, czy możesz go już przenieść.'],
  ['Czy muszę coś dopłacać za pomoc?', 'Nie. Moja pomoc jest dla Ciebie w 100% bezpłatna. Po Twojej stronie będzie opłata za wycenę nieruchomości, około 450 zł za mieszkanie i 600 zł za dom, oraz wpis i wykreślenie hipoteki — 319 zł. Często banki proponują promocje za przeniesienie kredytu i oferują bonus w wysokości około 1000 zł, który może pokryć wszystkie koszty.'],
  ['Czy zmiana banku jest bezpieczna dla mojego kredytu?', 'Oczywiście, nic nie dzieje się bez Twojej wiedzy i zgody. Każdy krok omawiamy razem, a decyzję podejmujesz Ty.'],
  ['Czy muszę przyjść do biura?', 'Możemy spotkać się w biurze w Gdańsku lub Gdyni, ewentualnie online, jeśli nie chcesz wychodzić z domu.'],
  ['Ile trwa cały proces?', 'Cały proces trwa około 4–8 tygodni, a jego długość zależy od wielu czynników.'],
  ['Czy podczas refinansowania mogę zmienić okres kredytowania?', 'Tak. Można zarówno skrócić okres spłaty, aby ograniczyć odsetki, jak i go wydłużyć, aby obniżyć miesięczną ratę.'],
  ['Czy można refinansować kredyt ze stałym oprocentowaniem?', 'Tak, ale w okresie obowiązywania stałej stopy procentowej można przenieść kredyt wyłącznie na inny kredyt z oprocentowaniem stałym, na odpowiednio długi okres. Nie ma możliwości przejścia na oprocentowanie zmienne przed zakończeniem obowiązującego okresu stałej stopy. Natomiast kredyt ze zmiennym oprocentowaniem można refinansować zarówno na stałe, jak i zmienne.'],
  ['Czy wzrost wartości mojego mieszkania może pomóc w uzyskaniu lepszych warunków?', 'Tak. Wyższa wartość nieruchomości może poprawić wskaźnik LTV, co potencjalnie zwiększa szanse na uzyskanie korzystniejszej oferty.']
]

export const ABOUT = {
  what: { tag: 'Zmiana banku', title: 'Czym jest refinansowanie?',
    text: ['Refinansowanie kredytu hipotecznego to **przeniesienie go do innego banku na korzystniejszych warunkach**. Nowy bank spłaca Twój obecny kredyt, a Ty od tej chwili spłacasz zobowiązanie już w nim, zazwyczaj **z niższą marżą, a więc z niższą ratą**.',
      'Zadłużenie i mieszkanie zostają takie same. Zmienia się tylko bank oraz warunki, na jakich spłacasz kredyt. __Ja sprawdzam, czy w Twoim przypadku to się opłaca__.'] },
  catch: { tag: 'Gdzie jest haczyk?', title: 'Zero opłat za moją pomoc.',
    text: ['Za rozmowę, analizę i prowadzenie całego procesu **nic nie płacisz**. Wynagrodzenie otrzymuję od banków, z którymi współpracuję, dopiero po uruchomieniu kredytu, a warunki są takie same jak w oddziale.',
      'Zanim cokolwiek podpiszesz, pokażę Ci krok po kroku, co się zmieni, jakie koszty wiążą się ze zmianą banku i jak wypadają one w porównaniu __z oszczędnością__.'] },
  why: [
    { title: 'Niższa marża, niższa rata', text: 'Nowy bank może zaproponować korzystniejsze warunki, które obniżą miesięczną ratę.' },
    { title: 'Niższe ubezpieczenie', text: 'Zmiana banku może obniżyć miesięczną składkę ubezpieczeniową, niekiedy nawet o ponad 100 zł.' },
    { title: 'Bonus za przeniesienie', text: 'Niektóre banki oferują premie lub dodatkowe korzyści dla nowych klientów, którzy przenoszą kredyt.' }
  ]
}
