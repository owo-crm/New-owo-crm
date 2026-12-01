-- 0055 · Tema listów «navy» (granat z logo OWO Ads). Kabinety agencji i agenta dostają ją domyślnie.
alter table public.organization_mail_settings drop constraint if exists organization_mail_settings_letter_theme_check;
alter table public.organization_mail_settings
  add constraint organization_mail_settings_letter_theme_check check (letter_theme in ('light', 'dark', 'navy'));
update public.organization_mail_settings s set letter_theme = 'navy'
  where exists (select 1 from public.organizations o where o.id = s.organization_id and o.industry_preset in ('agency', 'real-estate'))
    and s.letter_theme = 'light';
