-- 0070 · OWO Hub: клиенты, их контакты и быстрые ссылки (задача H.2, решение 073).

create table hub.clients (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  name             text not null check (name = btrim(name) and char_length(name) between 1 and 120),
  -- Одна строка: чем занимается и где («Mobilny bar, Gdynia»).
  about            text not null default '' check (char_length(about) <= 160),
  -- Кто ведёт клиента. Ушёл человек → клиент остаётся без ведущего.
  owner_id         uuid,
  -- Сколько шагов до запуска рекламы закрыто: 0 = ждём первую встречу, 7 = реклама работает.
  stage            smallint not null default 0 check (stage between 0 and 7),
  stage_since      timestamptz not null default now(),
  archived_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, owner_id)
    references hub.profiles (organization_id, user_id) on delete set null (owner_id)
);
create index hub_clients_owner_idx on hub.clients (organization_id, owner_id);
create trigger hub_clients_updated_at before update on hub.clients
  for each row execute function public.set_updated_at();

-- Сменился этап → отсчёт «сколько дней на этапе» начинается заново.
create or replace function hub.touch_client_stage() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.stage_since := now();
  return new;
end;
$$;
create trigger hub_clients_stage_since before update of stage on hub.clients
  for each row when (old.stage is distinct from new.stage) execute function hub.touch_client_stage();

create table hub.client_contacts (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  client_id        uuid not null,
  name             text not null check (name = btrim(name) and char_length(name) between 1 and 120),
  role             text not null default '' check (char_length(role) <= 80),
  email            text not null default '' check (email = lower(email) and char_length(email) <= 254),
  phone            text not null default '' check (char_length(phone) <= 32),
  created_at       timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, client_id) references hub.clients (organization_id, id) on delete cascade
);
create index hub_client_contacts_client_idx on hub.client_contacts (organization_id, client_id);
-- По адресу почта узнаёт, от какого клиента письмо.
create index hub_client_contacts_email_idx on hub.client_contacts (organization_id, email) where email <> '';

create table hub.client_links (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  client_id        uuid not null,
  kind             text not null check (kind in
                     ('site', 'crm', 'meta_ads', 'google_ads', 'analytics', 'search_console', 'drive', 'figma', 'hosting', 'other')),
  url              text not null check (url ~ '^https?://' and char_length(url) <= 2000),
  -- Подпись нужна только для «other».
  label            text not null default '' check (char_length(label) <= 60),
  created_at       timestamptz not null default now(),
  unique (organization_id, client_id, kind),
  foreign key (organization_id, client_id) references hub.clients (organization_id, id) on delete cascade
);

-- Все трое партнёров видят и меняют всё; другие фирмы ничего (RLS по участию в фирме Hub).
do $$
declare v_table text;
begin
  foreach v_table in array array['clients', 'client_contacts', 'client_links'] loop
    execute format('alter table hub.%I enable row level security', v_table);
    execute format(
      'create policy "members manage %1$s" on hub.%1$I for all to authenticated
         using ((select public.is_member(organization_id)))
         with check ((select public.is_member(organization_id)))', v_table);
    execute format('revoke all on hub.%I from anon, authenticated', v_table);
    execute format('grant select, insert, update, delete on hub.%I to authenticated', v_table);
  end loop;
end;
$$;
