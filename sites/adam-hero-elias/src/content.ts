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
  { tag: 'Dziś', title: 'Krótki telefon', text: 'Mówisz, ile zostało do spłaty i jaką masz ratę. Bez dokumentów i bez wizyty w banku.' },
  { tag: 'Po rozmowie', title: 'Konkretne liczby', text: 'Porównuję Twój kredyt z ofertami banków i pokazuję: ile mniej co miesiąc i ile w sumie.' },
  { tag: 'Ty decydujesz', title: 'Uczciwa ocena', text: 'Jeśli zmiana się nie opłaca, mówię to wprost. Bez presji i bez ukrytych kosztów.' },
  { tag: 'Do podpisu', title: 'Formalności', text: 'Pomagam zebrać dokumenty i pilnuję terminów, aż do podpisania nowej umowy.' }
]

export const FAQ = [
  ['Ile kosztuje Twoja pomoc?', 'Moja pomoc przy refinansowaniu jest bezpłatna. Czasem bank wymaga wyceny nieruchomości (orientacyjnie ok. 800 zł), którą płacisz bezpośrednio rzeczoznawcy. Wszystkie koszty znasz przed decyzją.'],
  ['Czy refinansowanie zawsze się opłaca?', 'Nie. Zależy od różnicy w oprocentowaniu, pozostałej kwoty i okresu oraz od oceny banku. Jeśli się nie opłaca, powiem to od razu.'],
  ['Jak szybko poznam wynik?', 'Orientacyjne liczby zwykle już po pierwszej rozmowie. Wiążącą ofertę i decyzję przygotowuje bank.'],
  ['Czy muszę zmieniać bank?', 'Niekoniecznie. Czasem lepsza jest nadpłata albo pozostanie przy obecnym kredycie. Porównamy wszystkie drogi.'],
  ['Kto podejmuje decyzję kredytową?', 'Zawsze bank. Ja porównuję warunki i prowadzę Cię przez proces, a Ty decydujesz, czy z niego skorzystać.']
]
