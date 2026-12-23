-- 0073 · OWO Hub: ящики через Zoho Mail API и письма системы из Resend (решение 076).
-- Партнёр один раз входит в Zoho и даёт доступ; пароля у нас нет, токен обновления лежит
-- зашифрованным (MAIL_SECRET_KEY) в таблице, которую читает только сервер.

create table hub.mail_connections (
  id                 uuid primary key default gen_random_uuid(),
  organization_id    uuid not null references public.organizations (id) on delete cascade,
  account_id         text not null check (account_id ~ '^\d{1,30}$'),
  login              text not null check (char_length(login) <= 254),
  region             text not null check (char_length(region) <= 10),
  refresh_token_enc  text not null,
  access_token_enc   text,
  access_expires_at  timestamptz,
  inbox_id           text not null,
  sent_id            text not null,
  connected_by       uuid references auth.users (id) on delete set null,
  -- Первая загрузка: письма за последние 30 дней, порциями, пока backfilled = false.
  import_since       timestamptz not null default now() - interval '30 days',
  backfilled         boolean not null default false,
  next_sync_at       timestamptz not null default now(),
  failures           integer not null default 0,
  created_at         timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, account_id)
);
alter table hub.mail_connections enable row level security;
revoke all on hub.mail_connections from anon, authenticated;

alter table hub.mail_boxes drop constraint mail_boxes_provider_check;
alter table hub.mail_boxes
  add constraint mail_boxes_provider_check check (provider in ('none', 'demo', 'zoho', 'resend')),
  add column connection_id uuid,
  add column connected_by uuid references auth.users (id) on delete set null,
  add column synced_at timestamptz,
  -- Когда в следующий раз спросить Resend (ящик «system»). У Zoho расписание своё, в mail_connections.
  add column next_sync_at timestamptz not null default now(),
  -- auth: Zoho больше не пускает, нужно подключить заново. sync: временная ошибка, попробуем ещё.
  add column problem text not null default '' check (problem in ('', 'auth', 'sync')),
  add foreign key (organization_id, connection_id) references hub.mail_connections (organization_id, id)
    on delete set null (connection_id),
  add constraint mail_boxes_zoho_check check (provider <> 'zoho' or connection_id is not null);

alter table hub.mail_messages
  -- «<аккаунт Zoho>:<id>»: одно письмо не загружается дважды.
  add column external_id text,
  add column external_thread text,
  -- Письмо взято в отправку. Пока стоит, его нельзя отменить или отправить второй раз.
  add column sending_at timestamptz,
  add column send_attempts smallint not null default 0,
  -- unknown: связь оборвалась посреди отправки, письмо могло уйти. Само оно не повторяется.
  add column send_error text not null default ''
    check (send_error in ('', 'auth', 'rejected', 'failed', 'unknown'));
create unique index mail_messages_external_idx on hub.mail_messages (organization_id, external_id) where external_id is not null;
create index mail_messages_external_thread_idx on hub.mail_messages (organization_id, external_thread) where external_thread is not null;
create index mail_messages_due_idx on hub.mail_messages (scheduled_at) where status = 'scheduled';

-- Resend в списке отдаёт только последнее состояние письма. Если узнали о нём поздно, точного времени нет.
alter table hub.mail_events add column approx boolean not null default false;
