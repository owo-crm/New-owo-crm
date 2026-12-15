import { createRoot } from 'react-dom/client'
import Elias from './elias-author-hero'
import type { EliasProps } from './elias-author-hero'

const BOOKS: NonNullable< EliasProps['books'] > = [
  { label: 'Poradnik 01', title: 'Pierwsze mieszkanie', coverLines: ['Pierwsze', 'miesz-', 'kanie'], topics: ['Zakup', 'Kredyt', 'Notariusz'],
    art: 'sunrise', colors: { cover: '#f8dccb', type: '#171412', spine: '#ff9f80' },
    chapter: 'Rozdział pierwszy', chapterTitle: 'Ile naprawdę udźwigniesz',
    text: 'Zanim pokochasz mieszkanie, policz ratę. Nie tę z baneru banku, tylko tę, która zostawia Ci spokojny sen i trochę na życie.' },
  { label: 'Poradnik 02', title: 'Kredyt bez stresu', coverLines: ['Kredyt', 'bez', 'stresu'], topics: ['Zdolność', 'Wkład', 'Banki'],
    art: 'lamp', colors: { cover: '#d3e3d2', type: '#171412', spine: '#8fb59a' },
    chapter: 'Rozdział pierwszy', chapterTitle: 'Jeden wniosek, wiele banków',
    text: 'Nie musisz chodzić od oddziału do oddziału. Zbieram dokumenty raz i porównuję oferty za Ciebie, czarno na białym.' },
  { label: 'Poradnik 03', title: 'Dom za miastem', coverLines: ['Dom', 'za', 'miastem'], topics: ['Działka', 'Dojazd', 'Ogród'],
    art: 'path', colors: { cover: '#e2daf0', type: '#171412', spine: '#b4a6d8' },
    chapter: 'Rozdział pierwszy', chapterTitle: 'Droga do domu',
    text: 'Cisza i ogród kuszą. Sprawdź jednak dojazd o ósmej rano i plan zagospodarowania, zanim podpiszesz umowę.' },
  { label: 'Poradnik 04', title: 'Refinansowanie', coverLines: ['Refi-', 'nanso-', 'wanie'], topics: ['Rata', 'Marża', 'Oszczędność'],
    art: 'days', colors: { cover: '#d3e6f1', type: '#171412', spine: '#a3c8de' },
    chapter: 'Rozdział pierwszy', chapterTitle: 'Każdy miesiąc się liczy',
    text: 'Niższa marża to kilkaset złotych miesięcznie. Policzę, czy zmiana banku się opłaca, zanim cokolwiek podpiszesz.' }
]

createRoot(document.getElementById('root')!).render(
  <Elias
    brand={{ name: 'Agent w kapeluszu', href: '#top' }}
    navLinks={{ left: [{ label: 'Start', href: '#top', active: true }, { label: 'O mnie', href: '#o-mnie' }],
      right: [{ label: 'Oferty', href: '#oferty' }, { label: 'Kredyty', href: '#kredyty' }] }}
    navCta={{ label: 'Kontakt', href: 'tel:+48660480415' }}
    navStatus={{ label: 'Dziś dostępny', detail: 'Trójmiasto' }}
    name={{ first: 'Adam', last: 'Dąbrówka' }}
    intro={{ roles: ['Nieruchomości', 'Kredyty', 'Trójmiasto'],
      headline: ['Mieszkanie i kredyt', 'bez stresu', 'i bez zgadywania.'],
      description: 'Prowadzę od pierwszej rozmowy do aktu notarialnego. Ty wybierasz dom, ja pilnuję reszty.' }}
    portrait={{ src: '/nowa/adam.webp', width: 1154, height: 1684, alt: 'Adam Dąbrówka w kapeluszu' }}
    books={BOOKS}
    bookCard={{ href: '#poradniki', open: 'Otwórz', close: 'Zamknij i pokaż następny', folio: '1' }}
    letter={{ eyebrow: 'List do klienta', greeting: 'Drogi kliencie,', stamp: 'Podpisz i wyślij', postmark: 'Jutro', seal: 'AD',
      sealing: 'Zapieczętowane na jutro', counter: 'List',
      messages: ['Oddzwonię w ciągu 15 minut, nawet w sobotę.', 'Pokażę Ci trzy banki, a nie jeden.',
        'Przeczytam z Tobą każdą umowę, zanim ją podpiszesz.', 'Będę przy odbiorze kluczy.'] }}
    socialLinks={[{ label: 'Instagram', href: 'https://www.instagram.com' }, { label: 'Facebook', href: 'https://www.facebook.com' }, { label: '+48 660 480 415', href: 'tel:+48660480415' }]}
  />
)
