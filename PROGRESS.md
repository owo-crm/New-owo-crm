# PROGRESS — журнал сессий

Новые записи — **сверху**. Каждая запись: дата, агент, что сделано, коммиты, проверки, следующий шаг.

## ⚠️ Незакончено
- **OWO Hub, «Czat» (H.8), PR 26, выкладка разрешена владельцем 2026-12-24.** Решение 082, миграция 0079 (`hub.chat_*`). `/czat`: каналы, люди, клиенты, ветки, реакции, упоминания, файлы, поиск, задача из сообщения, карточка клиента рядом; живое обновление через `LISTEN/NOTIFY` и SSE (`lib/hub/czat/live.ts`, `app/(hub)/(panel)/czat/strumien`). Проверено вдвоём (компьютер и телефон), с обрывом сети и перезапуском сервера. Клавиатура настоящего iPhone не проверена. Тесты: `tests/unit/hub-czat.test.ts`, `tests/db/hub-czat.test.ts`, `tests/e2e/hub-czat.spec.ts`. Следующий шаг: уведомления H.5.
- **OWO Hub, фото партнёров (H.1c) готово PR 24, выкладка разрешена владельцем 2026-12-24.** Решение 083, без миграции: таблица `public.profile_avatars` уже была. Загрузка в `/profil`, показ через общий `components/hub/avatar.tsx`. Тесты: `tests/db/hub.test.ts`, `tests/e2e/hub-avatar.spec.ts`. Следующий шаг: каждый партнёр добавляет своё фото.
- **OWO Hub, «Dziś» (H.4), PR 23, выкладка разрешена владельцем 2026-12-24.** Решение 081, без миграций. Просроченные и сегодняшние задачи, письма без ответа, клиенты, которые 7+ дней стоят на одном шаге; галочка с «Cofnij» у каждой строки. Тесты: `tests/unit/hub-today.test.ts`, `tests/e2e/hub-dzis.spec.ts`. Следующий шаг: H.4b (упоминания, сигналы).
- **OWO Hub, сбор рапортов клиентам (H.6f) в ветке `claude/project-thread-a1zkd5`, отдельный PR, ждёт «сливай».** Решение 079, миграция 0076 (`hub.reports`, `client_contacts.gets_reports`, `clients.report_auto_by`, `report_auto_from`). `/poczta/raport` («Raporty» → «Przygotuj raport»): период, клиенты с состоянием, данные, предпросмотр письма, PDF по источникам, отправка с подтверждением. Код в `lib/hub/raporty`. Проверено на примерных данных (`npm run hub:mail-demo`) и заглушке Resend, настоящих писем не было. Автоматическая рассылка выключена у всех. Открыто: что владелец считает органикой (сейчас охват постов без рекламы, источника нет, в рапорте «brak danych»); вручную в рапорт ничего не вписываем (решение владельца); отправитель raporty@owocrm.com, пока owoads.com не добавлен в Resend; Google Ads появится в рапорте, только если он есть в CRM клиента.
- **OWO Hub, H.3b готово в ветке `claude/project-thread-89kagi` (в main не слито, ждёт «сливай»).** Решение 080, миграция 0077. Закрытый шаг онбординга двигает этап клиента, смена этапа на странице клиента закрывает и открывает шаги, «Cofnij» возвращает и дату. У клиентов убран ответственный (остался у задач), колонка `owner_id` в базе не тронута. Код: `lib/hub/steps-repository.ts`. Тесты: `tests/db/hub-tasks.test.ts`, `tests/e2e/hub-tasks.spec.ts`.
- **OWO Hub, kontakt@ как группа Zoho в той же ветке, что и «Raporty».** Решение 078, миграция 0075 (`hub.mail_copies`, `provider = 'group'`). Проверено на заглушке; ответ от имени группы проверить первым настоящим письмом.
- **OWO Hub, «Raporty» таймлайном (H.6e) в ветке `claude/project-thread-09hsma`, отдельный PR, ждёт «сливай».** Слева клиенты, справа месяцы с рапортами и пропусками, без миграций. Откуда уходят настоящие недельные рапорты, пока неизвестно: в подключённом Resend их нет.
- **OWO Hub, «Poczta» (H.6a) в main (PR 19).** Решение 075, миграция 0072 (`hub.mail_*`). Стоит на ветках «Klienci» и «Zadania», сливать после них. `/poczta`: папки, список, ветка, карточка клиента, ответ, редактор с предпросмотром, отложенная отправка, файлы, `/poczta/szablony`. Примерные данные: `npm run hub:mail-demo` (только localhost). **H.6b и H.6d (решение 076, миграция 0073):** Zoho Mail API (`lib/hub/poczta/zoho.ts`, `connection.ts`, `sync.ts`, `delivery.ts`) и письма системы из Resend (`system.ts`), фон в `worker.ts`, страница `/poczta/skrzynki`. Проверено только на заглушках (`tests/db/hub-zoho.test.ts`), настоящих писем и подключений не было. Чтобы включить: приложение в Zoho API Console, `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `MAIL_SECRET_KEY`, ключ Resend с полным доступом, затем каждый партнёр нажимает «Połącz z Zoho». Первое письмо отправить себе: проверить ответ в ветке, вложение и картинку в тексте.
- **OWO Hub, «Połączenia» (H.7a) готово в ветке `claude/project-thread-tmj5f4`, в main не слито (ждёт «сливай»).** Решение 077, миграция 0074 (`hub.connections`, `hub.client_sources`, `hub.clients.crm_organization_id`). Стоит на ветках «Klienci», «Zadania», «Poczta», сливать после них. `/polaczenia` и блок «Reklama i strona» на странице клиента. Нужно от владельца: добавить в Google Cloud адрес возврата `https://owocrm.com/polaczenia/google/callback`, войти рабочим аккаунтом Google, дать ему доступ к сайту Адама. Следующий шаг: H.7b.
- **OWO Hub, «Zadania» (H.3a) готово в ветке `claude/project-thread-89kagi`, в main не слито (ждёт «сливай»).** Решение 074. Ветка стоит на `claude/project-thread-2em1bs` (общий стиль + миграция 0070 с клиентами), поэтому сливать только после неё или вместе. Миграция 0071: `hub.tasks`, `task_comments`, `task_events`. `/zadania`: список по срокам и доска, фильтры по людям и клиентам, быстрое добавление (клавиша N), карточка с подзадачами, комментариями и историей, онбординг из 7 шагов. Тесты: `tests/unit/hub-tasks.test.ts`, `tests/db/hub-tasks.test.ts`, `tests/e2e/hub-tasks.spec.ts`. Следующий шаг: H.3b (шаги онбординга двигают `hub.clients.stage`).
- **OWO Hub, вид и «Klienci» готовы в ветке `claude/project-thread-2em1bs` (в main не слито, ждёт «сливай»).** Решения 072 и 073, H.1b и H.2 в roadmap. Вид из CRM Адама: пять палитр, светлая и тёмная темы (док и профиль → «Wygląd»), стекло, док; общие детали в `app/(hub)/hub.css` и `components/hub/ui.tsx`. `/klienci`: карточки или список, этапы со счётчиками, поиск без польских букв, «Moi», архив, шаг закрывается с карточки. `/klienci/[id]`: путь из семи шагов, быстрые ссылки, контакты. Миграция 0070. Страницы «Zadania» (0071) и «Poczta» (0072) делают другие ветки поверх этой, их сливать после неё. Следующий шаг: слить три ветки, связать шаги клиента с задачами, потом H.4 «Dziś».
- **OWO Hub, шаг 1 готов в ветке `claude/new-session-pojyef` (в main не слито — ждёт «сливай»).** Решение 071, этап H в roadmap. На owocrm.com: `/` = «Dziś» (дата, приветствие, карточка «Uzupełnij profil», команда: кто вошёл + кто ещё не входил), `/profil` (имя, фамилия, должность, телефон; справа живая подпись письма в стиле «papier» из `lib/hub/signature.ts`), `/logowanie` (адрес → 6-значный код письмом). Пускает только `HUB_EMAILS` (по умолчанию nikon@, ivan@, artem@owoads.com). Миграция 0069: схема `hub` (`login_codes`, `profiles`), фирма `owo-hub`; админы платформы туда не попадают (нашли тестами: триггер и синхронизация добавляли их во все фирмы). `owocrm.com/crm` → 308 на домен Адама. Тёмная тема макетов только внутри Hub (`app/(hub)/hub.css`), General Sans 600 для заголовков. Проверки: `npm run check` (0 ошибок линтера, типы, 386 тестов), e2e 6/6 на Postgres 16 (вход по коду через заглушку Resend, профиль, выход + CRM Адама; 1440 и 390). **Для работы в проде нужен Resend**: переменные `RESEND_API_KEY` и `NOTIFICATION_EMAIL_FROM` (или `HUB_EMAIL_FROM`) с доменом, подтверждённым в Resend; без них вход покажет «Wysyłka maili nie jest jeszcze skonfigurowana». Следующий шаг: H.2 Klienci.
- Не доделано вне кода: (1) проверить в Railway, что заданы `RESEND_API_KEY` и `NOTIFICATION_EMAIL_FROM` — без них вход в Hub не работает; (2) `www.agentwkapeluszu.pl` не подключён в Railway (нужен домен в Railway + DNS у пользователя).
- Старая CRM на owocrm.com удалена и выложена (main, 2026-12-23). Остались сайт и CRM Адама, `/api/intake`, `/api/hook`, Android AWK, `/ads`, `/intro`, `/wypisz`.
- **Шаблон письма OWO Ads v6 (`sites/owoads/mail/szablon`)** — 6 вариантов (poswiata, papier, papier-smuga — светлый, сверху справа размытый синий знак (узор с аверса визитки, без тёмного фона), пользователю нравится papier, void, electric, smuga), файлы `gotowe/<вариант>-list-*.html`; по примерам с Pinterest: фон стр. 05 на всё письмо, спокойный крупный текст, подпись как визитка (имя крупно, почта подчёркнута, телефон/должность в две колонки). `node sites/owoads/mail/szablon/build.mjs --img` → `gotowe/list-*.html`, `podpis-*.html`. Ждёт ОК пользователя; не хватает телефонов, фамилий и должностей Nikon и Artem. Картинки пока не на сайте (нужно перенести в `public/ads/mail` и смержить). Выбран **papier** (фон #EDEDE8, без узоров). Шлифовка (od-impeccable-design-polish): убран «[ LIST ]», логотип/знак с непрозрачным фоном Bone (в тёмной теме почты не пропадают), meta color-scheme light only, телефон кликабельный, имя в подписи 28px.
- 2026-12-23 OWO Ads письма по книге бренда V8: 3 варианта в sites/owoads/mail/ksiega (smuga = свет и слоган Monument из книги, rytm = сетка сигнетов с GIF, papier = большой сигнет с GIF + «Dziękujemy» в Poświacie, sygnet = фон со стр. 05 книги: шапка — фоновая картинка (sygnet-tlo.jpg), «Cześć [Imię]» живым текстом на ней на месте слогана, дальше и текст на тёмном фоне с зерном, без «Co dalej»; фон со стр. 05 только в шапке, текст идёт сразу под приветствием, подпись = карточка как оборот визитки (стр. 23); пользователю нравится это направление). Надписи Monument вырезаны из PDF (src/), файла шрифта нет. Ждёт выбора.
- 2026-12-23 OWO Ads письма: v1 (полоса) и v2 (стиль рапорта) отклонены, нужно яркое, как сайт. 3 варианта в sites/owoads/mail/warianty (a = толпа с GIF, b = оранжевый плакат, c = синее письмо), сборка node sites/owoads/mail/warianty/build.mjs. Ждёт выбора; после выбора: перенести в mail/build.mjs на троих людей + отдельная подпись, картинки в /ads/mail.
- 2026-12-23 OWO Ads: шаблон обычного письма v2 в стиле рапорта (docs/brand/mail-d.html): баннер с синими углами, приветствие, «Co dalej», тёмная визитка; v1 (полоса и голый текст) отклонена. sites/owoads/mail/build.mjs → gotowe/list-*.html и podpis-*.html, картинки едут в /ads/mail через build:ads и заработают после слива. Нужны телефоны, фамилии, должности. Ждёт OK.
- 2026-12-23 OWO Ads шрифты: предложены Monument + Panchang + General Sans вместо Satoshi, ждёт выбора. Баг: sites/owoads/public/fonts/general-sans-400/500/700 и clash-display-500 по содержимому = Satoshi. PP Monument Extended платный для бизнеса, файлов в проекте нет.
- 2026-12-21 OWO Ads Brand Reveal v2: центральная iskra убрана, рисуют 2 искры от одной точки справа по центру (вверх и вниз, встречаются слева). Ветка, ждёт OK на слив.
- 2026-12-21 OWO Ads Animated Brand Reveal (~3,8 с): исходник sites/owoads/reveal/ → npm run build:ads → public/ads/reveal, показывается на /intro (старый превью заставки: /intro?old=1) (iskra → лазер по контуру монолита → заливка → 2 диагональных среза маской (реальные негативные пространства) → знак влево, OWO/ADS справа → волна света). Регулировка скорости сцен, replay, demo-петля, 16:9/9:16, экспорт MP4 60fps кадр-за-кадром (reveal/export.mjs). Слито в main по OK пользователя; в сайт/CRM-заставку не встроен.
- 2026-12-20 OWO Ads сайт: заставка OWO splash (короткая) на /ads и /ads/uslugi, инлайн в начале <body> (sites/owoads/mock/splash.snippet.html), держится до window.load (макс. 4 с), раз за сессию, reduced-motion. Не в main, ждёт OK.
- 2026-12-20 Заставка OWO Ads (Geometric Shape Reveal): components/brand/owo-splash.tsx + точные части знака lib/brand/owo-mark.ts (из owo_logo_black.svg), таймлайн lib/brand/splash-timeline.ts (short 1,1 с / extended 2,5 с, скорость, отключение шагов, reduced-motion, показ раз за сессию) + тест. Предпросмотр: /intro. SplashGate готов, но в app/(app)/layout.tsx НЕ подключён — ждёт OK.
- 2026-12-20 OWO Ads: в центре главной вместо значка лого теперь жёлтый рекламный баннер (Reklama / Twoja firma / Sprawdź), летящая карточка тоже жёлтая. Не в main, ждёт OK.
- 2026-12-20 OWO Ads: прицел таргета теперь по центру лица (таблица лиц peeps), шрифт меню Clash Display, вкладка «Filmiki» в услугах переделана под видоискатель проф. камеры (REC, таймкод, параметры, рамки, AF, VU-метры). Не в main, ждёт OK.

### 2026-12-19 · OWO Ads usługi: rozdziały bez przewijania
- Na telefonach (i niskich laptopach) marka/crm/reklama były wyższe niż ekran i przewijały się. Teraz .f ma overflow:hidden wszędzie, a fitAll() zmniejsza .in przez CSS zoom do wysokości ekranu (przelicza po fontach i resize). Sprawdzone 1440×900, 1280×680, iPhone 13, iPhone SE.

### 2026-12-19 · OWO Ads: tłum bez końca, celownik na twarzy, menu ze strzałkami, nazwy kropek w usługach
- Ludzie odradzali się poza ekranem i od razu znikali (warunek wyjścia z obu stron) — teraz wracają z przeciwnej krawędzi, tłum jest stały.
- Warstwa .crowd nie miała top:0, więc ludzie byli niżej niż liczony punkt głowy — celownik był nad twarzą. Poprawione + punkt głowy 19% wysokości.
- Menu: linki od góry panelu, każdy w wierszu z kreską i okrągłą strzałką (hover: niebieskie kółko, strzałka ↗).
- usługi: kropki mają nazwy (Filmiki, Tworzenie marki, Strona i SEO, System CRM, Reklama, Zgłoszenie) wysuwane w lewo; na komputerze aktywna zawsze + hover, na telefonie aktywna przez 1,8 s po zmianie.

### 2026-12-19 · OWO Ads: główna v2 — tłum chodzi, celowanie, nowe menu i logo
- Ludzie chodzą w obie strony na różnych głębokościach (dalsi rozmyci), jak we wzorze. Przerywana linia celuje w człowieka, pierścień zaciska się na głowie, potem leci karta reklamy — człowiek zatrzymuje się i reaguje uniwersalnie („Wow!”, „Biorę!”, „Shut up and take my money!”). Bez etykiet typu Google/Szuka i bez wymyślonych branż.
- Tekst przesunięty bliżej środka ekranu. Logo: pełne „OWO ADS” (symbol z owo_logo_white.svg).
- Menu: przycisk „Menu/Zamknij” z plusem obracającym się w krzyżyk, panel wysuwa się z prawej (trzy warstwy: niebieska, cyjan, granat), linki wjeżdżają od dołu (wzór sterling-gate, bez GSAP i bez kształtów w tle). Tylko 3 linki + „Zostaw zgłoszenie”.
- Sprawdzone 1440×900 i iPhone 13: brak przewijania, brak błędów.

### 2026-12-19 · OWO Ads: nowa strona główna „tłum reaguje na reklamę”
- sites/owoads/mock/home.html przepisana: port komponentu cold-email-crowd-hero na czysty JS (Web Animations + canvas, bez React/motion). Strona nie przewija się (scena skalowana do 100dvh).
- Nagłówek „Tworzymy dla was [słowo]” z karuzelą pisanych słów; pod spodem znaczek-maskotka wystrzeliwuje „kartę reklamy” do ludzi z tłumu, oni odpowiadają w stylu „shut up and take my money”.
- Ludzie: Open Peeps (CC0) lokalnie w img/peeps (20 SVG). Stara sekcja zespołu, ręka z telefonem i img/hand.webp z public/ads usunięte.
- Popup z formularzem zostawiony (makieta, nic nie wysyła). Reduced-motion / webdriver: statyczna klatka (`?anim` wymusza animację).
- Sprawdzone Playwright 1440×900, 1280×680, iPhone 13: brak przewijania, brak błędów, brak 404 w zbudowanym /ads.

### 2026-12-19 · OWO Ads opublikowane pod owocrm.com/ads
- `npm run build:ads` kopiuje makiety (home, usługi, fonty, obrazki, wideo) z sites/owoads/mock do public/ads/; /ads i /ads/uslugi — rewrites w next.config.ts, /ads w PUBLIC_PREFIXES (bez logowania).
- Po zmianie makiet trzeba ponownie uruchomić `npm run build:ads` i zacommitować public/ads.
- noindex: formularze to makieta, nic nie wysyłają; zespół to zaślepki. Docelowo osobna domena owoads.pl.

### 2026-12-19 · OWO Ads: nowa maskotka-kameleon (szkic) — sites/owoads/mock/maskotka.html, img/kameleon.svg
- Własny rysunek (nie kopia referencji): hełm, oko-wieżyczka, kolce pod brodą, grzebień, łapy na gałęzi, zygzak na boku, spiralny ogon; tułów mniejszy.
- Zostały 2 zwierciadlane cięcia: od pyska w kształcie „<” (pysk + linia nad okiem).
- Generator: geometria shapely (skrypt w scratchpad, nie w repo). Czeka na opinię; ikona 32 px za drobna — potrzebna uproszczona wersja.

### 2026-12-19 · OWO Ads: logo z kameleonem — warianty (sites/owoads/mock/logo.html)
- A: źrenice w literach O (każde oko patrzy w inną stronę). B: w znaku głowa z okiem + zwinięty ogon. C: oba razem.
- Wersja animowana: oczy ruszają się niezależnie, znak zmienia kolor jak kameleon. Ikona aplikacji / favicon 58 i 32 px.
- Czeka na wybór wariantu; potem podmiana logo w home.html i uslugi.html i eksport SVG do public/img.

### 2026-12-19 · OWO Ads makieta usług v2 (sites/owoads/mock/uslugi.html)
- Strona się nie przewija: rozdziały przełączają się (kółko, swipe, strzałki, klawisze, kropki), animacje odpalają się przy każdym wejściu. Na telefonie dłuższy rozdział najpierw dokręca się w środku.
- Animacje ~40% szybsze. Stały przycisk „← Wróć” z maskotką i strzałki ↑/↓ przy kropkach.
- Film: tło to wideo `img/film-loop.mp4` — TYMCZASOWE, zrobione ffmpeg z kadru; podmienić na prawdziwe ujęcia.
- Formularz od nowa: zdanie do uzupełnienia na niebieskim tle, wybór usług chipami, walidacja, ekran „Dzięki”. Nic nie jest wysyłane (makieta).
- Strona + SEO: ekran ładowania jak u Adama (kontur „TWOJA FIRMA.PL” → zalanie → koło otwiera rozdział), przy pierwszym wejściu.

### 2026-12-18 · OWO Ads makieta: animacje usług (sites/owoads/mock/uslugi.html)
- Każdy rozdział animuje się przy wejściu na ekran (IntersectionObserver), bez prefers-reduced-motion i w trybie webdriver (`?anim` wymusza).
- Film: kinowe paski, Ken Burns, słowa z rozmycia, REC miga, timecode leci. Marka: kształty wpadają, żółte podkreślenie, kręcące się koła, paleta rośnie. Strona: adres się pisze, zielone podświetlenie. CRM: pętla — nowe zgłoszenie, przesuwanie kart między kolumnami, liczniki. Reklama: naklejki spadają, „telefony” uderza. Formularz: pola po kolei.
- Kropki po prawej są klikalne. Nie wdrożone, nie zmergowane.

### 2026-12-18 — OWO Ads: рука с iPhone и орбита 1:1 с референса
- Рука с iPhone 15 Pro сгенерирована в Higgsfield (nano_banana_3, зелёный экран). Фон вырезан, экран сделан прозрачным: `mock/img/hand.webp`. CRM-экран наложен через matrix3d по 4 углам экрана.
- Орбита: раскладка 14 панелей и наклон 1:1 с orbit-cards-hero, кольцо поднято. Задние панели тёмные, а не исчезают. Стоковые фото убраны: остались графические плитки и кадр со съёмки.
- Баг: анимация opacity на `.world` ломала 3D-сортировку. Анимация перенесена на `.sc`.

### 2026-12-18 — OWO Ads: орбита как на референсе
- 12 элементов на кольце: 6 плиток услуг вперемешку с 6 фото (5 заглушек с picsum в `mock/img/p-*.jpg` + кадр со съёмки), горизонтальные, на разной высоте.
- Орбита наклонена по диагонали (rotateZ −11°), оборот 28 с вместо 46.
- Идея «рука держит iPhone с нашим CRM»: ждём решения, откуда взять фото руки (фото с референса чужое).

### 2026-12-18 — OWO Ads: главная v3 (листается, блок команды)
- Плитки на кольце подняты выше, задние плитки скрыты (раньше просвечивали зеркальным текстом).
- Телефон повёрнут под углом, больше деталей: боковые кнопки, вырез с камерой, значки сети/батареи, всплывающее уведомление «Nowe zgłoszenie z Meta», нижнее меню, блик на стекле.
- Главная теперь листается: под первым экраном блок «Nasz zespół» (3 карточки) и тёмный блок «Nasz zespół zaprasza Cię do obejrzenia naszych usług» с кнопкой на uslugi.html.
- ЖДЁМ от Никона: имена, роли, описания и фото трёх человек — сейчас стоят заглушки «Imię Nazwisko» и «Zdjęcie».

### 2026-12-18 — OWO Ads: главная v2 (телефон с CRM)
- В центре вместо маскотки — телефон с открытым OWO CRM: вкладки Meta/Google/Strona, аналитика за 7 дней (с подписью «przykładowe dane»).
- Вокруг телефона крутятся 6 плиток услуг в стиле прежнего «пояса» (Film, Marka, strona + seo, CRM, Reklama, Kontakt).
- Слово в заголовке печатается и стирается по буквам, с мигающим курсором.
- Убраны боковые карточки, значок и надписи по углам.

### 2026-12-18 — OWO Ads: новая главная «орбита карточек»
- `sites/owoads/mock/home.html` переписан: светлый фон, заголовок «Tworzymy dla was» + меняющееся слово (filmy / markę / strony / SEO / CRM / reklamy), в центре маскотка, вокруг крутится 3D-кольцо карточек услуг (идея компонента orbit-cards-hero с 21st.dev, перенесена на чистый HTML/JS, без React и Google Fonts; шрифты Zodiak + General Sans).
- Убраны чужие картинки/аватарки и выдуманные цифры («Trusted by 50,000+»). Боковые карточки: «Od nagrania do telefonu», «Raport co tydzień»; внизу цветные кружки-ссылки на 6 разделов.
- Форма — по-прежнему попап (`?popup`), теперь в светлом стиле. Проверено 1440×900, 1280×720, iPhone 13. Не задеплоено.

### 2026-12-18 · OWO Ads: makiety statyczne (strona główna, popup, 6 kadrów usług)
- Zmiana koncepcji: serwis wielostronicowy. Główna = nieprzewijana szapka, formularz jako popup. Zakładka „Usługi” = 6 kadrów w różnych stylach: Film (kino, Zodiak), Branding (Bauhaus, Clash Display), Strona+SEO (brutalizm, Switzer), CRM (spokojny minimalizm, Satoshi), Reklama (pop/naklejki), Formularz (marka OWO, Panchang).
- W kadrach u góry tylko maskotka, klik = wyjście na główną. Makiety bez animacji: `sites/owoads/mock/` (home.html, uslugi.html). Zdjęcie w kadrze Film to tymczasowy placeholder z picsum.
- Zainstalowano skille open-design (nexu-io/open-design) do ~/.claude/skills w tym kontenerze (znikną z kontenerem).


### 2026-12-18 · OWO Ads (owoads.pl): strona-prezentacja, ekran startowy i 3 rozdziały
- `sites/owoads/public`: strona się nie przewija, jeden ruch (kółko, palec, strzałki, kropki po prawej) zmienia cały rozdział; każdy rozdział ma inny styl, krój i animacje.
- Ekran startowy z instrukcją „Jak czytać tę stronę” (przewijane słowa z Uiverse, MIT); przy kolejnej wizycie pokazuje się krótko; „?” otwiera instrukcję ponownie.
- Rozdziały: 01 marka (Panchang, ciemny), 02 „Dlaczego” w stylu szwajcarskim (Switzer, siatka, efekt tasowania liter), 03 „Film” jak kadr kinowy (Zodiak, ziarno, kod czasowy, pisane napisy).
- Przyciski z Uiverse (MIT, autorzy w komentarzach), fonty tylko z Fontshare, bez Google Fonts. Jeszcze nie wdrożone (brak osobnego serwisu i domeny).
- Do zrobienia: rozdziały 4–10 (logo, strona, SEO, reklamy, CRM, poczta, formularz) po akceptacji pierwszych trzech.


_(пусто — если задача прервана, описать здесь: что сделано, что осталось, какие файлы)_

## 2026-12-19 · Claude · Zakładka „Strona” w Kampaniach

Filtr platformy: Wszystkie / Meta / Google / Strona. „Strona” (`SiteView` w campaign-details.tsx): widoczność w Google (SC), strony wejścia, godziny zgłoszeń. Na Meta/Google: „Miesiąc w skrócie” pokazuje leady tej platformy, bez wykresu wszystkich zgłoszeń i źródeł; balans Meta tylko na Wszystkie/Meta. Sprawdzone 390/1440. Potem: usunięte „Z jakich stron przyszły zgłoszenia” i kółko z inicjałem w nagłówku; `InfoDot` — podpowiedź po tapnięciu (telefon) i najechaniu (PC).

## 2026-12-19 · Claude · Search Console przez logowanie Google (OAuth)

Organizacja Google blokowała klucze kont usługi, więc dodane logowanie: Ustawienia → Reklama → „Połącz z Google” (`/crm/google/start` → `/crm/google/callback`, state w cookie). Migracja 0068: `google_connections` (refresh token zaszyfrowany `MAIL_SECRET_KEY`, bez dostępu dla użytkowników). `lib/ads/google-oauth.ts`; `syncAdAccounts` bierze token firmy, a bez niego — konto usługi. Zmienne: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`; redirect URI `https://<domena>/crm/google/callback`. Branding: `docs/brand` (mail-d — wybrany raport, card-d/wizytowka-*.png).

## 2026-12-18 · Claude · Google Search Console w CRM

Strona klienta = konto `ad_accounts.platform='search_console'` (external_id: `sc-domain:…` lub `https://…/`). Migracja 0067: tabela `seo_daily` (RLS, organization_id), kolumna `ad_accounts.seo_status`. `lib/ads/search-console.ts`: konto usługi Google (JWT RS256, bez zależności) → Search Analytics (dni: kliknięcia, wyświetlenia, pozycja) + mapy witryny. Synchronizacja w `syncAdAccounts` co godzinę razem z reklamą. UI: Ustawienia → Reklama → „Search Console” (instrukcja z e-mailem konta usługi), Kampanie → Szczegóły → karta „Widoczność strony w Google” (pozycja ważona wyświetleniami, zmiana vs poprzedni okres, stan mapy). Test `tests/db/search-console-sync.test.ts`. Szablon e-maila raportu: `docs/email/weekly-google-ads.html` (styl OWO Ads, dane przykładowe).
Do zrobienia: konto usługi w Google Cloud (włączone „Google Search Console API”), zmienne Railway `GOOGLE_SC_CLIENT_EMAIL`, `GOOGLE_SC_PRIVATE_KEY`; dodać e-mail konta usługi w SC strony Adama; potem wysyłka raportu e-mail.

---

## 2026-12-18 · Claude · Strona Adama: dane firmy (E-E-A-T)

Stopka (główna + podstrony): AD PRO Adam Dąbrówka, NIP, REGON, adres w Sopocie, linki Google Maps / Otodom / Instagram (dane z `sites/adam/src/config.mjs` → `adam`; dla strony głównej kopia w `adam-hero-elias/src/content.ts` → `COMPANY`). Poprawka: „O mnie” bez danych firmy (to strona SEO dla ludzi); dane firmy drobnym drukiem w stopce (`.np-foot-firm`), w RODO/polityce i JSON-LD; profile Instagram/Otodom/Google Maps jako ikony (`.np-social`). JSON-LD strony głównej: pełny adres, legalName, taxID, hasMap, sameAs. Przywrócone „100% gwarancji” (prośba użytkownika). Sprawdzone 390/1440 px, `npm run check` zielony.

---

## 2026-12-18 · Claude · Strona Adama: SEO strony głównej

Strona główna była pusta bez JS (`<div id="root"></div>`) — audyt SEO nie widział tekstu ani linków. Teraz `adam-hero-elias` prerenderuje stronę (`src/prerender.tsx` → `dist/ssr.html`, React `renderToString`), a `adam/build.mjs` wstawia ją do `#root`; w przeglądarce `createRoot` renderuje od nowa. Liczniki w HTML mają od razu wartości końcowe (bez dubli tekstu). „100% gwarancji” → „0 zł — kosztuje Cię moja pomoc”. Stopka: „pośrednik firmy Expander” zamiast „nie jest doradcą kredytowym”. W menu głównym „O mnie”. robots.txt i sitemap.xml działały już wcześniej (200). Sprawdzone 390/1440 px bez błędów konsoli, `npm run check` zielony.
Do zrobienia (dane od Adama): numer w rejestrze KNF / dane Expandera, adres biura, LinkedIn — nie wpisywać bez potwierdzenia.

---

## 2026-12-18 · Claude · CRM: karta leada — fokus i przycisk „Usuń”

`Sheet` trzyma `onClose` w ref — wcześniej nowy `onClose` przy każdym renderze restartował efekt i przenosił fokus na ×, więc na telefonie klawiatura zamykała się po każdym znaku. „Usuń” (z potwierdzeniem „Na pewno?”) stoi teraz obok „Edytuj”, a nie w formularzu edycji. Sprawdzone na 390 px (wpisywanie 5 znaków bez utraty fokusu), `npm run check` zielony.

---

## 2026-12-18 · Claude · CRM: podkładka zakładek (Segmented)

Podkładka wybranej zakładki mierzy rzeczywisty przycisk (offsetLeft/offsetWidth + ResizeObserver) zamiast równego podziału szerokości — zakładki o różnej długości (Leady: Wszystkie/Nowy/Skontaktowany, Ustawienia: Konto i powiadomienia) mają podkładkę dokładnie pod sobą. Sprawdzone na 390 px, `npm run check` zielony.

---

## 2026-12-17 · Claude · Strona Adama: poprawki mobilne podstron

Nagłówek podstron ≤520 px: logo + okrągły przycisk telefonu w jednym rzędzie, menu pod spodem (bez nachodzenia na „Agent w kapeluszu”). Tytuł strony miasta: twarda spacja po „w” i rozmiar 10.8vw na telefonie (bez samotnego „W”, bez poziomego scrolla na 360 px). Formularz: „Oddzwonię jak najszybciej”. Popup: tytuł nie wchodzi pod ×. Sprawdzone 360/390/1440 px, `npm run check` zielony. Blok liczb (≈ 550 000 zł): licznik ma stałą szerokość (`Counter steady`), więc zdjęcie Adama nie drga podczas animacji.

---

## 2026-12-12 · Claude · Kabinet Adama: sekcja «Nieruchomości»

`/nieruchomosci` (lista, szukanie), `/nieruchomosci/nowy`, `/nieruchomosci/[id]` (edycja, publikacja, zdjęcia, archiwizacja) — tylko pakiet `real-estate`; pozycja w menu (`NavItem.only`). Akcje `lib/realestate/actions.ts`, podgląd zdjęć `/api/obiekty-foto/[mediaId]`. Publikacja wymaga okładki, a zdjęcia — bucketu S3 (`FILES_S3_*`); bez niego formularz pokazuje komunikat. Sprawdzone ręcznie na 390 px (lokalny Postgres). `npm run check` zielony (442 testy).
Następny krok: publiczne API obiektów + pobieranie przez `sites/adam` (zamiast `data/offers.json`); włączenie powiadomień e-mail (Railway) i konfiguracja bucketu zdjęć.

---

## 2026-12-01 (ночь) · Claude · Один экран лид/клиент, удаление, «+» по вкладкам, Poczta, Zlecenia

Миграции 0053 (удаление), 0054 (позиции заказа). `LeadCard`: Lead/Klient, Ustawienia, вход в кабинет клиента, удаление. Убраны Zadania и Agencja (в Pulpit). `CabinetFab` по вкладкам. Poczta со всеми лидами. `/agencja/zlecenia` (список), заказ с несколькими услугами и письмом клиенту (`OrderMailPanel`). Тесты: db 12, e2e 14×2 + весь набор зелёный. Не слито в main.


## 2026-12-01 (вечер) · Claude · Новый интерфейс OWO Ads/Adam 1:1 по прототипу

Миграция 0052 (подзадачи, комментарии, шаблоны этапов и для real-estate). Новый каркас/меню (`CABINET_GROUPS`), Pulpit, Leady, Klienci, Zadania, Kalendarz, карточка `LeadCard`, глобальный «+», палитра и Newsreader. Прототип и письмо — `docs/design/`. Тесты: db agency-tasks (10), unit tasks-logic, e2e agency-tasks (5×2). Не слито в main — ждём скриншоты и «ок» владельца. Осталось: внутренняя вёрстка Poczta/Reklama/Zlecenia/Zespół/Ustawienia в стиле прототипа; письмо в настоящую почту CRM.


## 2026-12-01 · Claude · OWO Ads: карточка «Droga», задачи с исполнителями, календарь-список, этапы

Миграция 051, `lib/tasks/*`, `components/tasks/*`, `/ustawienia/etapy`, `/kalendarz` для агентства. Тесты: tests/db/agency-tasks, tests/unit/tasks-logic, e2e agency-tasks. Известно: golden `work_queue`/`finance_summary`/`agency_summary` зависят от даты (начало месяца) — не связано. Не слито в main (ждём команду).


## 2026-11-20 · Claude · Zestaw startowy szablonów i poprawki telefonu

- «Ustawienia → Poczta → Szablony»: przycisk «Dodaj zestaw startowy» (firma z generatorem Barowo, bez szablonów dokumentów, owner/admin) — ten sam import co `templates:import`, bez nadpisywania.
- Telefon: siatki z obciętym tekstem (adres webhooka, lista szablonów) nie rozpychają już ekranu (`grid-cols-1`); import CSV i przycisk «Powtórz abonamenty» mieszczą się w 360 px. Sprawdzone wszystkie ekrany aplikacji na 360 px.
- e2e: `starter-templates.spec.ts` (instalacja + brak elementów poza ekranem).

## 2026-11-19 · Claude · Документы через чат (решение 053, TASK_2026-11-19_chat_documents)

- Миграция 043: документные поля `mailing_templates`, `template_files`, `outbound_messages` (D-20), `documents.operation_key`, `mail_messages.outbound_id/document_id`, `work_queue` без «Następny kontakt».
- `lib/mail/chat-send.ts` — отправка из чата: outbox, идемпотентность, unknown без автоповтора, фиксация (переписка, документ `sent`, история, этап); `lib/documents/stage.ts` — решатель этапа.
- Чат: карточка документа для быстрых оферт (правка данных, «Podgląd PDF»), прикреплённый PDF из форм, вложения в переписке — ссылки на защищённые маршруты.
- Карточка лида: кнопки из шаблонов, «Prowadzi ▾» в шапке, без «Następny kontakt» и «Przypisane do»; без e-mail кнопки неактивны.
- Формы оферты (с выбором Simple/Standard/Premium), умовы и меню возвращают в чат (`?tpl=`).
- «Ustawienia → Poczta → Szablony»; импорт `npm run templates:import`; стартовые шаблоны `templates/barowo.json`.
- Проверки: `npm run check` (385 тестов), e2e — все сценарии на 1440 и 390 px (`chat-documents.spec.ts`), `documents.spec.ts` обновлён (генерация не двигает этап).
- Для продакшена: влить PR, после деплоя миграции выполнить импорт шаблонов Barowo (см. `docs/10-templates.md`).

## 2026-11-19 · Claude · Poczta: nagłówek w odpowiedzi, rozsyłki w czacie, odświeżanie

- Odpowiedź tekstem ma nagłówek (domyślnie temat bez «Re:», można wpisać własny i temat) — przycisk «Nagłówek».
- Każdy list z rozsyłki trafia do czatu z klientem (z id Resend → statusy).
- Czat i lista rozmów odświeżają się co 10 s (nowe odpowiedzi i statusy bez przeładowania).

## 2026-11-19 · Claude · Статусы писем (решение 052)

- Миграция 042: `status`, `status_at`, `opened_at`, `status_detail` у `mail_messages`; Resend id отправленного письма сохраняется.
- Вебхук принимает `email.delivered/opened/bounced/complained/delivery_delayed`; в чате ✓ / ✓✓ / «Otwarto» / «Nie dostarczono», предупреждение в карточке лида.
- Проверки: `npm run check`, e2e `inbox.spec.ts`.

## 2026-11-19 · Claude · Переписка в «Poczta» и новый вид писем (решение 051)

- Приём почты через Resend Inbound: вебхук с проверкой подписи, догрузка тела, привязка к лиду (миграция 041, `lib/mail/inbound.ts`, `lib/mail/inbox*.ts`).
- «Poczta»: вкладки «Wiadomości» (чат с клиентом, ответ текстом или шаблоном) и «Rozsyłki»; значок непрочитанных в меню.
- Письма: светлая/тёмная тема, цвет кнопок, подпись, логотип кабинета; живой предпросмотр в настройках.
- Проверки: `npm run check`, e2e `inbox.spec.ts` (компьютер и телефон).
- Следующий шаг: вложения входящих писем (скачивание через API Resend), «Utwórz lead» из письма незнакомца.

## 2026-11-18 · Claude · Лид на одном экране (решение 049)
- «Czat» со ссылкой, «E-mail z szablonu», генерация в быстрых действиях; «Dokumenty i płatności» со «змейкой»; план предоплат в настройках; миграция 0038.
- Внимание: в шаблоне договора Barowo суммы 500/1000 могут быть вписаны текстом — при смене плана проверить шаблон.

## 2026-11-18 · Claude · Лиды по макетам (решение 048)
- Колонка лидов + карточка-«холст» + «Szybkie działania» + история; мобильная навигация по макету; «Następny kontakt».

## 2026-11-15 · Claude · Карточки лидов и лид одним экраном (решение 047)
- `/leady` — сетка карточек; `/leady/[id]` — без вкладок, заметка и история справа, кнопки назначения по имени.

## 2026-11-15 · Claude · Вкладка «Reklama» (решение 046)
- Миграция 0037: `ad_accounts`, `ad_spend`, `ads_report`. Страница `/reklama`: расход, клики, заявки, стоимость заявки/клиента, таблица кампаний, аккаунты, ручной ввод за месяц.
- Синхронизация Meta/Google готова, ждёт ключей в Railway (см. решение 046). Вебхук: `utm_*` → `utm`.

## 2026-11-15 · Claude · Универсальный вебхук и «Źródła leadów» (решение 044)

- `lib/channels/webhook.ts`, `/api/hook/<ключ>`: заявки из Zapier/Make/Google Ads/Tally/Typeform, автоматическое распознавание полей, свои названия полей, лимит, без дублей.
- Экран «Źródła leadów»: все каналы, попытки с причинами, «Wyślij test», «Wstrzymaj».
- Проверено: 308 тестов (9 новых), Playwright `webhook.spec.ts` на 1440 и 390.
- Дальше (без компьютера): онлайн-оферта по ссылке с «Akceptuję»; Statystyka для клиентов без модуля «Płatności»; ~~проверить `railway.json`~~ — сделано (решение 045).

## 2026-11-13 · Claude · Меню, аватарки, скрытый спам (решение 039)

- Меню сворачивается кнопкой у логотипа, стоит на месте при прокрутке, в свёрнутом виде — только иконки без обрезанного текста.
- Логотип кабинета (`/ustawienia/firma`) и фото аккаунта (`/ustawienia`); миграция 035, `lib/avatars/*`, `/api/awatar`.
- «Kolor marki» убран; без логотипа — буква на цвете по id кабинета. Иконка CRM заменена на логотип.
- Список лидов: Spam/Odrzucony скрыты, отдельные чипы рядом с «Wszystkie».
- Проверки: `npm run check`, e2e `shell.spec.ts` + `leads.spec.ts` (десктоп и телефон).
- Следующий шаг: показать логотипы кабинетов и в выпадающем списке переключателя.

## 2026-11-12 · Claude · Страховка приёма заявок без воркера (решение 034)

- `public/embed/v1.js`: общий скрипт формы для всех сайтов — `OWO.send()` и автоматические `<form data-owo>`; при недоступности CRM заявка ждёт в браузере посетителя и уходит позже с тем же `submission_id` (дубля нет). `/embed/` открыт без входа, кэш 5 минут.
- `railway.json`: `overlapSeconds 15`, `drainingSeconds 30`.
- Проверено: 6 unit-тестов (`tests/unit/embed-intake.test.ts`); вживую в браузере с другого домена: CRM работает → лид сразу; CRM выключена → «Dziękujemy», заявка в очереди → CRM включена, повторный заход → ровно один лид. Найдено и исправлено по ходу: строка без `Content-Type` уходила как text/plain (intake 400); скрипт с самой CRM не загружается, когда CRM лежит → грузим с jsDelivr.
- **Нужно после merge:** тег `embed-v1` на коммите (jsDelivr берёт файл по тегу); переключить формы barowo.com на скрипт (`OWO.send` в `callback-popup.js` и `service-lead-form.js`) — репозиторий сайта у меня только на чтение; настроить UptimeRobot на `/api/health`.
- Бэкап (PR #1) — отложен Иваном.
- ⚠️ Railway объявил Config as Code (`railway.json`) устаревшим: для старых сервисов работает до 2026-12-01, дальше — Infrastructure as Code. Проверить до 1 декабря.

## 2026-11-12 · Claude · Почта на уровне бизнеса (TASK раздел 1, решение 035)

- Миграция `20261112000028_business_mail.sql`: `organization_mail_settings` (SMTP / Resend / выкл.), секрет недоступен для чтения пользователю, `mail_send_log` для дневного лимита.
- `lib/mail/*`: шифрование, отправка (nodemailer 10.2.1 — версии ≤10.1.3 с уязвимостями), лимиты Gmail, понятные ошибки; уведомления команде — почтой фирмы, если настроена.
- Экран «Ustawienia → Poczta» + «Wyślij wiadomość testową» с реальной причиной ошибки.
- Проверено: 24 новых теста (unit + RLS в PGlite), Playwright 2/2 (desktop + mobile): сохранение, пароль не возвращается в HTML, тест показывает `ECONNREFUSED`; настоящий nodemailer — ошибка соединения распознаётся. Скриншоты 1440/390 просмотрены.
- **Нужно от Ивана:** `MAIL_SECRET_KEY` в Railway (команда в `.env.example`); пароль приложения Gmail → «Ustawienia → Poczta» → тестовое письмо. Реальная отправка через Gmail ещё не проверялась.
- Дальше: кнопка «Wyślij klientowi» для оферты/договора (раздел 3) — использует `sendBusinessMail`.

## 2026-11-12 · Claude · Услуги с ответственными (решение 027)

- Миграция `20261112000025_agency_services.sql`: каталог услуг, услуги клиента с ценой, заказ по услуге → 65 % ответственному, абонемент CRM из Stripe → услуга CRM, вклады партнёров в фонд. Экран «Agencja → Usługi».
- Проверено: 226 тестов, Playwright 28/28.
- Иван/Никон: в «Usługi» создать каталог и выбрать ответственных; в «Wkłady partnerów» внести вклад Artem 7 500 zł.

## 2026-11-12 · Claude · Распределение прибыли по документу партнёров (решение 025)

- Миграция `20261112000023_agency_distribution.sql`: несколько продавцов, часы/баллы, расходы строками с оплатой партнёру, фонд 25 % с расходами, выплаты; все бизнесы автоматически — клиенты кабинета OWO Ads.
- Проверено: 225 тестов, Playwright 26/26.

## 2026-11-11 · Claude · Главный админ из Railway (решение 023)

- `ADMIN_LOGIN`/`ADMIN_PASSWORD` → аккаунт админа при каждом запуске; доступ ко всем бизнесам (миграция `20261111000022_platform_admin_access.sql`), кабинет «OWO Ads» создаётся сам. Проверено: 220 тестов, Playwright 26/26. Всё влито в `main` по просьбе Ивана.

## 2026-11-11 · Claude · Абонемент по модулям и Stripe (решение 022)

**Сделано**
- Модули бизнеса (`organization_modules`), закрытые экраны с «Poproś o moduł», страница «Ustawienia → Abonament» (модули, цена netto/VAT/brutto, портал Stripe).
- Расчёт цены `lib/billing/pricing.ts` (база, модули, пакет, места, клиент рекламы, скидка, VAT 23 %).
- Stripe без SDK (`lib/billing/stripe.ts`): синхронизация подписки при смене модулей/мест с доплатой за остаток месяца, ссылка Checkout, портал, вебхук `/api/stripe/webhook` → оплата становится заказом агентства, комиссия Stripe — прямой расход.
- Кабинет агентства: блок «Abonament CRM» с живой ценой, мастер «Utwórz CRM klienta» (отрасль + модули), заявки на модули в «Wymaga uwagi»; шаг чек-листа «Abonament opłacany».
- Кабинет OWO Ads создаётся сам при запуске (`ensureAgencyWorkspace`).

**Проверено**
- `npm run check` ✅ 217 тестов (цены, подпись вебхука, синхронизация со Stripe через подменённый fetch, повтор события, права на модули); `npm run build` ✅; Playwright 26/26 ✅ на 1440 и 390 px.

**Следующий шаг** — B.5: Иван создаёт аккаунт Stripe и ставку VAT, ключи — в переменные Railway (`.env.example`, раздел Stripe). B.6 — выбрать программу для фактур KSeF.

## 2026-11-11 · Claude · Кабинет агентства OWO Ads (бриф `docs/BRIEF_owoads_brain.md`, решение 021)

**Сделано**
- A.2–A.6: `lib/agency/*` (чтение/запись/проверки), экраны `/agencja` (плитки, раздел «кому сколько» со сверкой до гроша, клиенты, «Wymaga uwagi», повтор абонементов), `/agencja/zlecenia/nowe` и `/[id]` (живой расчёт раздела; на телефоне — полоска «Ty dostaniesz» над меню), `/agencja/klienci/nowy`, `/[id]`, `/[id]/edytuj` (чек-лист с автоотметками, «Utwórz / Otwórz CRM klienta», заказы с разделом, история). Пункт меню «Agencja» только для пресета `agency`. В карточке лида на этапе «Klient» — «Dodaj klienta agencji». В форме нового бизнеса — выбор пресета.
- A.1 Миграция `20261111000020_agency.sql`: `agency_clients`, `agency_orders`, `agency_order_work`, справочник `agency_setup_steps` + `agency_setup_marks`, доли раздела в колонках организации, функции раздела/чек-листа/сводки/повтора абонементов/клиента из лида, воронка пресета `agency`. Формула в TS: `lib/agency/split.ts`.

**Проверено**
- `npm run check` ✅ 197 тестов (раздел до гроша, SQL = TS, нет часов → нераспределённое, рекламный бюджет не влияет, изоляция фирм, автоотметки чек-листа).
- `npm run build` ✅; Playwright 24/24 ✅ (1440 и 390 px, новый `tests/e2e/agency.spec.ts`, проверка «нет горизонтальной прокрутки»), скриншоты светлой и тёмной темы просмотрены.

**Следующий шаг** — A.7: в проде создать бизнес OWO Ads с пресетом «Agencja marketingowa», канал «Strona», вписать `INTAKE_URL` в лендинг. Доли 10/25/65 — утвердить с партнёрами (меняются в колонках `organizations.agency_share_*_bp`, экрана настроек долей пока нет).

## 2026-11-10 · Claude · Мультибизнес, команда, импорт, новый интерфейс (решения 019–020)

**Сделано:** приглашения по ссылке с ролями и экран «Zespół»; создание бизнесов админом платформы и переключатель бизнесов; импорт лидов из листа «Lidy» через интерфейс (проверка → запись, без дублей и уведомлений); экран «Źródła leadów» (миграции 0016–0017). Интерфейс переделан: убраны субботы и «боны», главный экран стал очередью работы, календарь показывает подтверждённые и предварительные даты, список лидов — плотная таблица с быстрыми фильтрами, карточка лида разбита на группы. Светлая и тёмная тема с переключателем. Ссылка-приглашение строится из адреса запроса, а не из переменной сборки.

**Проверено:** `npm run check` — 161 тест ✅ (включая приглашения/роли/RLS, очередь и календарь в PGlite, разбор листа «Lidy»); Playwright 20/20 на настоящем Postgres (вход, документы, приглашение → новый аккаунт в том же бизнесе, календарь, живые обновления на телефоне); сборка ✅; экраны просмотрены на 1440 и 390 в светлой и тёмной теме.

**Исправлено по ходу:** живые обновления списка перестали работать на телефоне, когда индикатор был скрыт — теперь скрыта только подпись.

**Дальше:** Telegram-уведомления (нужен токен нового бота), напоминания о задатке и «następny kontakt», письма клиентам, интеграции статистики Meta/Google Ads и Search Console.

---

## 2026-11-10 · Claude · Документы Barowo: оферта, меню для гостей, договор (решение 018)

**Сделано:** перенос генераторов из `.gs` v48 без переписывания (vm + заглушки) — фирменная оферта Simple/Standard/Premium с каталогом и ценами по гостям, меню для гостей; договор из присланного Word-шаблона (9 полей) → DOCX + PDF через LibreOffice. Миграция 0015: поля лида (пакет, часы, клиент/адрес для договора, следующий контакт, задаток), этап «Umowa podpisana», таблицы `documents`/`document_files`/`document_counters` с RLS. Экраны `/leady/[id]/oferta|menu|umowa`, блок «Dokumenty» в карточке, скачивание `/api/documents/[id]` (только члены фирмы). Данные документа возвращаются в карточку через `change_lead` (история), договор двигает этап вперёд до «Umowa wysłana». Dockerfile (Node 22 + LibreOffice), Railway → DOCKERFILE. Исправлено: параллельные запросы в одной транзакции (pg) — теперь очередь.

**Проверено:** `npm run check` — 160 тестов ✅ (движок оферты/меню, правила договора, шаблон с XML-экранированием, PDF через soffice); Playwright 14/14 на настоящем Postgres, включая полный путь оферта → меню → договор, 6 файлов, ошибка задатка, этап. PDF оферты/меню/договора просмотрены глазами. Миграция 0015 накатилась поверх существующей базы.

**Дальше (порядок из плана):** 2) письма клиентам через Resend: авто-оферта новому лиду, отправка оферты/договора с вложением, follow-up, просьба об отзыве Google; назначение лида и «следующий контакт» в UI; 3) задатки (напоминания −3/0/+2 дня, «Zaliczka otrzymana») и финансы мероприятия; 4) рассылки с отпиской; 5) утренний дайджест и недельный отчёт по источникам в Telegram.

