import { createRoot } from 'react-dom/client'
import Elias from './elias-author-hero'
import type { EliasProps } from './elias-author-hero'
import Landing from './landing'
import { PHONE } from './content'

const BOOKS: NonNullable< EliasProps['books'] > = [
  { label: 'Poradnik 01', title: 'Niższa rata', coverLines: ['Niższa', 'rata'], topics: ['Marża', 'WIBOR', 'Raty'],
    art: 'sunrise', colors: { cover: '#f8dccb', type: '#171412', spine: '#ff9f80' },
    chapter: 'Rozdział pierwszy', chapterTitle: 'Każdy miesiąc się liczy',
    text: 'Niższa marża to często kilkaset złotych miesięcznie. Policzę, ile zostaje w Twojej kieszeni.' },
  { label: 'Poradnik 02', title: 'Zmiana banku', coverLines: ['Zmiana', 'banku'], topics: ['Oferty', 'Wniosek', 'Umowa'],
    art: 'lamp', colors: { cover: '#d3e3d2', type: '#171412', spine: '#8fb59a' },
    chapter: 'Rozdział pierwszy', chapterTitle: 'Jeden wniosek, wiele banków',
    text: 'Nie chodzisz od oddziału do oddziału. Porównuję oferty za Ciebie, czarno na białym.' },
  { label: 'Poradnik 03', title: 'Nadpłata czy refinansowanie', coverLines: ['Nad-', 'płata', 'czy refi?'], topics: ['Odsetki', 'Okres', 'Zysk'],
    art: 'path', colors: { cover: '#e2daf0', type: '#171412', spine: '#b4a6d8' },
    chapter: 'Rozdział pierwszy', chapterTitle: 'Dwie drogi do zysku',
    text: 'Czasem lepsza jest nadpłata, czasem nowy bank. Liczymy obie drogi i wybierasz tańszą.' },
  { label: 'Poradnik 04', title: 'Koszty zmiany', coverLines: ['Koszty', 'zmiany'], topics: ['Wycena', 'Prowizja', 'Bilans'],
    art: 'days', colors: { cover: '#d3e6f1', type: '#171412', spine: '#a3c8de' },
    chapter: 'Rozdział pierwszy', chapterTitle: 'Koszty znasz od razu',
    text: 'Wycena, prowizja, ubezpieczenie. Wszystkie koszty znasz przed decyzją, nie po niej.' }
]

createRoot(document.getElementById('root')!).render(
  <>
    <Elias
      brand={{ name: 'Agent w kapeluszu', href: '#top', author: 'Adam Dąbrówka' }}
      navLinks={{ left: [{ label: 'Start', href: '#top', active: true }, { label: 'Kalkulator', href: '#oszczednosc' }],
        right: [{ label: 'Poradnik', href: '/poradnik' }, { label: 'Nieruchomości', href: '/nieruchomosci' }] }}
      navCta={{ label: 'Zadzwoń', href: PHONE.href }}
      name={{ first: 'Zmniejsz', last: 'swoją ratę' }}
      intro={{ roles: [],
        headline: ['Masz kredyt hipoteczny?', 'Sprawdźmy, czy może być tańszy.'],
        description: 'Od dawna spłacasz ten sam kredyt, a oferty banków potrafią dziś być znacznie korzystniejsze. Sprawdzę Twoje aktualne warunki i powiem wprost, czy przeniesienie do innego banku ma sens i ile możesz zaoszczędzić. Bezpłatnie i bez zobowiązań.' }}
      portrait={{ src: '/nowa/adam.webp', width: 937, height: 1011, alt: 'Adam Dąbrówka w kapeluszu' }}
      rate={{ label: 'Oprocentowanie', from: '8%', to: '6,5%', cta: { label: 'Sprawdź, jak płacić mniej', href: '#kontakt' } }}
      books={BOOKS}
      bookCard={{ href: '/poradnik', open: 'Otwórz', close: 'Zamknij i pokaż następny', folio: '1' }}
      letter={{ eyebrow: 'Halo, Adam?', greeting: 'Klient', stamp: 'OK!', postmark: 'Do zrobienia', seal: 'AD',
        sealing: 'O jedną niższą ratę więcej', counter: 'Pytanie',
        authors: ['— Zmniejszyć kredyt o 25 tys. zł?', '— Niższa rata od nowa?', '— Czy refinansowanie się opłaca?', '— Bez biegania po bankach?'],
        messages: ['**Spoko!** Sprawdźmy Twoje warunki.', '**Da się.** Porównam oferty banków za Ciebie.', '**Policzmy to razem.** Moja pomoc jest bezpłatna.', '**Jasne!** Zacznijmy od jednego telefonu.'] }}
      socialLinks={[{ label: 'Instagram', href: 'https://www.instagram.com/agentwkapeluszu' }, { label: `+48 ${PHONE.label}`, href: PHONE.href }]}
    />
    <Landing />
  </>
)
