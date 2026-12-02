-- 0060 · Usunięcie kabinetu (organizacji) tylko przez administratora platformy.
-- Właściciel kabinetu klienta nie może już usunąć swojego CRM; karta klienta agencji zostaje
-- (agency_clients.client_org_id → null przez istniejące ON DELETE SET NULL).
create or replace function public.delete_organization_cabinet(p_organization uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_platform_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  delete from public.organizations where id = p_organization;
end;
$$;