---

## 2026-11-10 · Claude · Монолит: Supabase → Postgres на Railway (решение 017)

**Сделано:** новый репозиторий `owo-crm` из прототипа. Supabase убран полностью: миграции в `db/migrations` (старые без изменений + `0000_platform`, `0014_monolith`), свой мигратор; слой `lib/db` (pg) с `asUser` → RLS работает как раньше. Свои логины (scrypt, сессии в БД, сброс пароля через Resend, закрытая регистрация, `npm run user:create`). Edge Functions → `/api/intake/[key]`, `/api/telegram`; pg_cron → воркер в `instrumentation.ts`; Realtime → `pg_notify` + SSE `/api/live`. Идемпотентные заявки (`submission_id`/`Idempotency-Key`). Переключатель фирм — cookie `owo_org`. Railway (`railway.json`, health `/api/health`), CI с настоящим Postgres. Next.js 16.4.0 → 16.4.6 (критическая уязвимость RCE).

**Проверено:** `npm run check` — 153 теста ✅ (включая аккаунты, сессии, idempotency, правка/конфликт/отмена на версии с микросекундами); build ✅; миграции на настоящем Postgres 16 (повтор = 0 миграций) ✅; Playwright 12/12 на настоящей базе (desktop + mobile): вход, лид с сайта, повтор не дублирует, новый лид появляется вживую, чужой домен 403. `npm audit --omit=dev` — 0.

