-- 0075 · OWO Hub: общий адрес, который в Zoho сделан группой (решение 078).
-- У группы нет своего входа: письма приходят копиями в ящики участников. Hub собирает их из уже подключённых
-- личных ящиков в общий раздел и показывает одно письмо вместо нескольких копий.

alter table hub.mail_boxes drop constraint mail_boxes_provider_check;
alter table hub.mail_boxes
  add constraint mail_boxes_provider_check check (provider in ('none', 'demo', 'zoho', 'resend', 'group'));

-- Дата из самого письма (заголовок Date), одинаковая у всех копий. Время получения у копий разное.
alter table hub.mail_messages add column written_at timestamptz;

-- Копии одного письма из других ящиков: повторно не загружаются, а ответ находит письмо в ящике отвечающего.
create table hub.mail_copies (
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  external_id      text not null,
  message_id       uuid not null,
  created_at       timestamptz not null default now(),
  primary key (organization_id, external_id),
  foreign key (organization_id, message_id) references hub.mail_messages (organization_id, id) on delete cascade
);
create index mail_copies_message_idx on hub.mail_copies (organization_id, message_id);
alter table hub.mail_copies enable row level security;
revoke all on hub.mail_copies from anon, authenticated;

update hub.mail_boxes b set provider = 'group'
 where b.kind = 'shared' and b.provider = 'none'
   and exists (select 1 from hub.mail_connections c where c.organization_id = b.organization_id);

-- Письма на группу, которые уже успели загрузиться в личный ящик.
update hub.mail_threads t set box_id = g.id
  from hub.mail_boxes g, hub.mail_boxes p
 where g.organization_id = t.organization_id and g.provider = 'group'
   and p.organization_id = t.organization_id and p.id = t.box_id and p.kind = 'personal'
   and exists (select 1 from hub.mail_messages m
                where m.organization_id = t.organization_id and m.thread_id = t.id and m.direction = 'in'
                  and m.recipients @> jsonb_build_array(jsonb_build_object('email', g.address)));
