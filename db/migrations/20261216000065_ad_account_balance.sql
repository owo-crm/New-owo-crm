-- 0065 · Баланс рекламного аккаунта Meta (остаток предоплаты / к списанию / лимит), обновляется раз в час.
alter table public.ad_accounts add column if not exists balance jsonb;
alter table public.ad_accounts add column if not exists balance_at timestamptz;
