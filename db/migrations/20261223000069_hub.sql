-- 0069 · OWO Hub: внутренняя система трёх партнёров OWO Ads (решение 071, docs/hub/00-koncepcja.md).
-- Своя схема hub и своя фирма (slug owo-hub): данные Hub не смешиваются с CRM клиентов.
-- Вход без паролей: код на почту, только адреса из списка доступа (lib/hub/access.ts).

create schema if not exists hub;
grant usage on schema hub to authenticated, service_role;

-- Админы платформы автоматически входят во все бизнесы (решения 023, 030). Фирма Hub
-- (industry_preset 'hub') исключена: в неё попадают только партнёры, вошедшие по коду.
-- Функции заменяются ДО создания фирмы Hub, иначе триггер успел бы добавить админов.
create or replace function public.add_platform_admins() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.industry_preset = 'hub' then
    return new;
  end if;
  insert into public.memberships (organization_id, user_id, role, is_service)
  select new.id, u.id,
         case when new.industry_preset = 'agency' then 'owner'::public.member_role else 'admin'::public.member_role end,
         new.industry_preset <> 'agency'
  from auth.users u
  where u.is_platform_admin and u.id is distinct from (select auth.uid())
  on conflict do nothing;
  return new;
end;
$$;

create or replace function public.sync_platform_admin_memberships() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer; v_fixed integer;
begin
  insert into public.memberships (organization_id, user_id, role, is_service)
  select o.id, u.id,
         case when o.industry_preset = 'agency' then 'owner'::public.member_role else 'admin'::public.member_role end,
         o.industry_preset <> 'agency'
  from public.organizations o cross join auth.users u
  where u.is_platform_admin and o.industry_preset <> 'hub'
  on conflict do nothing;
  get diagnostics v_count = row_count;
  update public.memberships m set role = 'owner', is_service = false
  from public.organizations o, auth.users u
  where o.id = m.organization_id and u.id = m.user_id
    and o.industry_preset = 'agency' and u.is_platform_admin
    and (m.role <> 'owner' or m.is_service);
  get diagnostics v_fixed = row_count;
  return v_count + v_fixed;
end;
$$;
revoke all on function public.sync_platform_admin_memberships() from public, anon, authenticated;

insert into public.organizations (name, slug, industry_preset)
values ('OWO Ads', 'owo-hub', 'hub')
on conflict (slug) do nothing;

-- ───────────────────────── Коды входа ─────────────────────────
-- Только сервер (asService): RLS включён, политик для authenticated нет.
create table hub.login_codes (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  email            text not null check (email = lower(email) and char_length(email) <= 254),
  code_hash        text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  attempts         integer not null default 0 check (attempts >= 0),
  created_at       timestamptz not null default now(),
  expires_at       timestamptz not null,
  used_at          timestamptz
);
create index login_codes_email_idx on hub.login_codes (organization_id, email, created_at desc);
alter table hub.login_codes enable row level security;
revoke all on hub.login_codes from anon, authenticated;

-- ───────────────────────── Профили партнёров ─────────────────────────
-- Имя, фамилия, должность, телефон: из них собираются подпись письма и карточки в Hub.
create table hub.profiles (
  organization_id  uuid not null,
  user_id          uuid not null references auth.users (id) on delete cascade,
  -- Копия адреса входа: auth.users закрыта для роли authenticated, а команде адрес нужен.
  email            text not null check (email = lower(email) and char_length(email) <= 254),
  first_name       text not null default '' check (char_length(first_name) <= 60),
  last_name        text not null default '' check (char_length(last_name) <= 80),
  title            text not null default '' check (char_length(title) <= 80),
  phone            text not null default '' check (char_length(phone) <= 32),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  primary key (organization_id, user_id),
  foreign key (organization_id, user_id)
    references public.memberships (organization_id, user_id) on delete cascade
);
create trigger hub_profiles_updated_at before update on hub.profiles
  for each row execute function public.set_updated_at();

alter table hub.profiles enable row level security;
create policy "members read hub profiles" on hub.profiles
  for select to authenticated using ((select public.is_member(organization_id)));
create policy "members update own hub profile" on hub.profiles
  for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member(organization_id)))
  with check (user_id = (select auth.uid()) and (select public.is_member(organization_id)));

revoke all on hub.profiles from anon, authenticated;
grant select on hub.profiles to authenticated;
grant update (first_name, last_name, title, phone) on hub.profiles to authenticated;