**Не перенесено:** логика бота Apps Script (`apps-script/src` пустой в архиве: оферты, договоры, рассылки, Finanse) — ждём .gs от Ивана. Cloudflare Worker больше не нужен после переключения формы сайта на `/api/intake`.

**Следующий шаг:** (1) Иван присылает `.gs` → перенос документов (оферта/договор PDF+DOCX), рассылки, финансов; (2) разделение интерфейса Barowo / OWO Ads: роль платформенного админа (`auth.users.is_platform_admin` уже есть), экран фирм-клиентов, экран каналов/ключей формы; (3) первый деплой на Railway и параллельная работа со старым ботом.

---

## 2026-10-13 · Codex · 1.14: итоговая проверка этапа 1

**Исправлено:** e-mail/имя с цифрами больше не совпадают с посторонними телефонами; при удалении сотрудника assignment и ссылка автора обнуляются только в соответствующей фирме. Лиды/история сохраняются, доступ снимается, другие фирмы не затрагиваются. Новая миграция 13 и решение 016.

**Итоговые проверки:** npm run check — 149 тестов ✅ (Node 24); последняя production build и Playwright 24/24 ✅; Deno check трёх Edge Functions ✅; dry-run CSV: 2 строки, 0 ошибок; секреты в .next/static отсутствуют. Последняя правка — только SQL, покрыта PGlite. Все изменения закоммичены, git status чистый. Отправки выключены, cron/деплой не выполнялись, старые проекты не трогались.

