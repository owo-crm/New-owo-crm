// Treść strony /nowa — wszystko po polsku, w jednym miejscu.

export const PHONE = { label: '660 480 415', href: 'tel:+48660480415' }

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
  { tag: 'W biurze', title: 'Spotkanie', text: 'Spotykamy się osobiście w biurze w Gdańsku lub w Gdyni. Wszystko jest jawne i możesz zadać każde pytanie.' },
  { tag: 'Porównanie', title: 'Najlepsza oferta', text: 'Mam dostęp do ofert wielu banków. Zestawiamy je i wybieramy najkorzystniejszą w Twojej sytuacji.' },
  { tag: 'Do podpisu', title: 'Przenosimy kredyt', text: 'Przygotowuję dokumenty, omawiam umowy i prowadzę Cię przez formalności. Potem płacisz niższą ratę.' }
]

export const FAQ = [
  ['Czy refinansowanie kredytu hipotecznego się opłaca?', 'Zależy od Twojej umowy. Dlatego na początku sprawdzam ją i mówię wprost, czy zmiana ma sens oraz ile możesz zyskać. Jeśli się nie opłaca, nie namawiam.'],
  ['Czy muszę coś dopłacać za pomoc?', 'Nie. Moja pomoc jest dla Ciebie bezpłatna, a koszty zmiany banku zwykle pokrywa bonus od nowego banku. Wszystkie koszty znasz przed decyzją.'],
  ['Po jakim czasie można przenieść kredyt do innego banku?', 'To kwestia indywidualna, nie ma jednego przepisu. Zależy od Twojej umowy i banku. Sprawdzę Twój kredyt i powiem, czy możesz go już przenieść.'],
  ['Czy muszę przyjść do biura?', 'Tak, spotykamy się osobiście w Trójmieście, w biurze w Gdańsku lub w Gdyni. Dzięki temu wszystko jest jawne, a Ty możesz zadać każde pytanie. Telefonicznie ustalamy tylko szczegóły i formalności.'],
  ['Ile trwa refinansowanie?', 'Zwykle od 2 do 5 miesięcy, w zależności od banku i Twojej sytuacji. Przez cały ten czas pilnuję terminów i formalności.'],
  ['Czy zmiana banku jest bezpieczna dla mojego kredytu?', 'Nic nie dzieje się bez Twojej wiedzy i zgody. Każdy krok omawiamy razem, a decyzję podejmujesz Ty.'],
  ['Czy muszę zmieniać bank?', 'Niekoniecznie. Czasem lepsza jest nadpłata albo pozostanie przy obecnym kredycie. Porównamy wszystkie drogi.'],
  ['Kto podejmuje decyzję kredytową?', 'Zawsze bank. Ja porównuję warunki i prowadzę Cię przez proces, a Ty decydujesz, czy z niego skorzystać.']
]

export const ABOUT = {
  what: { tag: 'Zmiana banku', title: 'Czym jest refinansowanie?',
    text: ['Refinansowanie kredytu hipotecznego to przeniesienie go do innego banku na korzystniejszych warunkach. Nowy bank spłaca Twój obecny kredyt, a Ty od tej chwili spłacasz zobowiązanie już w nim, zazwyczaj z niższą marżą, a więc z niższą ratą.',
      'Zadłużenie i mieszkanie zostają takie same. Zmienia się tylko bank oraz warunki, na jakich spłacasz kredyt. Ja sprawdzam, czy w Twoim przypadku to się opłaca.'] },
  catch: { tag: 'Gdzie jest haczyk?', title: 'Zero opłat za moją pomoc.',
    text: ['Za rozmowę, analizę i prowadzenie całego procesu nic nie płacisz. Wynagrodzenie otrzymuję od banków, z którymi współpracuję, dopiero po uruchomieniu kredytu, a warunki są takie same jak w oddziale.',
      'Zanim cokolwiek podpiszesz, pokażę Ci krok po kroku, co się zmieni, jakie koszty wiążą się ze zmianą banku i jak wypadają one w porównaniu z oszczędnością.'] },
  why: [
    { title: 'Niższa marża, niższa rata', text: 'Nowy bank może zaproponować korzystniejsze warunki, które obniżą miesięczną ratę.' },
    { title: 'Niższe ubezpieczenie', text: 'Zmiana banku może obniżyć miesięczną składkę ubezpieczeniową, niekiedy nawet o ponad 100 zł.' },
    { title: 'Bonus za przeniesienie', text: 'Niektóre banki oferują premie lub dodatkowe korzyści dla nowych klientów, którzy przenoszą kredyt.' }
  ]
}
