-- 0054 · Zlecenia z wieloma usługami: pozycje zlecenia (usługa, nazwa, cena każdej pozycji).
-- Kwota zlecenia = suma pozycji. Podział 65 % liczy aplikacja z właścicieli usług (proporcjonalnie do cen).
create table public.agency_order_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  order_id uuid not null,
  service_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  amount_grosze bigint not null check (amount_grosze >= 0 and amount_grosze <= 10000000000),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  foreign key (organization_id, order_id) references public.agency_orders (organization_id, id) on delete cascade,
  foreign key (organization_id, service_id) references public.agency_services (organization_id, id) on delete set null (service_id)
);
create index agency_order_items_order_idx on public.agency_order_items (organization_id, order_id, position);
alter table public.agency_order_items enable row level security;
create policy "members read" on public.agency_order_items for select to authenticated using (public.is_member(organization_id));
create policy "members write" on public.agency_order_items for insert to authenticated with check (public.is_member(organization_id));
create policy "members update" on public.agency_order_items for update to authenticated using (public.is_member(organization_id)) with check (public.is_member(organization_id));
create policy "members delete" on public.agency_order_items for delete to authenticated using (public.is_member(organization_id));
revoke all on public.agency_order_items from anon, authenticated;
grant select, insert, delete on public.agency_order_items to authenticated;
grant update (title, amount_grosze, position, service_id) on public.agency_order_items to authenticated;
grant all on public.agency_order_items to service_role;

-- Istniejące zlecenia: jedna pozycja = dotychczasowa usługa/tytuł/kwota.
insert into public.agency_order_items (organization_id, order_id, service_id, title, amount_grosze, position)
select organization_id, id, service_id, title, amount_grosze, 0 from public.agency_orders;

-- «Powtórz abonamenty»: kopiuje też pozycje i usługę (naprawia znany brak kopiowania service_id).
create or replace function public.agency_repeat_retainers(p_organization uuid, p_month date)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  v_month date := date_trunc('month', p_month)::date;
  v_prev date := (date_trunc('month', p_month) - interval '1 month')::date;
  v_names text[] := array['styczeń','luty','marzec','kwiecień','maj','czerwiec','lipiec','sierpień','wrzesień','październik','listopad','grudzień'];
  v_count integer := 0;
  v_new uuid;
  r public.agency_orders;
begin
  for r in
    select o.* from public.agency_orders o
    where o.organization_id = p_organization and o.kind = 'retainer' and o.period_month = v_prev
      and o.status <> 'cancelled'
      and not exists (select 1 from public.agency_orders x where x.organization_id = p_organization and x.repeated_from = o.id)
    order by o.created_at
  loop
    insert into public.agency_orders (organization_id, client_id, title, kind, amount_grosze, direct_costs_grosze,
      ad_budget_grosze, sold_by, period_month, status, due_date, note, repeated_from, created_by, work_basis)
    values (p_organization, r.client_id,
      replace(r.title, v_names[extract(month from v_prev)::int], v_names[extract(month from v_month)::int]),
      'retainer', r.amount_grosze, r.direct_costs_grosze, r.ad_budget_grosze, r.sold_by, v_month, 'draft',
      (r.due_date + interval '1 month')::date, r.note, r.id, (select auth.uid()), r.work_basis)
    returning id into v_new;
    -- Wiersz wykonawcy zakłada trigger przy service_id; ręczne wiersze kopiujemy tylko bez usługi.
    if r.service_id is not null then
      update public.agency_orders set service_id = r.service_id where organization_id = p_organization and id = v_new;
    else
      insert into public.agency_order_work (organization_id, order_id, user_id, hours, note)
        select p_organization, v_new, w.user_id, w.hours, w.note from public.agency_order_work w
        where w.organization_id = p_organization and w.order_id = r.id;
    end if;
    insert into public.agency_order_items (organization_id, order_id, service_id, title, amount_grosze, position)
      select p_organization, v_new, i.service_id,
             replace(i.title, v_names[extract(month from v_prev)::int], v_names[extract(month from v_month)::int]),
             i.amount_grosze, i.position
        from public.agency_order_items i where i.organization_id = p_organization and i.order_id = r.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.agency_repeat_retainers(uuid, date) from public, anon;
grant execute on function public.agency_repeat_retainers(uuid, date) to authenticated;