**Дальше:** живая проверка 0.10 после Supabase/.env.local; 1.13b после экспорта в data/imports (сначала проверить колонки и dry-run). До этого можно начинать 2.1 — схема документов. Полный npm audit оставляет dev-only предупреждение braces/ESLint, production audit — 0; проверить исправление перед запуском (4.8).

## 2026-10-13 · Codex · 1.13a: скрипт импорта и завершение кода этапа 1

**Сделано:** scripts/import-apps-script.ts + lib/leads/import.ts; dry-run по умолчанию, явная карта колонок, проверка всех строк, запись только с --apply, ограничения файлов папкой crm-web, исходные данные/даты/этапы и legacy_uid. Повтор сохраняет правки CRM. Импорт не запускает ни первые уведомления, ни напоминания. Известный исторический контакт без времени не создаёт ложный бон/среднее время. Roadmap разделён на готовый скрипт 1.13a и реальный перенос 1.13b. Решение 015.

**Проверено:** npm run check — 147 тестов ✅ (Node 24); production build ✅; Playwright 24/24 ✅; dry-run тестового CSV — 2 валидные строки, 0 ошибок, без ключей. SQL проверяет повтор, сохранение правок, права и тишину. Скриншоты UI 1440/390 проверены в ходе задач. Deno check Edge intake/telegram/notify прошёл в 1.11. npm audit --omit=dev — 0; полный audit сообщает dev-only braces/fast-glob/ESLint цепочку (5 high), устранить в 4.8 без отката Next на 14.

