-- 0059 · Motyw listów «owo» (jasna karta OWO Ads) zastępuje «navy».
alter table public.organization_mail_settings drop constraint if exists organization_mail_settings_letter_theme_check;
update public.organization_mail_settings set letter_theme = 'owo' where letter_theme = 'navy';
alter table public.organization_mail_settings
  add constraint organization_mail_settings_letter_theme_check check (letter_theme in ('light', 'dark', 'owo'));
