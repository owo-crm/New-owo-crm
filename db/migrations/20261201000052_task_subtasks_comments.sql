-- 0052 · Podzadania i komentarze do zadań (kabinet OWO Ads / Adam). Jeden poziom zagnieżdżenia.

alter table public.lead_tasks add constraint lead_tasks_org_id_key unique (organization_id, id);
alter table public.lead_tasks add column parent_id uuid;
alter table public.lead_tasks add constraint lead_tasks_parent_fk
  foreign key (organization_id, parent_id) references public.lead_tasks (organization_id, id) on delete cascade;
create index lead_tasks_parent_idx on public.lead_tasks (organization_id, parent_id) where parent_id is not null;

-- Podzadanie należy do tego samego leada, a podzadania podzadania nie istnieją.
create function public.lead_tasks_check_parent() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_parent public.lead_tasks;
begin
  if new.parent_id is null then return new; end if;
  select * into v_parent from public.lead_tasks where organization_id = new.organization_id and id = new.parent_id;
  if not found or v_parent.lead_id <> new.lead_id or v_parent.parent_id is not null then
    raise exception 'bad parent task' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.lead_tasks_check_parent() from public, anon, authenticated;
create trigger lead_tasks_parent_check before insert on public.lead_tasks
  for each row execute function public.lead_tasks_check_parent();

create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null,
  author_user_id uuid not null references auth.users(id),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  foreign key (organization_id, task_id) references public.lead_tasks (organization_id, id) on delete cascade
);
create index task_comments_task_idx on public.task_comments (organization_id, task_id, created_at);
alter table public.task_comments enable row level security;
create policy "members read comments" on public.task_comments for select to authenticated
  using (public.is_member(organization_id));
create policy "members add comments" on public.task_comments for insert to authenticated
  with check (public.is_member(organization_id) and author_user_id = auth.uid());
create policy "authors delete comments" on public.task_comments for delete to authenticated
  using (public.is_member(organization_id) and (author_user_id = auth.uid()
    or public.has_role(organization_id, array['owner','admin']::public.member_role[])));
grant select, insert, delete on public.task_comments to authenticated;
grant all on public.task_comments to service_role;

-- Zadania z szablonów i zarządzanie etapami działają w kabinecie agencji i agenta nieruchomości.
create or replace function public.instantiate_stage_tasks(p_organization uuid, p_lead uuid, p_stage text)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  if not exists (select 1 from public.organizations where id = p_organization and industry_preset in ('agency','real-estate')) then
    return 0;
  end if;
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

create or replace function public.agency_stage_guard(p_organization uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_role(p_organization, array['owner','admin']::public.member_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.organizations where id = p_organization and industry_preset in ('agency','real-estate')) then
    raise exception 'agency only' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.agency_stage_guard(uuid) from public, anon, authenticated;
