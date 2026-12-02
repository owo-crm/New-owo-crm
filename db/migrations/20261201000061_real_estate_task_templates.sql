-- 0061 · Początkowe szablony zadań na etapach dla kabinetu agenta nieruchomości (real-estate).
-- Osobny zestaw (nie kopia OWO Ads); każda organizacja dostaje własne, edytowalne szablony.
create function public.seed_real_estate_task_templates(p_organization uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Nie nadpisuje ustawień organizacji, która ma już własne szablony.
  if exists (select 1 from public.stage_task_templates where organization_id = p_organization) then return; end if;
  insert into public.stage_task_templates (organization_id, stage_key, title, due_days, auto_action, required, position)
  select p_organization, v.stage_key, v.title, v.due_days, v.auto_action, v.required, v.position
    from (values
      ('new', 'Sprawdzić zapytanie i oczekiwania klienta', 0, null, false, 0),
      ('contacted', 'Zadzwonić do klienta', 1, 'call', true, 0),
      ('consultation', 'Przeprowadzić konsultację', 3, 'meeting', true, 0),
      ('consultation', 'Zapisać notatkę z konsultacji', 3, 'note', false, 1),
      ('viewing', 'Umówić prezentację nieruchomości', 3, 'meeting', true, 0),
      ('viewing', 'Wysłać podsumowanie po prezentacji', 1, 'message', false, 1),
      ('negotiation', 'Przekazać ofertę właścicielowi', 2, 'message', true, 0),
      ('contract', 'Zebrać dokumenty do umowy', 5, null, true, 0)
    ) as v(stage_key, title, due_days, auto_action, required, position)
   where exists (select 1 from public.pipeline_stages s
                  where s.organization_id = p_organization and s.key = v.stage_key);
end;
$$;
revoke all on function public.seed_real_estate_task_templates(uuid) from public, anon, authenticated;
grant execute on function public.seed_real_estate_task_templates(uuid) to service_role;

-- Istniejące organizacje bez szablonów.
select public.seed_real_estate_task_templates(id) from public.organizations where industry_preset = 'real-estate';

create or replace function public.organization_agency_templates() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.industry_preset = 'agency' then perform public.seed_agency_task_templates(new.id);
  elsif new.industry_preset = 'real-estate' then perform public.seed_real_estate_task_templates(new.id);
  end if;
  return new;
end;
$$;
