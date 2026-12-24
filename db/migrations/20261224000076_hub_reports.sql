-- 0076 · OWO Hub: рапорты клиентам (решение 079).
-- Рапорт один на клиента и период. Цифры собираются на лету из ad_spend, seo_daily и CRM клиента,
-- а в момент отправки замораживаются в data: потом видно ровно то, что получил клиент.

-- Кому из контактов уходит рапорт.
alter table hub.client_contacts add column gets_reports boolean not null default false;
-- Рассылка по понедельникам без нажатия «Wyślij»: кто её включил, тот и подписывает рапорт. null = выключена.
-- По умолчанию выключена, включает человек у каждого клиента отдельно.
alter table hub.clients
  add column report_auto_by uuid,
  -- Первый понедельник рассылки: включили во вторник, рапорт за прошлую неделю сам не уйдёт.
  add column report_auto_from date,
  add foreign key (organization_id, report_auto_by)
    references hub.profiles (organization_id, user_id) on delete set null (report_auto_by);

create table hub.reports (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null,
  client_id        uuid not null,
  period_from      date not null,
  period_to        date not null,
  -- unknown: связь оборвалась посреди отправки, письмо могло уйти. Само не повторяется.
  status           text not null default 'draft' check (status in ('draft', 'sending', 'sent', 'unknown')),
  -- Несколько слов от партнёра в начале письма.
  note             text not null default '' check (char_length(note) <= 2000),
  -- Вписывает партнёр. null = данных нет, и рапорт так и говорит: ноль означал бы «никого».
  organic_reach    integer check (organic_reach >= 0),
  new_clients      integer check (new_clients >= 0),
  data             jsonb,
  -- Номер попытки: из него ключ Resend, который не даёт одному письму уйти дважды.
  attempt          integer not null default 0,
  sending_at       timestamptz,
  sent_at          timestamptz,
  sent_by          uuid references auth.users (id) on delete set null,
  thread_id        uuid,
  -- Почему автоматическая рассылка не отправила рапорт и когда проверяла.
  auto_problem     text not null default '' check (auto_problem in ('', 'data', 'recipients', 'send')),
  auto_checked_at  timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, client_id, period_from, period_to),
  check (period_from <= period_to and period_to - period_from <= 100),
  check (status <> 'sent' or (sent_at is not null and data is not null)),
  foreign key (organization_id, client_id) references hub.clients (organization_id, id) on delete cascade,
  foreign key (organization_id, thread_id) references hub.mail_threads (organization_id, id) on delete set null (thread_id)
);
create trigger hub_reports_updated_at before update on hub.reports
  for each row execute function public.set_updated_at();

-- Партнёры читают; пишет только сервер (правка текста и отправка идут через проверки в коде).
alter table hub.reports enable row level security;
create policy "members read reports" on hub.reports
  for select to authenticated using ((select public.is_member(organization_id)));
revoke all on hub.reports from anon, authenticated;
grant select on hub.reports to authenticated;
grant all on hub.reports to service_role;
