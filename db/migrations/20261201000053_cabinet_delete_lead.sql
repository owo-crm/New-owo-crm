-- 0053 · Usuwanie leada / klienta w kabinecie agencji i agenta (owner/admin).
-- Lead znika miękko (deleted_at). Klient bez zleceń usuwa się razem z leadem;
-- klient ze zleceniami zostaje (historia finansowa się nie kasuje) — wtedy błąd 23503.
create function public.cabinet_delete_lead(p_organization uuid, p_lead uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_client uuid;
begin
  if not public.has_role(p_organization, array['owner','admin']::public.member_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organizations where id = p_organization and industry_preset in ('agency','real-estate')) then
    raise exception 'cabinet only' using errcode = '42501';
  end if;
  select id into v_client from public.agency_clients where organization_id = p_organization and lead_id = p_lead;
  if v_client is not null then
    if exists (select 1 from public.agency_orders where organization_id = p_organization and client_id = v_client) then
      raise exception 'client has orders' using errcode = '23503';
    end if;
    delete from public.agency_clients where organization_id = p_organization and id = v_client;
  end if;
  update public.leads set deleted_at = now() where organization_id = p_organization and id = p_lead and deleted_at is null;
end;
$$;
revoke all on function public.cabinet_delete_lead(uuid, uuid) from public, anon;
grant execute on function public.cabinet_delete_lead(uuid, uuid) to authenticated;