**Состояние:** код 1.1–1.12 готов, каждая задача отдельным feat-коммитом; отправки выключены, cron не установлен, деплоя/push не было. Незакоммиченный до сессии .claude/skills сохранён и исключён из сканирования. Секретов в браузерной сборке нет.

**Следующий шаг:** Иван создаёт Supabase и заполняет .env.local → живая проверка 0.10; предоставляет CSV в data/imports → 1.13b (сначала dry-run). Без ключей можно начинать документы, 2.1. Для реальных уведомлений позже понадобятся новый Telegram-бот, Resend/VAPID и отдельное разрешение на включение; текущий код работает только с моками в тестах.

## 2026-10-13 · Codex · 1.11: очередь доставок и напоминания

**Сделано:** notification_settings/deliveries с RLS, атомарная outbox, отдельные первое/15 минут/2 часа события, lease/SKIP LOCKED, 5 попыток с задержками, пропуск после контакта/закрытия/отписки. Немедленный фон из intake/Telegram/ручного ввода, защищённая notify Edge Function, очистка журнала через cron-helper. Личные настройки каналов и ссылка Telegram в UI. SQL cron сохранён как черновик, не выполнялся. Решение 014.

**Проверено:** npm run check — 143 теста ✅; build ✅; Playwright 24/24 ✅; скриншоты настроек 1440/390 просмотрены. Deno check трёх Edge-входов ✅. Секреты отсутствуют в .next/static. Тест intake → mock Telegram <2 секунд; очередь/повторы/изоляция проверены в PGlite. Реальных отправок, установки cron и деплоя не было.

