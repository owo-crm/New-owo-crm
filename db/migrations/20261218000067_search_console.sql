-- 0067 · Google Search Console: widoczność strony klienta w Google (średnia pozycja, wyświetlenia, kliknięcia).
-- Strona to „konto” w ad_accounts (platform = 'search_console', external_id = właściwość SC,
-- np. „sc-domain:agentwkapeluszu.pl” albo „https://agentwkapeluszu.pl/”). Dane dzienne — seo_daily.
-- Dostęp: konto usługi Google (GOOGLE_SC_CLIENT_EMAIL / GOOGLE_SC_PRIVATE_KEY) dodane jako użytkownik w SC klienta.

alter table public.ad_accounts drop constraint if exists ad_accounts_platform_check;
alter table public.ad_accounts add constraint ad_accounts_platform_check
  check (platform in ('meta', 'google', 'manual', 'search_console'));
alter table public.ad_accounts drop constraint if exists ad_accounts_external_id_check;
alter table public.ad_accounts add constraint ad_accounts_external_id_check
  check (char_length(external_id) <= 200);

create table public.seo_daily (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  ad_account_id uuid not null,
  date date not null,
  clicks bigint not null default 0 check (clicks >= 0),
  impressions bigint not null default 0 check (impressions >= 0),
  -- Średnia pozycja ważona wyświetleniami (jak w raporcie SC); null, gdy brak wyświetleń.
  position numeric(6, 2) check (position is null or position >= 0),
  updated_at timestamptz not null default now(),
  primary key (ad_account_id, date),
  foreign key (organization_id, ad_account_id) references public.ad_accounts(organization_id, id) on delete cascade
);
create index seo_daily_org_date_idx on public.seo_daily (organization_id, date);

alter table public.seo_daily enable row level security;
create policy "members read" on public.seo_daily for select to authenticated using (public.is_member(organization_id));
revoke all on public.seo_daily from anon, authenticated;
grant select on public.seo_daily to authenticated;
grant all on public.seo_daily to service_role;

-- Stan mapy witryny z SC (błędy/ostrzeżenia, ostatnie pobranie przez Google) — jak balance dla Meta.
alter table public.ad_accounts add column if not exists seo_status jsonb;
