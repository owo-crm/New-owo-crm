-- 0079 · OWO Hub: внутренний чат команды (решение 082, docs/hub/00-koncepcja.md, раздел 2.4).
-- Каналы трёх видов: team (общие), client (создаётся сам для каждого клиента), direct (личные, видят только двое).

create table hub.chat_channels (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  kind             text not null check (kind in ('team', 'client', 'direct')),
  -- Только у общих каналов. У канала клиента имя всегда берётся из hub.clients, у личного из профилей.
  name             text check (name = btrim(name) and char_length(name) between 1 and 60),
  client_id        uuid,
  -- Личная переписка: пара людей, меньший id первым, поэтому на двоих всегда один канал.
  user_a           uuid references auth.users (id) on delete cascade,
  user_b           uuid references auth.users (id) on delete cascade,
  created_by       uuid references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  archived_at      timestamptz,
  unique (organization_id, id),
  foreign key (organization_id, client_id) references hub.clients (organization_id, id) on delete cascade,
  check ((kind = 'team') = (name is not null)),
  check ((kind = 'client') = (client_id is not null)),
  check ((kind = 'direct') = (user_a is not null) and (kind = 'direct') = (user_b is not null)),
  check (user_a < user_b)
);
create unique index hub_chat_channels_name_idx on hub.chat_channels (organization_id, lower(name)) where kind = 'team';
create unique index hub_chat_channels_client_idx on hub.chat_channels (organization_id, client_id) where kind = 'client';
create unique index hub_chat_channels_pair_idx on hub.chat_channels (organization_id, user_a, user_b) where kind = 'direct';

create table hub.chat_messages (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  channel_id       uuid not null,
  -- Ответ в ветке: первое сообщение ветки. Один уровень.
  parent_id        uuid,
  author_id        uuid default auth.uid() references auth.users (id) on delete set null,
  -- Упоминания внутри текста: <@id>. Пустой текст бывает только у сообщения с файлами.
  body             text not null default '' check (char_length(body) <= 8000),
  mentions         uuid[] not null default '{}',
  -- clock_timestamp: порядок сообщений не зависит от того, когда началась транзакция.
  created_at       timestamptz not null default clock_timestamp(),
  edited_at        timestamptz,
  deleted_at       timestamptz,
  unique (organization_id, id),
  unique (organization_id, channel_id, id),
  check (parent_id is distinct from id),
  foreign key (organization_id, channel_id) references hub.chat_channels (organization_id, id) on delete cascade,
  foreign key (organization_id, channel_id, parent_id)
    references hub.chat_messages (organization_id, channel_id, id) on delete cascade
);
create index hub_chat_messages_channel_idx on hub.chat_messages (organization_id, channel_id, created_at desc, id desc);
create index hub_chat_messages_parent_idx on hub.chat_messages (organization_id, parent_id, created_at) where parent_id is not null;

create table hub.chat_reactions (
  organization_id  uuid not null,
  message_id       uuid not null,
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  emoji            text not null check (char_length(emoji) between 1 and 16),
  created_at       timestamptz not null default clock_timestamp(),
  primary key (organization_id, message_id, user_id, emoji),
  foreign key (organization_id, message_id) references hub.chat_messages (organization_id, id) on delete cascade
);

-- Файл сначала загружается (message_id пуст), потом уходит вместе с сообщением.
create table hub.chat_files (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  message_id       uuid,
  name             text not null check (char_length(name) between 1 and 200),
  mime             text not null check (char_length(mime) <= 120),
  size             integer not null check (size between 0 and 10485760),
  content          bytea not null,
  uploaded_by      uuid default auth.uid() references auth.users (id) on delete set null,
  created_at       timestamptz not null default now(),
  foreign key (organization_id, message_id) references hub.chat_messages (organization_id, id) on delete cascade
);
create index hub_chat_files_message_idx on hub.chat_files (organization_id, message_id);

-- Докуда человек дочитал канал.
create table hub.chat_reads (
  organization_id  uuid not null,
  channel_id       uuid not null,
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  read_at          timestamptz not null,
  primary key (organization_id, channel_id, user_id),
  foreign key (organization_id, channel_id) references hub.chat_channels (organization_id, id) on delete cascade
);