**Следующий шаг:** 1.13 — скрипт повторяемого импорта CSV; настоящий экспорт и ключи понадобятся для реального переноса. Затем документы (2.1).

## 2026-10-13 · Codex · 1.10: e-mail уведомления

**Сделано:** польский текст/HTML для участника CRM, экранирование, безопасная тема, ссылка на карточку, варианты первого уведомления/напоминаний. Resend с постоянным ключом идемпотентности и таймаутом; отправка по умолчанию выключена. Письмо идёт владельцу/участнику, не клиенту из заявки.

**Проверено:** `npm run check` — 135 тестов ✅; transport полностью замокан, повтор сохраняет ключ, ошибки Resend пробрасываются для очереди. Настоящие письма не отправлялись, DNS не менялся.

**Следующий шаг:** 1.11 — очередь доставок, ретраи и напоминания 15 минут/2 часа.

## 2026-10-13 · Codex · 1.9: PWA и Web Push

**Сделано:** manifest, Apple metadata, иконки, service worker без кэша приватных страниц, `/zainstaluj` с инструкциями и добровольной подпиской/отключением. Подписки с RLS только на собственные устройства; sender с VAPID и проверкой endpoint, распознаёт истёкшие подписки. Отправки выключены.

**Проверено:** `npm run check` — 133 теста ✅; build ✅; Playwright 22/22 ✅. Скриншоты установки 1440/390 просмотрены. Unit проверяет mock sender и защиту click URL; RLS — чужие фирмы/сотрудников. Системное разрешение не запрашивалось, реальный push не отправлялся.

**Следующий шаг:** 1.10 — e-mail уведомления через Resend, только моки.

## 2026-10-13 · Codex · 1.8: Telegram (код, моки)

**Сделано:** grammY, безопасное уведомление с кнопками, одноразовая привязка `/start`, `/nowylead` одним сообщением, контакт по кнопке с проверкой фирмы/пользователя. Повтор команды не создаёт второй лид. Таблица привязок с RLS; тонкая Edge Function с webhook-secret. Отправки по умолчанию выключены на обоих уровнях.

**Проверено:** `npm run check` — 129 тестов ✅; бот/API проверены моками, права/привязка/повтор команды — PGlite. Реальный Telegram не вызывался, webhook не регистрировался, старый бот не трогался.

**Следующий шаг:** 1.9 — Web Push и PWA (код и моки).

## 2026-10-13 · Codex · 1.12: Dzisiaj с настоящими данными

**Сделано:** боны с таймером и первым контактом/отменой, счётчик меню и ожидания, средняя реакция, показатели месяца и задач, inquiry на субботах. 12 старейших бонов + переход к списку. Realtime обновляет данные. Расчёты дня/месяца/сезона в Europe/Warsaw. Тексты существующих бонов/полосы перенесены в pl.json; дизайн-токены сохранены.

**Проверено:** `npm run check` — 122 теста ✅; build ✅; Playwright 20/20 ✅ (лид исчезает после контакта и возвращается после отмены). Скриншоты 1440/390 просмотрены. SQL проверяет счётчики, месяц Варшавы, удалённых/закрытых/чужих лидов. Проданные/предварительно забронированные даты добавляются в 3.6, конверсия документов — в этапе 2.

**Следующий шаг:** 1.8–1.11 — уведомления, только код и тесты с моками. Никаких настоящих отправок.

## 2026-10-13 · Codex · 1.7: ручной лид

**Сделано:** единая `/leady/nowy` с проверкой контакта/дат/денег, кнопка в списке и активный «＋» на телефоне. После сохранения открывается карточка. Канал «Ręcznie» создаётся автоматически у всех фирм; используется общий конвейер с историей и дубликатами.

**Проверено:** `npm run check` — 119 тестов ✅; build ✅; Playwright 18/18 ✅ (ручной ввод, ошибки, E.164, гроши). Скриншоты формы 1440/390 просмотрены. Исправлена случайная коллизия одинаковых имён в параллельном тесте Realtime.

**Следующий шаг:** по указанию Ивана — подключить настоящие данные к Dzisiaj (1.12), затем код уведомлений 1.8–1.11 с моками и без реальных отправок.

## 2026-10-13 · Codex · 1.6: канбан этапов

**Сделано:** Lista/Etapy, колонки с бонами, drag & drop (dnd-kit/core), выбор этапа на телефоне и клавиатурой, оптимистичный перенос, ошибка с откатом, «Cofnij» на 8 секунд. Фильтры и страницы сохраняются, число показанных лидов обозначено явно.

**Проверено:** `npm run check` — 117 тестов ✅; build ✅; Playwright 16/16 ✅: настоящий перенос мышью на desktop, выбор этапа на mobile и отмена. Скриншоты 1440/390 просмотрены, общая страница не переполняется.

**Следующий шаг:** 1.7 — единая форма ручного лида и активная кнопка «＋».

## 2026-10-13 · Codex · 1.5: карточка лида

**Сделано:** `/leady/[id]`, редактирование отдельных полей и этапа, контактные ссылки, первый ответ, история, заметки, переход к возможному дубликату, польские ошибки/404. «Cofnij» с защитой от новых правок и сроком 8 секунд. Правка + история атомарны. Бюджет в zł → целые гроши. Защищены заголовки с длинным именем.

**Проверено:** `npm run check` — 117 тестов ✅; build ✅; Playwright 14/14 ✅ — правка, откат, заметка, первый контакт. SQL-тесты проверяют конфликт версий, чужую фирму/автора, истечение отмены. Скриншоты карточки 1440/390 просмотрены.

**Следующий шаг:** 1.6 — канбан с перетаскиванием и доступным изменением этапа.

## 2026-10-13 · Codex · 1.4: список Leady

**Сделано:** реальные запросы Supabase/RLS, параметризованный поиск, фильтры, страницы по 50, обновление через Realtime и ручное обновление при потере связи. На телефоне фильтры сворачиваются. Ошибки загрузки на польском. Локальный mock Supabase только в `tests/e2e`, без обходов входа в приложении.

**Проверено:** `npm run check` — 113 тестов ✅; production build ✅; Playwright 12/12 ✅ (поиск, сброс фильтров, событие WebSocket → новый лид). Скриншоты 1440/390 в `tests/screenshots/` просмотрены; переполнения нет. `.claude/skills` сохранён, локальная `.claude/` добавлена в ignore: без этого Tailwind падал на файле без прав чтения.

**Следующий шаг:** 1.5 — карточка лида, редактирование, отмена, история, заметки.

## 2026-10-12 · Codex · 1.3: форма сайта в Edge Function

**Сделано:** публичный Deno-вход `intake`, JSON/form-data/urlencoded, CORS allowlist, honeypot, consent, 32 KiB и постоянный SQL-лимит 10/IP/час. Попытки журналируются с HMAC IP, успешная заявка обновляет канал. Обновлены README, модель данных и решение 013; Node теперь 22.12+.

**Проверено:** `npm run check` — 111 тестов ✅. Обработчик проверен с моками, SQL-лимит и права — в PGlite. Живая Edge Function не запускалась: Supabase/Docker ещё нет; деплоя и внешних отправок не было. Сверены официальные инструкции Supabase по публичным функциям и Deno-зависимостям.

**Следующий шаг:** 1.4 — список Leady, фильтры, поиск и Realtime; затем карточка/канбан/ручной ввод.

## 2026-10-12 · Codex · 1.2: нормализация и приём лида

**Сделано:** `lib/leads/ingest.ts` (Zod, польские/международные телефоны E.164, e-mail в нижний регистр, настоящие календарные даты, целые гроши); Supabase-репозиторий; `ingest_lead` сохраняет лид и историю одной транзакцией. Дубликаты за 30 дней сохраняются и связываются в обеих карточках. Не доверяем этапу, фирме и автору из входных данных.

