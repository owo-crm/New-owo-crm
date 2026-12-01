-- 0051 · Kabinet agencji (OWO Ads): zadania z wykonawcą i terminem, szablony zadań na etapach,
-- zarządzanie etapami lejka. Dotyczy tylko organizacji z presetem 'agency'; inne presety bez zmian.

alter table public.lead_tasks
  add column assigned_to uuid,
  add column stage_key text,
  add column required boolean not null default false,
  add column auto_action text check (auto_action in ('call','meeting','message','note','order')),
  add column template_id uuid,
  add column created_by uuid references auth.users(id) on delete set null;

-- Wykonawca musi należeć do tej samej firmy.
alter table public.lead_tasks
  add constraint lead_tasks_assignee_fk foreign key (organization_id, assigned_to)
  references public.memberships (organization_id, user_id) on delete set null (assigned_to);
create index lead_tasks_assignee_idx on public.lead_tasks (organization_id, assigned_to, due_at) where done_at is null;
create index lead_tasks_stage_idx on public.lead_tasks (organization_id, lead_id, stage_key);

grant update (due_at, title, done_at, assigned_to, required) on public.lead_tasks to authenticated;

-- ───────── Szablony zadań na etapach ─────────
create table public.stage_task_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  stage_key text not null,
  title text not null check (char_length(title) between 1 and 200),
  assignee_user_id uuid,
  due_days integer not null default 1 check (due_days between 0 and 365),
  auto_action text check (auto_action in ('call','meeting','message','note','order')),
  required boolean not null default false,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, stage_key) references public.pipeline_stages (organization_id, key) on delete cascade,
  foreign key (organization_id, assignee_user_id) references public.memberships (organization_id, user_id)
    on delete set null (assignee_user_id)
);
create index stage_task_templates_stage_idx on public.stage_task_templates (organization_id, stage_key, position);
alter table public.stage_task_templates enable row level security;
create policy "members read templates" on public.stage_task_templates for select to authenticated
  using (public.is_member(organization_id));
create policy "admins write templates" on public.stage_task_templates for all to authenticated
  using (public.has_role(organization_id, array['owner','admin']::public.member_role[]))
  with check (public.has_role(organization_id, array['owner','admin']::public.member_role[]));
grant select, insert, update, delete on public.stage_task_templates to authenticated;
grant all on public.stage_task_templates to service_role;

-- ───────── Zadania z szablonu przy wejściu leada na etap ─────────
create function public.instantiate_stage_tasks(p_organization uuid, p_lead uuid, p_stage text)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  if not exists (select 1 from public.organizations where id = p_organization and industry_preset = 'agency') then
    return 0;
  end if;
  -- Idempotentnie: ten sam szablon nie tworzy drugiego otwartego zadania na tym leadzie.
  insert into public.lead_tasks (organization_id, lead_id, title, due_at, assigned_to, stage_key, required, auto_action, template_id)
  select p_organization, p_lead, t.title,
         (date_trunc('day', now() at time zone 'Europe/Warsaw') + make_interval(days => t.due_days) + interval '17 hours') at time zone 'Europe/Warsaw',
         t.assignee_user_id, p_stage, t.required, t.auto_action, t.id
    from public.stage_task_templates t
   where t.organization_id = p_organization and t.stage_key = p_stage
     and not exists (select 1 from public.lead_tasks x
                      where x.organization_id = p_organization and x.lead_id = p_lead
                        and x.template_id = t.id and x.done_at is null)
   order by t.position;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.instantiate_stage_tasks(uuid,uuid,text) from public, anon, authenticated;

create function public.leads_stage_tasks() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.stage_key is distinct from old.stage_key then
    perform public.instantiate_stage_tasks(new.organization_id, new.id, new.stage_key);
  end if;
  return null;
end;
$$;
revoke all on function public.leads_stage_tasks() from public, anon, authenticated;
create trigger leads_stage_tasks after insert or update of stage_key on public.leads
  for each row execute function public.leads_stage_tasks();

-- ───────── Domyślne szablony dla agencji ─────────
create function public.seed_agency_task_templates(p_organization uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.stage_task_templates where organization_id = p_organization) then return; end if;
  insert into public.stage_task_templates (organization_id, stage_key, title, due_days, auto_action, required, position) values
    (p_organization, 'new', 'Sprawdzić zapytanie i dane kontaktowe', 0, null, false, 0),
    (p_organization, 'contacted', 'Zadzwonić do klienta', 1, 'call', true, 0),
    (p_organization, 'contacted', 'Wysłać wiadomość po rozmowie', 1, 'message', false, 1),
    (p_organization, 'meeting', 'Przeprowadzić spotkanie', 3, 'meeting', true, 0),
    (p_organization, 'meeting', 'Zapisać notatkę ze spotkania', 3, 'note', false, 1),
    (p_organization, 'offer_sent', 'Wysłać ofertę', 2, 'message', true, 0),
    (p_organization, 'offer_sent', 'Przypomnieć o ofercie', 5, 'call', false, 1)
  on conflict do nothing;