-- Задачи, сделанные из сообщений: из чата видно задачу, из задачи есть путь назад.
create table hub.chat_tasks (
  organization_id  uuid not null,
  message_id       uuid not null,
  task_id          uuid not null,
  created_at       timestamptz not null default now(),
  primary key (organization_id, message_id, task_id),
  foreign key (organization_id, message_id) references hub.chat_messages (organization_id, id) on delete cascade,
  foreign key (organization_id, task_id) references hub.tasks (organization_id, id) on delete cascade
);
create index hub_chat_tasks_task_idx on hub.chat_tasks (organization_id, task_id);

-- ───────────────────────── Правила ─────────────────────────
-- Можно ли текущему человеку в канал: участник фирмы, а личный канал только для двоих.
create function hub.chat_can(p_channel uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from hub.chat_channels c
     where c.id = p_channel and public.is_member(c.organization_id)
       and (c.kind <> 'direct' or (select auth.uid()) in (c.user_a, c.user_b))
  );
$$;
create function hub.chat_can_message(p_message uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from hub.chat_messages m where m.id = p_message and hub.chat_can(m.channel_id));
$$;
revoke all on function hub.chat_can(uuid) from public, anon;
revoke all on function hub.chat_can_message(uuid) from public, anon;
grant execute on function hub.chat_can(uuid), hub.chat_can_message(uuid) to authenticated;

create function hub.chat_one_level() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from hub.chat_messages where id = new.parent_id and parent_id is not null) then
    raise exception 'hub_chat_depth' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger hub_chat_one_level before insert on hub.chat_messages
  for each row when (new.parent_id is not null) execute function hub.chat_one_level();

-- Новый клиент сразу получает свой канал.
create function hub.chat_client_channel() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into hub.chat_channels (organization_id, kind, client_id) values (new.organization_id, 'client', new.id);
  return null;
end;
$$;
create trigger hub_clients_chat after insert on hub.clients
  for each row execute function hub.chat_client_channel();

insert into hub.chat_channels (organization_id, kind, client_id)
select organization_id, 'client', id from hub.clients;
insert into hub.chat_channels (organization_id, kind, name)
select o.id, 'team', n.name from public.organizations o cross join (values ('ogólny'), ('sprzedaż')) as n (name)
 where o.slug = 'owo-hub';

-- ───────────────────────── Обновление в реальном времени: NOTIFY → SSE (lib/hub/czat/live.ts) ─────────────────────────
-- В сигнале нет текста, только id: содержимое браузер забирает сам, уже через RLS.
-- to: кому можно узнать о событии (личный канал), null = всей команде.
create function hub.chat_notify(p_channel uuid, p_kind text, p_message uuid, p_parent uuid) returns void
language sql security definer set search_path = '' as $$
  select pg_notify('hub_chat', json_build_object(
    'org', c.organization_id, 'kind', p_kind, 'channel', c.id, 'message', p_message, 'parent', p_parent,
    'to', case when c.kind = 'direct' then json_build_array(c.user_a, c.user_b) end)::text)
    from hub.chat_channels c where c.id = p_channel;
$$;
create function hub.chat_message_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform hub.chat_notify(new.channel_id, 'message', new.id, new.parent_id);
  return null;
end;
$$;
-- Реакция или задача: меняется вид сообщения.
create function hub.chat_part_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform hub.chat_notify(m.channel_id, 'message', m.id, m.parent_id)
     from hub.chat_messages m where m.id = coalesce(new.message_id, old.message_id);
  return null;
end;
$$;
create function hub.chat_channel_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform hub.chat_notify(new.id, 'channel', null, null);
  return null;
end;
$$;
create trigger hub_chat_messages_live after insert or update on hub.chat_messages
  for each row execute function hub.chat_message_changed();
create trigger hub_chat_reactions_live after insert or delete on hub.chat_reactions
  for each row execute function hub.chat_part_changed();
create trigger hub_chat_tasks_live after insert on hub.chat_tasks
  for each row execute function hub.chat_part_changed();
create trigger hub_chat_channels_live after insert or update on hub.chat_channels
  for each row execute function hub.chat_channel_changed();

revoke all on function hub.chat_notify(uuid, text, uuid, uuid) from public, anon, authenticated;
revoke all on function hub.chat_one_level(), hub.chat_client_channel(), hub.chat_message_changed(),
  hub.chat_part_changed(), hub.chat_channel_changed() from public, anon, authenticated;

