-- 0057 · Abonamenty i ceny usunięte całkowicie (decyzja właściciela 2026-12-01).
-- NIEODWRACALNE: kasuje zlecenia-abonamenty, usługę «Abonament CRM», rozliczenia subskrypcji, ceny i zgłoszenia modułów.
-- Moduły zostają jako przełącznik techniczny, ale wszystkie są włączone u wszystkich kabinetów.

-- Zlecenia-abonamenty (retainer) i opłacone fakturami z dawnego systemu płatności (kaskadowo: pozycje, wykonawcy, koszty).
delete from public.agency_orders where kind = 'retainer' or stripe_invoice_id is not null;
drop function if exists public.agency_repeat_retainers(uuid, date);

-- Usługa «Abonament CRM» (system_key = 'crm') wraz z przypisaniami do klientów i leadów.
-- Systemowych usług chroni trigger (nie można ich usuwać ani zmieniać): na czas porządków go wyłączamy.
alter table public.agency_services disable trigger agency_services_protect;
delete from public.agency_services where system_key = 'crm';
update public.agency_services set kind = 'project' where kind = 'retainer';
alter table public.agency_services enable trigger agency_services_protect;

-- Subskrypcje, ceny, zdarzenia płatności i prośby o moduły.
drop table if exists public.module_requests;
drop table if exists public.billing_events;
drop table if exists public.organization_billing;
drop function if exists public.billable_seats(uuid);
drop function if exists public.set_organization_modules(uuid, text[]);

-- Wszystkie moduły włączone wszędzie.
insert into public.organization_modules (organization_id, module)
  select o.id, m.module from public.organizations o
  cross join (values ('leads'), ('channels'), ('documents'), ('payments'), ('calendar')) m(module)
  on conflict do nothing;

-- Lista kroków konfiguracji klienta bez kroku «subskrypcja opłacana».
delete from public.agency_setup_marks where step_key = 'subscription';
delete from public.agency_setup_steps where key = 'subscription';
create or replace function public.agency_setup_status(p_organization uuid, p_client uuid default null)
returns table (client_id uuid, step_key text, step_position integer, auto boolean,
               done_at timestamptz, done_by uuid, note text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not public.is_member(p_organization) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  with c as (
    select ac.id, ac.client_org_id from public.agency_clients ac
    where ac.organization_id = p_organization and (p_client is null or ac.id = p_client)
  ),
  agency_users as (select m.user_id from public.memberships m where m.organization_id = p_organization),
  facts as (
    select c.id, 'org_created'::text as k, o.created_at as ts from c join public.organizations o on o.id = c.client_org_id
    union all
    select c.id, 'service_member', min(m.created_at) from c join public.memberships m
      on m.organization_id = c.client_org_id and m.is_service group by c.id
    union all
    select c.id, 'intake_channel', min(ch.created_at) from c join public.channels ch
      on ch.organization_id = c.client_org_id and ch.type = 'website' and ch.status = 'active' group by c.id
    union all
    select c.id, 'form_connected', min(il.received_at) from c join public.intake_log il
      on il.organization_id = c.client_org_id and il.ok group by c.id
    union all
    select c.id, 'owner_invited', min(i.created_at) from c join public.invitations i
      on i.organization_id = c.client_org_id and i.role = 'owner' and i.revoked_at is null group by c.id
    union all
    select c.id, 'owner_joined', min(m.created_at) from c join public.memberships m
      on m.organization_id = c.client_org_id and m.role = 'owner' and not m.is_service
      and m.user_id not in (select au.user_id from agency_users au) group by c.id
  )
  select c.id, s.key, s.position, s.auto,
         case when s.auto then f.ts else mk.done_at end,
         case when s.auto then null else mk.done_by end,
         case when s.auto then null else mk.note end
  from c cross join public.agency_setup_steps s
  left join facts f on s.auto and f.id = c.id and f.k = s.key
  left join public.agency_setup_marks mk on not s.auto and mk.organization_id = p_organization
    and mk.client_id = c.id and mk.step_key = s.key
  -- Шаг модуля показываем, только если модуль у клиента включён (нет CRM — показываем все).
  where s.module is null or c.client_org_id is null or public.has_module(c.client_org_id, s.module)
  order by c.id, s.position;
end;
$$;