**Проверено:** `npm run check` — 95 тестов ✅; юнит-тесты и настоящая SQL-функция в PGlite, откат неудачной вставки, изоляция фирм и исключение удалённых/старых лидов.

**Следующий шаг:** 1.3 — публичная Edge Function формы сайта, антиспам и журнал попыток.

## 2026-10-12 · Codex · 1.1: база лидов

**Сделано:** миграция `20261012000002_leads.sql` — этапы, лиды, история, задачи, доп. поля, каналы, журнал приёма. RLS во всех семи таблицах; составные ссылки исключают связи между фирмами. Восемь этапов создаются автоматически. История неизменяема, секрет канала закрыт, лиды удаляются мягко. Обновлена модель данных.

**Проверено:** исходные `npm install` и `npm run check` (50 тестов); после задачи `npm run check` (75 тестов, включая 25 новых проверок базы) ✅. Проверки выполняются на Node 24, поскольку установленные зависимости требуют Node 22+. Незакоммиченный `.claude/skills` существовал до работы, не изменялся и не добавлялся в коммит.

**Следующий шаг:** 1.2 — общий конвейер приёма и нормализации лидов. Ключи Supabase пока не нужны.

## 2026-10-12 · Claude · Новый дизайн «Sezon» (тёмная тема)

**Почему:** Ивану первый вариант показался заурядным. Сделаны 3 направления (Szyna / Noir / Sezon), Иван выбрал Sezon + тёмную тему + боны из Szyny.

**Сделано**
- Токены тёмной темы, шрифты Barowo Clash Display + Satoshi (локально, `app/fonts/`).
- `lib/season.ts` (субботы года, какой сезон показывать, формат «47 min / 3 godz. / 2 dni») + 14 тестов.
- Компоненты: полоса сезона, бон лида с таймером, пустой бон; новые PageHeader/Stat/Card.
- Экраны: вход/регистрация (слева пример бонов), оболочка, «Dzisiaj» (Sezon 2027, субботы, боны, чек-лист, «Ten miesiąc»).
- Пока нет данных: все субботы «wolna», показатели 0 / «—». Данные подключатся в этапе 1 (лиды) и 3.6 (брони).

**Проверено:** `npm run check` 50 тестов ✅, build ✅, e2e ✅; скриншоты 1440 и 390 просмотрены.

**Следующий шаг:** без изменений — Иван создаёт проект Supabase (README), агент начинает этап 1 (задача 1.1).

## 2026-10-12 · Claude · Этап 0: каркас, база, вход, оболочка

**Сделано (задачи 0.1–0.7)**
- Next.js 16 + TypeScript strict + Tailwind 4, свои UI-компоненты (кнопка, поле, уведомление), шрифты Manrope + Archivo Black локально.
- Миграция `20261012000001_organizations.sql`: фирмы, участники, профили, RLS, `create_organization`, права только на нужные колонки.
- Тест безопасности базы (13 проверок): фирма A не видит/не меняет фирму B, нельзя добавить себя в чужую фирму, нельзя поменять план, нельзя удалить владельца. Работает в PGlite без Docker.
- Вход, регистрация (с согласием), сброс и смена пароля, выход, `/auth/callback`; `proxy.ts` пускает на закрытые страницы только после входа; защита от редиректа на чужой сайт.
- Создание фирмы после регистрации (`/firma`) с выбором пресета.
- Оболочка: боковое меню (компьютер), нижняя панель (телефон), экраны Dzisiaj (чек-лист 5 шагов), Leady, Kalendarz, Dokumenty, Ustawienia — пустые состояния честно помечены «Wkrótce».
- CI GitHub Actions: check + build + e2e + проверка, что секретный ключ не попал в браузер.

**Проверено**
- `npm run check`: 36 тестов ✅ (unit + RLS); `npm run build` ✅; Playwright 8/8 ✅ (компьютер 1440 и телефон 390).
- Скриншоты экранов входа, Dzisiaj, Ustawienia (светлая и тёмная тема) просмотрены.
- Не проверено вживую: регистрация с настоящим Supabase (нет проекта) → задача 0.10.

**Решения** — `docs/decisions.md` 010.

**Следующий шаг**
1. Иван: создать бесплатный проект Supabase (инструкция в README, ~5 минут) → задача 0.10.
2. Агент: этап 1, задача 1.1 (миграция лидов, этапов, каналов) — можно начинать и без ключей, тесты работают в PGlite.

## 2026-10-12 · Claude · Бесплатный старт

- Хостинг заменён: Vercel → Google Cloud Run (бесплатный уровень), приём лидов и уведомления — Supabase Edge Functions. Stripe, SMS, ИИ, входящая почта — отложены до 5–10 клиентов. Подробно: `docs/decisions.md` 009.

## 2026-10-12 · Claude · Старт проекта

**Сделано**
- Создана папка `crm-web/` с документацией: продукт и сегменты, архитектура, модель данных, roadmap (этапы 0–5), движок документов, каналы, уведомления, UX, безопасность/RODO, план миграции с Apps Script v39, журнал решений.
- `AGENTS.md` (правила для агентов), `MASTER_PROMPT.md` (промт для нового чата).
- Кода ещё нет. Git-репозиторий ещё не создан.

**Решения** — см. `docs/decisions.md` 001–008.

**Следующий шаг**
1. `git init` в `crm-web/`, первый коммит с документацией.
2. Задача 0.1 из `docs/03-roadmap.md`: каркас Next.js.
3. Ивану параллельно: создать аккаунт Supabase (регион Frankfurt), позже Google Cloud (решение 009 — старт за 0 zł); начать Meta Business Verification (задача 0.8).

## 2026-11-12 (вечер) — UI/UX по списку владельца

Сделано и выкачено (`339ef81`, `fc5c547`, `0768bf7`):
- шапка экранов: название раздела сверху убрано, «Aktualizacje na żywo» тоже;
- боковое меню: `Źródła leadów`, `Powiadomienia`, `Import` только в «Ustawienia», дублей нет;
- `Pulpit`: убраны «Kolejka», «Na dziś», «Śr. czas reakcji», «Twoje otwarte»; добавлены три
  графика (`public.dashboard_charts`);
- ждущие ответа лиды — первыми в списке лидов;
- поиск по лидам работает по мере ввода;
- выпадающий список рисуется порталом — его больше не режут карточки;
- кольцо фокуса переведено на цвет акцента;
- календарь стал списком дат вместо сетки месяца;
- «Statystyka»: убраны воронка и блок просроченных платежей;
- карточка лида: дорожка этапов вместо списка, вкладки Dane/Dokumenty/Płatności/Historia,
  цветные метки у групп полей.

### Следующий шаг
1. Разделение `Leady / Klienci / Umowy` (решает дубли при повторной подписи).
2. Отправка умовы клиенту из карточки.
3. Панель рассылок с предпросмотром (перенос из бота, `docs/TASK_2026-11-12.md`, раздел 2).


## 2026-12-14 — Kabinet Adama: dane zgłoszenia i formularz nowego leada
- Karta leada (real-estate): blok „Zgłoszenie ze strony” — dane z kreatora strony (kapitał, rata, oprocentowanie, bank, budżet…) z polskimi etykietami i kwotami w zł oraz obiekty, o które pytał klient (link do /nieruchomosci/[id]). Wcześniej `custom_fields` były zapisane, ale niewidoczne.
- „Nowy lead” dla real-estate: pola dopasowane do agenta (imię, telefon, e-mail, miejscowość, budżet, temat zapytania) zamiast pól weselnych.

## 2026-12-14 — Kabinet Adama: pulpit, lista, zamykanie leadów, źródła
- Lista leadów: wiek zgłoszenia, „Czeka na oddzwonienie” (>2 h bez kontaktu), szybkie przyciski Zadzwoń / SMS.
- Pulpit agenta: „Do oddzwonienia”, lejek po etapach, sukcesy miesiąca z prowizją, utracone w miesiącu.
- Zamykanie leada: Sukces (prowizja/wartość), Utracone (powód), Wznów — z notatką w historii i wynikiem w karcie.
- „Nowy lead”: wybór źródła (Telefon, Polecenie, Otodom, Instagram, Spotkanie, Inne).
- Oferta ze strony widoczna w karcie leada (bez dublowania pól technicznych).

## Adam: заявки только по телефону + учёт рекламы + Telegram-формат
- Сайт: мастер-формы (wizard) удалены, везде только телефон + согласие; заявка уходит в CRM с темой и UTM.
- CRM: на лиде видно рекламу (источник/кампания), на «Dzisiaj» карточка «Skąd zapytania (30 dni)».
- Telegram: короткий формат уведомления для недвижимости (тема, телефон, источник, кампания), без кнопки «Wyślij ofertę». Email отложен.

## Adam: новый сайт на главном домене agentwkapeluszu.pl
- Главная `/` = новый hero «Halo, kredyt?» + лендинг (калькулятор рефинансирования, видео, отзывы, FAQ, форма имя+телефон).
- Новые страницы в том же стиле: poradnik, nieruchomości, o mnie, 4 городские страницы рефинансирования, polityka prywatności, RODO, 404.
- Редиректы 308: калькуляторы и /kalkulatory → /#oszczednosc, /oferta/* → / или /nieruchomosci, /bezplatna-konsultacja → /#kontakt, /nowa/* → корень.
- SEO: index (кроме документов и 404), canonical, Open Graph, JSON-LD (ProfessionalService, FAQPage на городах), новый sitemap (29 адресов).
- Ассеты остаются в /nowa/ (app.js, styles.css, pages.css, widgets.js, adam.webp).

## Adam: спокойнее акцент
- Оранжевый #ff4829 → терракотовый #bd4f35 (остальной интерфейс без изменений).

