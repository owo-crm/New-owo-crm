-- 0056 · Usuwanie kabinetu (organizacji) przez właściciela kabinetu albo administratora platformy.
-- Wszystko, co należy do kabinetu, znika kaskadowo. Nieodwracalne; aplikacja prosi o wpisanie nazwy.
create function public.delete_organization_cabinet(p_organization uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (public.is_platform_admin() or public.has_role(p_organization, array['owner']::public.member_role[])) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  delete from public.organizations where id = p_organization;
end;
$$;
revoke all on function public.delete_organization_cabinet(uuid) from public, anon;
grant execute on function public.delete_organization_cabinet(uuid) to authenticated;