end;
$$;
revoke all on function public.seed_agency_task_templates(uuid) from public, anon, authenticated;
grant execute on function public.seed_agency_task_templates(uuid) to service_role;

select public.seed_agency_task_templates(id) from public.organizations where industry_preset = 'agency';

create function public.organization_agency_templates() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.industry_preset = 'agency' then perform public.seed_agency_task_templates(new.id); end if;
  return new;
end;
$$;
revoke all on function public.organization_agency_templates() from public, anon, authenticated;
-- Nazwa po 'organization_lead_stages' (alfabetycznie), więc etapy już istnieją.
create trigger organization_lead_templates after insert on public.organizations
  for each row execute function public.organization_agency_templates();

-- ───────── Zarządzanie etapami (owner/admin kabinetu agencji) ─────────
create function public.agency_stage_guard(p_organization uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role(p_organization, array['owner','admin']::public.member_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organizations where id = p_organization and industry_preset = 'agency') then
    raise exception 'agency only' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.agency_stage_guard(uuid) from public, anon, authenticated;

-- Nowy etap trafia przed etapy końcowe (won/lost), żeby lejek zachował sens.
create function public.agency_stage_add(p_organization uuid, p_label text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_key text := 'st_' || substr(md5(gen_random_uuid()::text), 1, 8); v_pos integer;
begin
  perform public.agency_stage_guard(p_organization);
  p_label := btrim(p_label);
  if char_length(p_label) not between 1 and 100 then raise exception 'bad label' using errcode = '22023'; end if;
  select coalesce(min(position), (select coalesce(max(position) + 1, 0) from public.pipeline_stages where organization_id = p_organization))
    into v_pos from public.pipeline_stages where organization_id = p_organization and kind <> 'open';
  update public.pipeline_stages set position = position + 1 where organization_id = p_organization and position >= v_pos;
  insert into public.pipeline_stages (organization_id, key, label_pl, position, kind) values (p_organization, v_key, p_label, v_pos, 'open');
  return v_key;
end;
$$;

create function public.agency_stage_delete(p_organization uuid, p_key text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_kind text;
begin
  perform public.agency_stage_guard(p_organization);
  select kind into v_kind from public.pipeline_stages where organization_id = p_organization and key = p_key;
  if not found then return; end if;
  if v_kind <> 'open' or p_key in ('new','contacted') then
    raise exception 'protected stage' using errcode = '22023';
  end if;
  if exists (select 1 from public.leads where organization_id = p_organization and stage_key = p_key) then
    raise exception 'stage in use' using errcode = '23503';
  end if;
  delete from public.pipeline_stages where organization_id = p_organization and key = p_key;
end;
$$;

-- Kolejność: tylko etapy 'open' (końcowe zostają na końcu).
create function public.agency_stage_reorder(p_organization uuid, p_keys text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v_open integer; v_start integer; v_i integer := 0; k text;
begin
  perform public.agency_stage_guard(p_organization);
  select count(*) into v_open from public.pipeline_stages where organization_id = p_organization and kind = 'open';
  if coalesce(array_length(p_keys, 1), 0) <> v_open
     or exists (select 1 from unnest(p_keys) x where not exists (
          select 1 from public.pipeline_stages s where s.organization_id = p_organization and s.key = x and s.kind = 'open')) then
    raise exception 'bad order' using errcode = '22023';
  end if;
  select min(position) into v_start from public.pipeline_stages where organization_id = p_organization and kind = 'open';
  foreach k in array p_keys loop
    update public.pipeline_stages set position = v_start + v_i where organization_id = p_organization and key = k;
    v_i := v_i + 1;
  end loop;
end;
$$;
revoke all on function public.agency_stage_add(uuid,text), public.agency_stage_delete(uuid,text),
  public.agency_stage_reorder(uuid,text[]) from public, anon;
grant execute on function public.agency_stage_add(uuid,text), public.agency_stage_delete(uuid,text),
  public.agency_stage_reorder(uuid,text[]) to authenticated;

-- ───────── Nowe typy zdarzeń w historii leada (spotkanie, wiadomość, przypomnienie, zadanie) ─────────
alter table public.lead_events drop constraint lead_events_type_check;
alter table public.lead_events add constraint lead_events_type_check check (type in (
  'created','possible_duplicate','stage_changed','note','call','email_sent',
  'document_generated','offer_viewed','offer_accepted','edited','contacted','restored',
  'file_uploaded','meeting','message','reminder','task_done'));