## Adam: быстрее загрузка + кнопка в hero
- Загрузочный экран в 2 раза быстрее.
- На телефоне проценты в бежевом блоке меньше, под ними кнопка «Zmniejsz ratę kredytu» со стрелкой → форма (#kontakt); круглая кнопка сверху справа на телефоне убрана.

## Adam: калькулятор без «процента после»
- Клиент вводит только остаток, срок и своё текущее оprocentowanie; новое берётся как ориентир 6,5% (MARKET_RATE в landing.tsx) с пояснением.
- Если ставка клиента уже ≤ 6,5% — подсказка позвонить и проверить маржу.

## Adam: отступы и футер
- ПК: Адам опущен до ленты, подпись «Poradnik 01» не прилипает к KREDYT?.
- Отступы между блоками меньше (было до 300 px, стало до 200 px).
- Футер: «Halo, Adam?» меньше; на ПК текст и форма в одном ряду, на телефоне друг под другом.

## Adam: лента без щели под фото
- На ПК фото Адама уходит под ленту ещё на 26 px — щели между Адамом и лентой нет на любом экране.

## Новая CRM Адама: agentwkapeluszu.pl/crm (решение 068)
- Три раздела: **Kampanie** (wydatki, leady z reklam, koszt leada, klienci; zgłoszenia dzień po dniu; tabela kampanii; źródła), **Leady** (lista, filtry Nowe/Z zadaniami, szukaj; okno leada: telefon, e-mail, wiadomość, zadania, notatki, «Zadzwoń»), **Ustawienia** (konta Meta/Google, wydatki ręcznie, motyw i kolory, wyloguj).
- Wygląd w stylu Corbel, jasny i ciemny motyw, 4 palety; telefon — dok na dole.
- Dane i zapis — przez istniejące tabele i akcje OWO CRM; nowych tabel nie ma.
- Sprawdzone lokalnie na 390 i 1440 px: bez przewijania w bok, bez błędów; notatka, zadanie i «zrobione» zapisują się w bazie.
- Pobieranie wydatków z Meta/Google zacznie działać po dodaniu kluczy API na serwerze (META_ACCESS_TOKEN, GOOGLE_ADS_*).

## CRM Адама: статусы, заработок, редактирование (решение 070)
- 4 статуса лида, фильтры по ним; поле «Zarobiono, zł» для статуса «Grosze zarobione», сумма видна в списке и в «Kampanie».
- В окне лида: «Edytuj» (имя, телефон, e-mail) и «Usuń leada» с подтверждением.
- Задачи без сроков, по умолчанию только «Skontaktować się»; служебные тексты заявок скрыты.
- Цвета сайта Адама по умолчанию; в «Kampanie» периоды 7 дней / 31 день / месяц.
- Проверено на 390 и 1440 px: без ошибок и прокрутки вбок; статус и сумма сохраняются.

## CRM Адама: удаление задач, чистка старых автозадач
- У каждой задачи есть корзина «Usuń zadanie».
- Миграция 0064 удаляет у Адама все задачи, кроме «Skontaktować się».
- Вкладки статусов в «Leady» больше не налезают друг на друга (на телефоне прокручиваются вбок).

## Сайт Адама: Meta Pixel 1513796733932041
- ID пикселя вписан в сборку `build:agent`, страницы пересобраны.
- Пиксель грузится только после согласия на cookies (как и было задумано); при заявке отправляется событие Lead.
- Проверено: до согласия запросов к Meta нет, после — пиксель загружается.

## Сайт Адама: события Meta Pixel для форм и лид-магнита
- Заявка с любой формы → `Lead` (content_name = форма, content_category = form / lead_magnet).
- Лид-магнит («oddzwonię» popup): показ → `LeadMagnetView`, заявка → `Lead` + `LeadMagnetSubmit`.
- Клик по телефону → `Contact`. Проверено (без реальных заявок, запрос в CRM подменён).

## Сайт Адама: «Zmniejsz swoją ratę», новое фото, тексты Адама
- Главный заголовок «Halo, kredyt?» → «Zmniejsz swoją ratę». Новое фото Адама (фон вырезан), стоит под заголовком и не закрывает буквы.
- 8% → 6,5% — маленькие цифры рядом с заголовком; в бежевом блоке осталась только кнопка «Sprawdź, jak płacić mniej». Подписи «Refinansowanie / Niższa rata / Trójmiasto» убраны.
- Текст под заголовком — из файла Адама («Masz kredyt hipoteczny? Sprawdźmy, czy może być tańszy.» + абзац).
- Новый блок: «Czym jest refinansowanie?», «Gdzie jest haczyk?», «Czy Twój kredyt mógłby być tańszy?» (3 выгоды).
- Шаги, FAQ и финальный призыв — по текстам Адама. Калькулятор: ставка после смены банка = текущая − 1,2 п.п.
- Проверено на 390/1280/1440/1920: заголовок не налезает на фото и карточку, без прокрутки вбок.
- Правка: на телефоне 8% → 6,5% снова в бежевом блоке над кнопкой; вкладка «Kalkulator» убрана из меню.
- Правка: меню выровнено (на телефоне 3 пункта на всю ширину, на компьютере симметрично относительно логотипа).

## Сайт Адама: встречи в офисе, срок 2–5 месяцев
- Везде вместо «можно онлайн/по телефону» — встречи в офисе в Гданьске или Гдыне, телефон только для деталей и формальностей.
- FAQ: «Czy muszę przyjść do biura?» и «Ile trwa refinansowanie? — zwykle od 2 do 5 miesięcy».
- «Biuro w Sopocie» заменено на «biura w Gdańsku i Gdyni» (по тексту Адама).

## Сайт Адама: FAQ по файлу Адама, заставка с брендом
- FAQ главной = 9 вопросов из файла Адама (стоимость: wycena ~450/600 zł, hipoteka 319 zł, bonus ~1000 zł; срок 4–8 недель; офис Гданьск/Гдыня или онлайн).
- Те же цифры и формулировки — в FAQ городов и статьях (было «800 zł», «2–5 miesięcy», «tylko biuro»).
- Заставка при загрузке показывает «AGENT W KAPELUSZU», а не заголовок страницы.
- Сделаны 3 макета нового первого экрана на выбор (не на сайте).
- Первый экран заменён на вариант 3 в светлой теме: «Ta sama hipoteka. Niższa rata.», 8% → 6,5%, текст, кнопка и телефон слева; Адам на терракотовом круге справа (на телефоне — под текстом). Меню и заставка прежние.
- Убран абзац «Od dawna spłacasz…» с первого экрана.
- Первый экран: «Zmniejsz swoją ratę», серым «Masz kredyt hipoteczny? Sprawdźmy, czy może być tańszy.», без ссылки «Zadzwoń: номер»; заголовок финального блока на десктопе меньше и не заходит на форму (проверено 1280/1440/2000, 390).
- Видео: кнопка Play — белый треугольник со скруглёнными углами без фона (с лёгкой тенью).
- Новое фото Адама лучшего качества (1220×1160, прозрачный фон) на первом экране и на «O mnie».
- Калькулятор: минимум 5,5%; при 5,5–6% после смены считаем 5%, выше 6% — 5,5%; текст «Szacunkowe obniżenie… od 0,5 do nawet 5,5 p.p. i więcej».
- Калькулятор: после смены 4,5% (при 5,5–6%) и 5% (выше 6%); текст «od 1 do nawet 6 punktów procentowych i więcej».
- Блок «Zmiana banku / Haczyk»: выделения как в отзывах — красным ключевые фразы, зелёным «Ja sprawdzam…» и «z oszczędnością».
- Все кнопки «Zadzwoń» ведут на форму (#kontakt; на страницах без формы — на форму главной с автопрокруткой); нижняя плашка прячется, когда форма на экране.
- Телеграм (кабинет агента): в сообщении только имя и номер (+48 500 600 700); несколько человек в очереди — одно сообщение со списком 1., 2. и кнопками «✅ Numer 1/2»; кнопка ставит статус «Skontaktowany» в CRM и обновляет список; напоминания одним списком не чаще раза в 10 мин; кто отмечен в CRM — в список не попадает.
- Блок цифр: убрано «1 rozmowa», слева фото Адама в костюме, цифры справа. Телеграм/почта/push: ссылки для лидов агента ведут в новую CRM (/crm/leady?lead=…), в сообщении кнопка «📋 Otwórz CRM».
- Телеграм: номер в <code> — копируется одним касанием.
- CRM: карточка «Konto reklamowe» на главной — остаток (предоплата) / к оплате (карта) и лимит из Meta, обновление раз в час и по «Pobierz teraz»; меньше 100 zł — красное предупреждение. Миграция 0065 (ad_accounts.balance).
- Блок цифр: новое фото Адама в чёрном костюме, цифры слева, фото справа.
- Заголовки: межстрочный интервал больше; финальный заголовок на телефоне в 2 строки; убран зазор под фото Адама (блок цифр) и пустой пас в hero на телефоне; на подстраницах (nieruchomości, o mnie, города) у шагов анимированная линия при скролле, как на главной.
- CRM: фирма определяется по домену (lib/crm/tenant.ts), телефон и ПК видят одни данные; ссылки из уведомлений агента — на agentwkapeluszu.pl/crm. Для нового клиента — строка домен→ключ в CRM_TENANTS + домен в Railway.
- Вход в CRM: исправлен редирект /crm/firma (был на внутренний адрес сервера за прокси). Лента на телефоне поднята под фото. Бот: «👤 Numer N» открывает карточку (номер, «✅ Skontaktowano», «⬅️ Wróć do listy»).
- Стрелка к видео быстрее, без точек до линий. Формы: «Imię i nazwisko» (нужно 2 слова) + обязательный e-mail, уходит в CRM. Вход CRM: пароль на Railway принимается и как хэш, и как обычный текст (CRM_ADMIN_PASSWORD), обрезаются пробелы/кавычки.
- «Zadzwoń» → «Zostaw telefon» на кнопках и в текстах; кнопка над формой в финале убрана; новое фото Адама в hero (adam-hero.webp).
- CRM: «7 dni» больше не падает (график держал индекс дня из месяца). Лиды удаляются прямо из списка (корзина → «Usuń?»). Статусы — цветные плашки с цветным текстом. Баланс — просто текстом, без лимита. Kampanie → «Szczegóły»: показы, клики, CTR, CPC, CPM, лиды платформ vs CRM, реклама по дням, часы заявок, страницы входа; трафик/SEO — карточка «do podłączenia» (нужны GA4 и Search Console).
- CRM: логотип AWK (шляпа) вместо текста «Agent w kapeluszu» в шапке и на входе; в списке лидов убраны число заданий и корзина — удаление только в карточке лида.
- Android-приложение AWK CRM (TWA, android/): открывает agentwkapeluszu.pl/crm во весь экран, обновления — с сайта. Манифест /crm/manifest.webmanifest, иконки crm-icon-*.png, проверка домена /.well-known/assetlinks.json. Ключ подписи — не в репозитории (отдан владельцу). Исправлено: лого /crm-awk.png на домене Адама отдавалось бы 404.
- Реклама: статистика Meta/Google синхронизируется раз в час (было раз в сутки). Push-уведомления в новой CRM/приложении AWK: Ustawienia → «Konto i powiadomienia» → «Włącz powiadomienia»; новый лид и напоминания (15 мин, 2 ч), клик открывает карточку /crm/leady?lead=…; любой статус кроме «Nowy» снимает напоминания. /sw.js отдаётся на домене Адама.
- Новая иконка приложения AWK (тёмно-красный фон, белая шляпа); APK 1.1 (versionCode 2), ставится поверх старого.
- Telegram-бот удалён полностью (код, вебхук /api/telegram, настройки, grammy); миграция 0066 снимает очередь и настройки канала telegram. Уведомления — push и e-mail. APK 1.2: уведомления от имени приложения с иконкой AWK (делегирование через Chrome), значок crm-badge.png.
- APK 1.3: объявлен NotificationPermissionRequestActivity (без него запрос разрешения на уведомления зависал в Chrome-режиме). Кнопка уведомлений больше не блокирует переходы по вкладкам (без useTransition, таймаут 20 с).
- Повторные заявки с сайта: если у человека (телефон, без телефона — e-mail) есть открытый лид за 30 дней, новый лид не создаётся — в карточку пишется заметка «Ponowne zgłoszenie…», второго уведомления нет. Спам-номера (111111111, 123456789) отклоняются формой.
- Диагностика уведомлений в CRM (Ustawienia → Konto i powiadomienia): «Wyślij test» — перепривязывает устройство и шлёт тестовый push, показывает журнал последних push-доставок со статусами/ошибками.
- APK 1.4: откат делегирования уведомлений (в Chrome-режиме push доходил до телефона, но не показывался). Уведомления снова показывает браузер, как в 1.1.
