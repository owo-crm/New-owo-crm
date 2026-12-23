-- 0071 · OWO Hub: задачи команды (решение 074, docs/hub/00-koncepcja.md, раздел 2.2).
-- Задача может принадлежать клиенту (hub.clients, миграция 0070) или быть внутренней (client_id is null).
-- Подзадачи: один уровень, та же таблица (parent_id). Все участники Hub видят и меняют всё.

create table hub.tasks (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  client_id        uuid,
  parent_id        uuid,
  title            text not null check (char_length(btrim(title)) between 1 and 200),
  description      text not null default '' check (char_length(description) <= 5000),
  status           text not null default 'todo' check (status in ('todo', 'doing', 'review', 'done')),
  priority         text not null default 'normal' check (priority in ('normal', 'high')),
  due_on           date,
  assignee_id      uuid,
  -- Шаг пути клиента до запуска рекламы (шаблон онбординга). Коды те же, что STEPS в lib/hub/clients.ts.
  step_key         text check (step_key in
                     ('meeting', 'offer', 'approval', 'access', 'materials', 'campaign', 'launch')),
  -- Письмо, из которого сделана задача (ветка почты). Без внешнего ключа: почта живёт отдельно.
  source_thread_id uuid,
  position         integer not null default 0,
  created_by       uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  done_at          timestamptz,
  unique (organization_id, id),
  check (parent_id is distinct from id),
  check (step_key is null or client_id is not null),
  -- Клиента с задачами удалить нельзя: клиенты уходят в архив, история остаётся.
  foreign key (organization_id, client_id) references hub.clients (organization_id, id),
  foreign key (organization_id, parent_id) references hub.tasks (organization_id, id) on delete cascade,
  foreign key (organization_id, assignee_id)
    references public.memberships (organization_id, user_id) on delete set null (assignee_id)
);
create index hub_tasks_open_idx on hub.tasks (organization_id, due_on) where status <> 'done';
create index hub_tasks_done_idx on hub.tasks (organization_id, done_at desc) where status = 'done';
create index hub_tasks_client_idx on hub.tasks (organization_id, client_id);
create index hub_tasks_parent_idx on hub.tasks (organization_id, parent_id) where parent_id is not null;
create index hub_tasks_assignee_idx on hub.tasks (organization_id, assignee_id);
-- Каждый шаг пути у клиента один.
create unique index hub_tasks_step_idx on hub.tasks (organization_id, client_id, step_key) where step_key is not null;

create table hub.task_comments (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  task_id          uuid not null,
  author_id        uuid default auth.uid() references auth.users (id) on delete set null,
  body             text not null check (char_length(btrim(body)) between 1 and 4000),
  created_at       timestamptz not null default now(),
  foreign key (organization_id, task_id) references hub.tasks (organization_id, id) on delete cascade
);
create index hub_task_comments_idx on hub.task_comments (organization_id, task_id, created_at);

-- История: пишет только триггер, поэтому её нельзя подделать из приложения.
create table hub.task_events (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  task_id          uuid not null,
  actor_id         uuid references auth.users (id) on delete set null,
  kind             text not null check (kind in ('created', 'status', 'assignee', 'due', 'client')),
  old_value        text,
  new_value        text,
  created_at       timestamptz not null default now(),
  foreign key (organization_id, task_id) references hub.tasks (organization_id, id) on delete cascade
);
create index hub_task_events_idx on hub.task_events (organization_id, task_id, created_at);

-- ───────────────────────── Правила ─────────────────────────
create function hub.tasks_before_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_parent hub.tasks;
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce((select auth.uid()), new.created_by);
  end if;
  if new.parent_id is not null then
    select * into v_parent from hub.tasks where organization_id = new.organization_id and id = new.parent_id;
    if v_parent.parent_id is not null
       or exists (select 1 from hub.tasks where organization_id = new.organization_id and parent_id = new.id) then
      raise exception 'hub_task_depth' using errcode = '23514';
    end if;
    -- Клиент у подзадачи всегда тот же, что у задачи.
    new.client_id := v_parent.client_id;
  end if;
  if new.status = 'done' then
    new.done_at := coalesce(new.done_at, now());
  else
    new.done_at := null;
  end if;
  return new;
end;
$$;
create trigger hub_tasks_before_write before insert or update on hub.tasks
  for each row execute function hub.tasks_before_write();
create trigger hub_tasks_updated_at before update on hub.tasks
  for each row execute function public.set_updated_at();

create function hub.tasks_after_write() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := (select auth.uid());
begin
  if tg_op = 'INSERT' then
    insert into hub.task_events (organization_id, task_id, actor_id, kind)
    values (new.organization_id, new.id, v_actor, 'created');
    return null;
  end if;
  insert into hub.task_events (organization_id, task_id, actor_id, kind, old_value, new_value)
  select new.organization_id, new.id, v_actor, c.kind, c.old_value, c.new_value
  from (values
    ('status', old.status, new.status),
    ('assignee', old.assignee_id::text, new.assignee_id::text),
    ('due', old.due_on::text, new.due_on::text),
    ('client', old.client_id::text, new.client_id::text)
  ) as c (kind, old_value, new_value)
  where c.old_value is distinct from c.new_value;
  if new.client_id is distinct from old.client_id then
    update hub.tasks set client_id = new.client_id
     where organization_id = new.organization_id and parent_id = new.id;
  end if;
  return null;
end;
$$;
create trigger hub_tasks_after_write after insert or update on hub.tasks
  for each row execute function hub.tasks_after_write();
revoke all on function hub.tasks_before_write() from public, anon, authenticated;
revoke all on function hub.tasks_after_write() from public, anon, authenticated;

-- ───────────────────────── Доступ ─────────────────────────
alter table hub.tasks enable row level security;
alter table hub.task_comments enable row level security;
alter table hub.task_events enable row level security;

create policy "members read hub tasks" on hub.tasks
  for select to authenticated using ((select public.is_member(organization_id)));
create policy "members add hub tasks" on hub.tasks
  for insert to authenticated with check ((select public.is_member(organization_id)));
create policy "members update hub tasks" on hub.tasks
  for update to authenticated
  using ((select public.is_member(organization_id)))
  with check ((select public.is_member(organization_id)));
create policy "members delete hub tasks" on hub.tasks
  for delete to authenticated using ((select public.is_member(organization_id)));

create policy "members read hub task comments" on hub.task_comments
  for select to authenticated using ((select public.is_member(organization_id)));
create policy "members add own hub task comments" on hub.task_comments
  for insert to authenticated
  with check (author_id = (select auth.uid()) and (select public.is_member(organization_id)));
create policy "members delete own hub task comments" on hub.task_comments
  for delete to authenticated
  using (author_id = (select auth.uid()) and (select public.is_member(organization_id)));

create policy "members read hub task events" on hub.task_events
  for select to authenticated using ((select public.is_member(organization_id)));

revoke all on hub.tasks, hub.task_comments, hub.task_events from anon, authenticated;
grant select, delete on hub.tasks to authenticated;
grant insert (id, organization_id, client_id, parent_id, title, description, status, priority, due_on,
              assignee_id, step_key, source_thread_id, position) on hub.tasks to authenticated;
grant update (client_id, title, description, status, priority, due_on, assignee_id, position)
  on hub.tasks to authenticated;
grant select, delete on hub.task_comments to authenticated;
grant insert (organization_id, task_id, body) on hub.task_comments to authenticated;
grant select on hub.task_events to authenticated;
