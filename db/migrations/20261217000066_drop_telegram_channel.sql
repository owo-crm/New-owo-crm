-- 0066 · Telegram-бот убран из продукта (уведомления — push в приложении и e-mail).
-- Снимаем очередь и настройки канала telegram; схема telegram_links остаётся (данные истории),
-- но новые доставки в telegram больше не создаются, потому что настроек канала нет.
update public.notification_deliveries set status='skipped', error='telegram_removed', lease_token=null, locked_at=null
 where channel='telegram' and status in ('queued','failed','processing');
delete from public.notification_settings where channel='telegram';
create or replace function public.seed_notification_settings() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.notification_settings(organization_id,user_id,channel) select new.organization_id,new.user_id,c from unnest(array['push','email']) c;
 return new;
end;
$$;
revoke all on function public.seed_notification_settings() from public,anon,authenticated;
