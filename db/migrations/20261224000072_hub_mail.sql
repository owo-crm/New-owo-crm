-- 0072 · OWO Hub: poczta (решение 075, docs/hub/00-koncepcja.md раздел 2.3).
-- Все партнёры видят все ящики. Почтовый сервис ещё не подключён: у ящиков provider = 'none',
-- отправка из Hub в этом состоянии невозможна (письмо остаётся черновиком).
-- provider = 'demo' ставит только скрипт примерных данных для локальной базы: письма никуда не уходят.

-- ───────────────────────── Ящики ─────────────────────────
create table hub.mail_boxes (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  address          text not null check (address = lower(address) and char_length(address) <= 254),
  kind             text not null check (kind in ('personal', 'shared', 'system')),
  provider         text not null default 'none' check (provider in ('none', 'demo')),
  position         integer not null default 0,
  created_at       timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, address)
);

insert into hub.mail_boxes (organization_id, address, kind, position)
select o.id, b.address, b.kind, b.position
from public.organizations o
cross join (values
  ('nikon@owoads.com', 'personal', 1),
  ('ivan@owoads.com', 'personal', 2),
  ('artem@owoads.com', 'personal', 3),
  ('kontakt@owoads.com', 'shared', 4),
  ('raporty@owoads.com', 'system', 5)
) as b (address, kind, position)
where o.slug = 'owo-hub';

-- ───────────────────────── Шаблоны ─────────────────────────
-- Меняется только тема и текст; шапка (логотип), подпись и футер общие, в коде (lib/hub/mail/letter.ts).
create table hub.mail_templates (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  name             text not null check (char_length(name) between 1 and 80),
  category         text not null default 'other'
                     check (category in ('offer', 'followup', 'onboarding', 'report', 'other')),
  subject          text not null default '' check (char_length(subject) <= 200),
  body_html        text not null default '' check (char_length(body_html) <= 100000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (organization_id, id)
);
create trigger hub_mail_templates_updated_at before update on hub.mail_templates
  for each row execute function public.set_updated_at();

insert into hub.mail_templates (organization_id, name, category, subject, body_html)
select o.id, s.name, s.category, s.subject, s.body
from public.organizations o
cross join (values
  ('Odpowiedź na ofertę', 'offer', 'Oferta dla {firma}',
   '<p>Cześć <span data-field="imie">{imię}</span>,</p><p>dziękuję za szybką odpowiedź.</p><p></p><p>Jeśli coś jest niejasne, po prostu odpisz albo zadzwoń.</p><p>Pozdrawiam,</p>'),
  ('Oferta po rozmowie', 'offer', 'Oferta dla {firma}',
   '<p>Cześć <span data-field="imie">{imię}</span>,</p><p>dziękuję za rozmowę. W załączniku wysyłam ofertę dla <span data-field="firma">{firma}</span>.</p><p></p><p>Daj znać, czy taki zakres Wam odpowiada. Jeśli tak, od razu ustalimy termin startu.</p><p>Pozdrawiam,</p>'),
  ('Przypomnienie o ofercie', 'followup', 'Oferta dla {firma}, krótkie pytanie',
   '<p>Cześć <span data-field="imie">{imię}</span>,</p><p>wracam do oferty sprzed kilku dni. Czy udało się na nią spojrzeć?</p><p>Jeśli coś trzeba zmienić, napisz wprost, co nie pasuje, a przygotuję poprawioną wersję.</p><p>Pozdrawiam,</p>'),
  ('Start współpracy: dostępy', 'onboarding', '{firma}: dostępy potrzebne na start',
   '<p>Cześć <span data-field="imie">{imię}</span>,</p><p>żeby ruszyć z kampanią, potrzebujemy trzech dostępów:</p><ul><li>strona na Facebooku i konto na Instagramie,</li><li>konto reklamowe Meta albo Google Ads,</li><li>strona internetowa (żeby dodać pomiar).</li></ul><p>Haseł nie wysyłaj mailem. Wystarczy zaproszenie na mój adres, a jeśli wolisz, zrobimy to razem przez telefon.</p><p>Pozdrawiam,</p>'),
  ('Prośba o materiały', 'onboarding', '{firma}: zdjęcia i logo do reklam',
   '<p>Cześć <span data-field="imie">{imię}</span>,</p><p>do przygotowania reklam potrzebujemy zdjęć i logo w dobrej jakości. Najwygodniej będzie wysłać link do folderu na dysku.</p><p>Pozdrawiam,</p>')
) as s (name, category, subject, body)
where o.slug = 'owo-hub';

-- ───────────────────────── Ветки ─────────────────────────
create table hub.mail_threads (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  box_id           uuid not null,
  client_id        uuid,
  subject          text not null default '' check (char_length(subject) <= 500),
  category         text not null default 'mail' check (category in ('mail', 'report', 'notification')),
  -- Кто взял письмо из общего ящика.
  assignee_id      uuid,
  -- «Не требует ответа»: действует, пока не придёт более новое письмо.
  closed_at        timestamptz,
  last_at          timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, box_id) references hub.mail_boxes (organization_id, id) on delete cascade,
  foreign key (organization_id, client_id) references hub.clients (organization_id, id)
    on delete set null (client_id),
  foreign key (organization_id, assignee_id) references public.memberships (organization_id, user_id)
    on delete set null (assignee_id)
);
create index mail_threads_last_idx on hub.mail_threads (organization_id, last_at desc);
create index mail_threads_client_idx on hub.mail_threads (organization_id, client_id);

