-- 0058 · Usuwanie klienta agencji także bez leada (klient dodany ręcznie). Owner/admin; klient ze zleceniami — blokada (23503).
create function public.cabinet_delete_client(p_organization uuid, p_client uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_lead uuid;
begin
  if not public.has_role(p_organization, array['owner','admin']::public.member_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organizations where id = p_organization and industry_preset in ('agency','real-estate')) then
    raise exception 'cabinet only' using errcode = '42501';
  end if;
  if exists (select 1 from public.agency_orders where organization_id = p_organization and client_id = p_client) then
    raise exception 'client has orders' using errcode = '23503';
  end if;
  select lead_id into v_lead from public.agency_clients where organization_id = p_organization and id = p_client;
  delete from public.agency_clients where organization_id = p_organization and id = p_client;
  if v_lead is not null then
    update public.leads set deleted_at = now() where organization_id = p_organization and id = v_lead and deleted_at is null;
  end if;
end;
$$;
revoke all on function public.cabinet_delete_client(uuid, uuid) from public, anon;
grant execute on function public.cabinet_delete_client(uuid, uuid) to authenticated;
