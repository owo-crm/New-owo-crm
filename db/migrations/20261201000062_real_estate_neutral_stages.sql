-- 0062 · Etapy kabinetu agenta pasują i do zakupu mieszkania, i do refinansowania kredytu.
-- Zmieniamy tylko nazwy domyślne (organizacja, która ustawiła własne, zostaje bez zmian);
-- klucze etapów (viewing, negotiation) pozostają, więc historia i statystyki się nie zmieniają.
update public.pipeline_stages s set label_pl = 'Prezentacja / analiza'
 where s.key = 'viewing' and s.label_pl = 'Prezentacja nieruchomości'
   and exists (select 1 from public.organizations o where o.id = s.organization_id and o.industry_preset = 'real-estate');
update public.pipeline_stages s set label_pl = 'Oferta / wniosek'
 where s.key = 'negotiation' and s.label_pl = 'Negocjacje'
   and exists (select 1 from public.organizations o where o.id = s.organization_id and o.industry_preset = 'real-estate');

update public.stage_task_templates t set title = 'Umówić prezentację lub analizę kredytu'
 where t.stage_key = 'viewing' and t.title = 'Umówić prezentację nieruchomości'
   and exists (select 1 from public.organizations o where o.id = t.organization_id and o.industry_preset = 'real-estate');
update public.stage_task_templates t set title = 'Wysłać podsumowanie po spotkaniu'
 where t.stage_key = 'viewing' and t.title = 'Wysłać podsumowanie po prezentacji'
   and exists (select 1 from public.organizations o where o.id = t.organization_id and o.industry_preset = 'real-estate');
update public.stage_task_templates t set title = 'Przygotować ofertę lub wniosek do banku'
 where t.stage_key = 'negotiation' and t.title = 'Przekazać ofertę właścicielowi'
   and exists (select 1 from public.organizations o where o.id = t.organization_id and o.industry_preset = 'real-estate');
update public.stage_task_templates t set title = 'Zebrać dokumenty (umowa lub wniosek kredytowy)'
 where t.stage_key = 'contract' and t.title = 'Zebrać dokumenty do umowy'
   and exists (select 1 from public.organizations o where o.id = t.organization_id and o.industry_preset = 'real-estate');

-- Nowe organizacje dostają te same nazwy zadań.
create or replace function public.seed_real_estate_task_templates(p_organization uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.stage_task_templates where organization_id = p_organization) then return; end if;
  insert into public.stage_task_templates (organization_id, stage_key, title, due_days, auto_action, required, position)
  select p_organization, v.stage_key, v.title, v.due_days, v.auto_action, v.required, v.position
    from (values
      ('new', 'Sprawdzić zapytanie i oczekiwania klienta', 0, null, false, 0),
      ('contacted', 'Zadzwonić do klienta', 1, 'call', true, 0),
      ('consultation', 'Przeprowadzić konsultację', 3, 'meeting', true, 0),
      ('consultation', 'Zapisać notatkę z konsultacji', 3, 'note', false, 1),
      ('viewing', 'Umówić prezentację lub analizę kredytu', 3, 'meeting', true, 0),
      ('viewing', 'Wysłać podsumowanie po spotkaniu', 1, 'message', false, 1),
      ('negotiation', 'Przygotować ofertę lub wniosek do banku', 2, 'message', true, 0),
      ('contract', 'Zebrać dokumenty (umowa lub wniosek kredytowy)', 5, null, true, 0)
    ) as v(stage_key, title, due_days, auto_action, required, position)
   where exists (select 1 from public.pipeline_stages s
                  where s.organization_id = p_organization and s.key = v.stage_key);
end;
$$;
