-- 0068 · Połączenie z Google przez logowanie (OAuth) zamiast klucza konta usługi.
-- Jedno połączenie na firmę: zaszyfrowany refresh token (AES-GCM, MAIL_SECRET_KEY) i e-mail konta Google.
-- Token czyta tylko serwer (właściciel bazy) — użytkownicy nie mają dostępu do tabeli.
create table public.google_connections (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  refresh_token_enc text not null,
  email text check (email is null or char_length(email) <= 320),
  connected_by uuid,
  connected_at timestamptz not null default now()
);
alter table public.google_connections enable row level security;
revoke all on public.google_connections from anon, authenticated;
grant all on public.google_connections to service_role;