-- ───────────────────────── Письма ─────────────────────────
create table hub.mail_messages (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  thread_id        uuid not null,
  direction        text not null check (direction in ('in', 'out')),
  status           text not null check (status in ('received', 'draft', 'scheduled', 'sent', 'bounced')),
  from_name        text not null default '' check (char_length(from_name) <= 200),
  from_email       text not null check (char_length(from_email) <= 254),
  -- [{ "name": "Marta Wiśniewska", "email": "marta@…" }]
  recipients       jsonb not null default '[]' check (jsonb_typeof(recipients) = 'array'),
  subject          text not null default '' check (char_length(subject) <= 500),
  -- Исходящие: очищенный HTML текста без шапки и подписи. Входящие: только текст.
  body_html        text not null default '',
  body_text        text not null default '',
  author_id        uuid references auth.users (id) on delete set null,
  track            boolean not null default true,
  sent_at          timestamptz,
  scheduled_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, thread_id) references hub.mail_threads (organization_id, id) on delete cascade,
  check ((direction = 'in') = (status = 'received')),
  check ((status in ('received', 'sent', 'bounced')) = (sent_at is not null)),
  check ((status = 'scheduled') = (scheduled_at is not null))
);
create index mail_messages_thread_idx on hub.mail_messages (organization_id, thread_id, sent_at desc);
create trigger hub_mail_messages_updated_at before update on hub.mail_messages
  for each row execute function public.set_updated_at();

create function hub.touch_mail_thread() returns trigger
language plpgsql set search_path = '' as $$
begin
  update hub.mail_threads t set last_at = m.last_at
  from (select max(coalesce(sent_at, created_at)) as last_at from hub.mail_messages
         where organization_id = new.organization_id and thread_id = new.thread_id) m
  where t.organization_id = new.organization_id and t.id = new.thread_id and t.last_at is distinct from m.last_at;
  return null;
end;
$$;
create trigger hub_mail_messages_touch after insert or update of sent_at on hub.mail_messages
  for each row execute function hub.touch_mail_thread();

-- ───────────────────────── Прочитано (у каждого своё) ─────────────────────────
create table hub.mail_reads (
  organization_id  uuid not null,
  thread_id        uuid not null,
  user_id          uuid not null references auth.users (id) on delete cascade,
  read_at          timestamptz not null default now(),
  primary key (organization_id, thread_id, user_id),
  foreign key (organization_id, thread_id) references hub.mail_threads (organization_id, id) on delete cascade
);

-- ───────────────────────── Что стало с письмом ─────────────────────────
create table hub.mail_events (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  message_id       uuid not null,
  type             text not null check (type in ('sent', 'delivered', 'opened', 'clicked', 'bounced')),
  detail           text not null default '' check (char_length(detail) <= 500),
  at               timestamptz not null default now(),
  foreign key (organization_id, message_id) references hub.mail_messages (organization_id, id) on delete cascade
);
create index mail_events_message_idx on hub.mail_events (organization_id, message_id, at);

-- ───────────────────────── Файлы ─────────────────────────
-- Файл сначала загружается (message_id пуст), потом прикрепляется к черновику.
create table hub.mail_files (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  message_id       uuid,
  name             text not null check (char_length(name) between 1 and 200),
  mime             text not null check (char_length(mime) <= 120),
  size             integer not null check (size between 0 and 10485760),
  -- Картинка внутри текста письма, а не вложение.
  inline           boolean not null default false,
  content          bytea not null,
  uploaded_by      uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  foreign key (organization_id, message_id) references hub.mail_messages (organization_id, id) on delete cascade
);
create index mail_files_message_idx on hub.mail_files (organization_id, message_id);

-- ───────────────────────── Доступ ─────────────────────────
do $$
declare v_table text;
begin
  foreach v_table in array array['mail_boxes', 'mail_templates', 'mail_threads', 'mail_messages', 'mail_events', 'mail_files'] loop
    execute format('alter table hub.%I enable row level security', v_table);
    execute format('revoke all on hub.%I from anon, authenticated', v_table);
    execute format('create policy "members read %1$s" on hub.%1$I for select to authenticated using ((select public.is_member(organization_id)))', v_table);
  end loop;
  -- Ящики меняет только сервер; события пишут отправка и вебхуки.
  foreach v_table in array array['mail_templates', 'mail_threads', 'mail_messages', 'mail_events', 'mail_files'] loop
    execute format('create policy "members write %1$s" on hub.%1$I for all to authenticated using ((select public.is_member(organization_id))) with check ((select public.is_member(organization_id)))', v_table);
  end loop;
end;
$$;
grant select on hub.mail_boxes, hub.mail_templates, hub.mail_threads, hub.mail_messages, hub.mail_events, hub.mail_files to authenticated;
grant insert, update, delete on hub.mail_templates, hub.mail_threads, hub.mail_messages, hub.mail_files to authenticated;
grant insert on hub.mail_events to authenticated;

alter table hub.mail_reads enable row level security;
revoke all on hub.mail_reads from anon, authenticated;
create policy "own mail reads" on hub.mail_reads for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member(organization_id)))
  with check (user_id = (select auth.uid()) and (select public.is_member(organization_id)));
grant select, insert, update, delete on hub.mail_reads to authenticated;