-- ───────────────────────── Доступ ─────────────────────────
do $$
declare v_table text;
begin
  foreach v_table in array array['chat_channels', 'chat_messages', 'chat_reactions', 'chat_files', 'chat_reads', 'chat_tasks'] loop
    execute format('alter table hub.%I enable row level security', v_table);
    execute format('revoke all on hub.%I from anon, authenticated', v_table);
  end loop;
end;
$$;

create policy "read chat channels" on hub.chat_channels for select to authenticated
  using ((select public.is_member(organization_id)) and (kind <> 'direct' or (select auth.uid()) in (user_a, user_b)));
create policy "add chat channels" on hub.chat_channels for insert to authenticated
  with check ((select public.is_member(organization_id)) and (
    kind = 'team' or (
      kind = 'direct' and (select auth.uid()) in (user_a, user_b)
      and exists (select 1 from public.memberships m where m.organization_id = chat_channels.organization_id and m.user_id = user_a)
      and exists (select 1 from public.memberships m where m.organization_id = chat_channels.organization_id and m.user_id = user_b))));
create policy "update team chat channels" on hub.chat_channels for update to authenticated
  using (kind = 'team' and (select public.is_member(organization_id)))
  with check (kind = 'team' and (select public.is_member(organization_id)));

create policy "read chat messages" on hub.chat_messages for select to authenticated using (hub.chat_can(channel_id));
create policy "add own chat messages" on hub.chat_messages for insert to authenticated
  with check (author_id = (select auth.uid()) and hub.chat_can(channel_id));
create policy "update own chat messages" on hub.chat_messages for update to authenticated
  using (author_id = (select auth.uid()) and hub.chat_can(channel_id))
  with check (author_id = (select auth.uid()) and hub.chat_can(channel_id));

create policy "read chat reactions" on hub.chat_reactions for select to authenticated using (hub.chat_can_message(message_id));
create policy "add own chat reactions" on hub.chat_reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and hub.chat_can_message(message_id));
create policy "delete own chat reactions" on hub.chat_reactions for delete to authenticated
  using (user_id = (select auth.uid()));

-- Неотправленный файл видит только тот, кто его загрузил.
create policy "read chat files" on hub.chat_files for select to authenticated
  using ((select public.is_member(organization_id)) and
    case when message_id is null then uploaded_by = (select auth.uid()) else hub.chat_can_message(message_id) end);
create policy "add own chat files" on hub.chat_files for insert to authenticated
  with check (uploaded_by = (select auth.uid()) and message_id is null and (select public.is_member(organization_id)));
create policy "send own chat files" on hub.chat_files for update to authenticated
  using (uploaded_by = (select auth.uid()) and message_id is null)
  with check (uploaded_by = (select auth.uid()) and hub.chat_can_message(message_id));
create policy "delete own unsent chat files" on hub.chat_files for delete to authenticated
  using (uploaded_by = (select auth.uid()) and message_id is null);

create policy "own chat reads" on hub.chat_reads for all to authenticated
  using (user_id = (select auth.uid()) and hub.chat_can(channel_id))
  with check (user_id = (select auth.uid()) and hub.chat_can(channel_id));

create policy "read chat tasks" on hub.chat_tasks for select to authenticated using (hub.chat_can_message(message_id));
create policy "add chat tasks" on hub.chat_tasks for insert to authenticated with check (hub.chat_can_message(message_id));

grant select on hub.chat_channels, hub.chat_messages, hub.chat_reactions, hub.chat_files, hub.chat_reads, hub.chat_tasks to authenticated;
grant insert (organization_id, kind, name, user_a, user_b, created_by), update (name, archived_at) on hub.chat_channels to authenticated;
grant insert (id, organization_id, channel_id, parent_id, body, mentions), update (body, mentions, edited_at, deleted_at)
  on hub.chat_messages to authenticated;
grant insert (organization_id, message_id, emoji), delete on hub.chat_reactions to authenticated;
grant insert (organization_id, name, mime, size, content), update (message_id), delete on hub.chat_files to authenticated;
grant insert (organization_id, channel_id, read_at), update (read_at) on hub.chat_reads to authenticated;
grant insert (organization_id, message_id, task_id) on hub.chat_tasks to authenticated;
