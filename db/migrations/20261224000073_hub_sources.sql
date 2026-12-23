-- 0073 · OWO Hub: Meta и Google подключаются один раз к Hub (решение 076).
-- Цифры лежат там же, где раньше (public.ad_accounts → ad_spend, seo_daily). Hub хранит вход Google
-- и список, какой рекламный аккаунт или сайт какому клиенту принадлежит.

-- Вход Google агентства. Только сервер (asService): RLS включён, политик для authenticated нет.
create table hub.connections (
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  provider         text not null check (provider in ('google')),
  secret_enc       text not null,
  email            text check (char_length(email) <= 320),
  connected_by     uuid references auth.users (id) on delete set null,
  connected_at     timestamptz not null default now(),
  primary key (organization_id, provider)
);
alter table hub.connections enable row level security;
revoke all on hub.connections from anon, authenticated;
grant all on hub.connections to service_role;

-- Фирма, чья CRM показывает цифры клиента. Пусто = CRM нет, цифры лежат в фирме Hub.
alter table hub.clients add column crm_organization_id uuid references public.organizations (id) on delete set null;
create unique index hub_clients_crm_idx on hub.clients (organization_id, crm_organization_id);

create table hub.client_sources (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  client_id        uuid not null,
  platform         text not null check (platform in ('meta', 'search_console')),
  -- Meta: только цифры, без act_. Search Console: адрес ресурса, как его называет Google.
  external_id      text not null check (char_length(external_id) between 1 and 200),
  ad_account_id    uuid not null unique references public.ad_accounts (id) on delete cascade,
  -- Search Console: брать данные входом Hub. false = прежний вход CRM клиента.
  use_hub          boolean not null default true,
  -- Вход Hub не сработал, данные взяты прежним входом.
  hub_error        text check (char_length(hub_error) <= 500),
  -- Аккаунт появился благодаря Hub → при отключении останавливаем загрузку. Прежние не трогаем.
  pause_on_detach  boolean not null default true,
  created_at       timestamptz not null default now(),
  -- Один аккаунт = один клиент: чужие цифры не попадут ко второму.
  unique (organization_id, platform, external_id),
  foreign key (organization_id, client_id) references hub.clients (organization_id, id) on delete cascade
);
create index hub_client_sources_client_idx on hub.client_sources (organization_id, client_id);

-- Партнёры читают; пишет только сервер после проверки, что аккаунт доступен нашему входу.
alter table hub.client_sources enable row level security;
create policy "members read client_sources" on hub.client_sources
  for select to authenticated using ((select public.is_member(organization_id)));
revoke all on hub.client_sources from anon, authenticated;
grant select on hub.client_sources to authenticated;
grant all on hub.client_sources to service_role;
