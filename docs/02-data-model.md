# 02 — Модель данных

> **Обновление 2026-11-19:** Stripe и встроенные оплаты удалены из приложения (решение 050, D-23). Упоминания Stripe ниже описывают прежнее состояние и историю данных.

Источник правды — SQL-миграции в `supabase/migrations/`. Этот файл — понятное описание. При изменении схемы обновлять оба.

## Мультиарендность (разделение фирм)

- Одна фирма = одна строка в `organizations`. Пользователь может состоять в нескольких фирмах (`memberships`).
- **Во всех таблицах есть `organization_id`** и включён RLS:

```sql
create function public.is_member(org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from memberships
    where organization_id = org and user_id = auth.uid()
  );
$$;

-- шаблон политики для каждой таблицы
alter table leads enable row level security;
create policy "members read"   on leads for select using (is_member(organization_id));
create policy "members write"  on leads for insert with check (is_member(organization_id));
create policy "members update" on leads for update using (is_member(organization_id));
-- delete — только owner/admin (через has_role(org, 'admin'))
```

- Тест на RLS обязателен: пользователь фирмы A не видит ничего из фирмы B (`tests/db/rls.test.ts`, запускается в PGlite без Docker). **Каждая новая таблица → новые проверки в этом тесте.**
- Фирма создаётся только функцией `create_organization(name, slug, preset)` — она же делает создателя владельцем.
- Обновление разрешено только перечисленным колонкам (`grant update (…)`), чтобы клиент не мог сам поменять план или роль.

Реализовано (миграция `20261012000001_organizations.sql`): `organizations`, `memberships`, `profiles`, функции `is_member`, `has_role`, `shares_organization`, `create_organization`, триггер профиля при регистрации.

Реализовано (миграция `20261012000002_leads.sql`): семь таблиц этапа 1. Этапы автоматически создаются для существующих и новых фирм. `leads.number` — глобальный последовательный номер (пропуски допустимы), UUID остаётся ключом. Все ссылки между фирменными таблицами составные `(organization_id, id/key/user_id)` — нельзя связать строки разных фирм даже в серверном коде.

Участники читают данные, создают/редактируют лиды и задачи; настройки этапов, каналов и доп. полей меняют owner/admin. История событий дописывается, автор совпадает с вошедшим пользователем. `intake_log` пишет только сервер; `channels.secret_hash` участникам недоступен. Ключи фирмы, номер и источник лида защищены правами на колонки. Лиды удаляются только мягко; окончательное удаление — будущая серверная очистка. `leads` подключена к `supabase_realtime`, если публикация существует.

## Таблицы

### Организация и люди
| Таблица | Ключевые поля |
|---|---|
| `organizations` | id, name, slug (уникальный, создаётся из названия), industry_preset, plan, trial_ends_at (+14 дней), legal_name, nip, address, phone, email, website, bank_account, logo_path, brand_color, brand_fonts jsonb, timezone (`Europe/Warsaw`), plan, created_at |
| `memberships` | organization_id, user_id, role (`owner`/`admin`/`member`), display_name, phone |
| `profiles` | user_id, full_name, quiet_hours jsonb, locale |

### Лиды
| Таблица | Ключевые поля |
|---|---|
| `pipeline_stages` | organization_id, key, label_pl, position, kind (`open`/`won`/`lost`) — из пресета, можно менять |
| `leads` | id, organization_id, number (короткий человекочитаемый, как `lead_id` в Apps Script), stage_key, source_channel_id, source_label, client_name, phone_e164, email, event_type, event_date, event_city, venue, guests, budget_grosze, message, custom_fields jsonb, assigned_to, first_response_at, utm jsonb, page_url, referrer, consent_at, raw_payload jsonb, legacy_uid, created_at, updated_at, deleted_at |
| `lead_events` | lead_id, organization_id, type (`created`, `stage_changed`, `note`, `call`, `email_sent`, `document_generated`, `offer_viewed`, `offer_accepted`, `edited`...), payload jsonb, actor_user_id, created_at — история карточки |
| `lead_tasks` | organization_id, lead_id, due_at, title, done_at — напоминания (follow-up) |
| `custom_field_defs` | organization_id, key, label_pl, type, options — поля отрасли (напр. «fontanna czekoladowa») |

### Каналы и интеграции
| Таблица | Ключевые поля |
|---|---|
| `channels` | id, organization_id, type (`website`/`meta_lead_ads`/`google_ads`/`email_inbound`/`webhook`/`manual`), name, public_key (для URL), secret_hash, config jsonb, status, last_received_at |
| `integration_tokens` | organization_id, provider, encrypted_token, expires_at (Meta page tokens) |
| `intake_log` | organization_id, channel_id, received_at, ok, error, payload (хранить 30 дней) |

### Документы
| Таблица | Ключевые поля |
|---|---|
| `document_templates` | id, organization_id (null = системный), kind (`contract`/`offer`), name, body jsonb (блоки + переменные), version, is_default |
| `offer_packages` | organization_id, name, description, items jsonb, base_price_grosze (только подсказка, цена всегда ручная) |
| `documents` | id, organization_id, lead_id, kind, number (`UM/2026/014`), design_id, template_id, content jsonb (снимок данных), status (`draft`/`generated`/`sent`/`viewed`/`accepted`/`signed`/`void`), total_grosze, public_token, pdf_path, docx_path, version, parent_document_id, created_by, created_at |
| `document_counters` | organization_id, kind, year, last_number — нумерация через `select ... for update` |

### Уведомления
| Таблица | Ключевые поля |
|---|---|
| `notification_settings` | organization_id, user_id, channel (`telegram`/`push`/`email`/`sms`), enabled, events text[] |
| `telegram_links` | user_id, organization_id, chat_id, link_token, linked_at |
| `push_subscriptions` | user_id, endpoint, keys jsonb, user_agent |
| `notification_deliveries` | lead_id, user_id, channel, status, attempts, sent_at, error |

### Прочее
| Таблица | Ключевые поля |
|---|---|
| `bookings` | organization_id, lead_id, event_date, status (`hold`/`confirmed`) — проверка «дата свободна?» |
| `jobs` | type, payload, run_at, attempts, locked_at, done_at — фоновые задачи |
| `audit_log` | organization_id, user_id, action, entity, entity_id, created_at |
| `subscriptions` | organization_id, stripe_customer_id, stripe_subscription_id, plan, status, current_period_end |

### Agencja (пресет `agency`, миграция `20261111000020_agency.sql`)
Кабинет самого OWO Ads. С `lead_payments` не смешивается: там деньги клиентов Barowo, здесь — деньги агентства.

| Таблица | Ключевые поля |
|---|---|
| `agency_clients` | organization_id (= OWO Ads), name, nip, contact_name, phone, email, city, **client_org_id** (организация клиента в этой установке — мост в его CRM), lead_id (лид, из которого завели), status `lead/active/paused/lost`, started_at, note |
| `agency_orders` | client_id, title, kind `retainer/project`, amount_grosze (netto), direct_costs_grosze, ad_budget_grosze (только отчёт), sold_by, **period_month** (месяц учёта, есть у всех заказов), status `draft/invoiced/paid/cancelled`, due_date, paid_at (есть ⇔ status = paid), repeated_from |
| `agency_order_work` | order_id, user_id, hours (0 < h ≤ 500), note; одна строка на исполнителя |
| `agency_setup_steps` | справочник шагов (key, position, auto) — общий, без organization_id; названия в `messages/pl.json` |
| `agency_setup_marks` | ручные отметки: client_id, step_key (только auto = false), done_at, done_by, note |
| `organizations.agency_share_*_bp` | доли раздела в базисных пунктах (1000/2500/6500), сумма = 10 000 |

Функции:
- `agency_order_split(org, order)` — **единственное место формулы раздела** (TS-копия для формы: `lib/agency/split.ts`, тест сверяет обе). База = сумма − прямые расходы; продажа → sold_by, работа → по часам, компания → остаток (включая остатки округления). Нет часов/продавца → строка с `user_id = null` («nierozdzielone»).
- `agency_setup_status(org, client?)` — чек-лист: шаги `org_created, service_member, intake_channel, form_connected, owner_invited, owner_joined` отмечаются по фактам в организации клиента (security definer, наружу — только дата), остальные — ручными отметками.
- `agency_summary(org, month)` — плитки, раздел по заказам, оплаченным в месяце (раздел + прямые расходы = Получено), просрочки, клиенты.
- `agency_repeat_retainers(org, month)` — копирует абонементы прошлого месяца черновиками (с часами), без дублей.
- `agency_client_from_lead(org, lead)` — клиент агентства из лида на этапе «Klient».
- Продавец и исполнители — только участники агентства (триггер). Привязать `client_org_id` можно только к фирме, где ты сам участник.

### Абонемент (миграция `20261111000021_billing.sql`, решение 022)
| Таблица | Ключевые поля |
|---|---|
| `organization_modules` | organization_id, module (`leads/channels/documents/payments/calendar`), enabled_at, enabled_by. Читают участники и обслуживающее агентство; меняет только `set_organization_modules` |
| `module_requests` | заявка клиента «Poproś o moduł»: module, requested_by, handled_at (закрывается при включении) |
| `organization_billing` | ad_client, discount_bp, billing_email, stripe_customer_id, stripe_subscription_id, status, monthly_net_grosze, billed_seats, current_period_end, last_error. Пишет только сервер |
| `billing_events` | журнал вебхуков Stripe (id события — ключ): повтор не обрабатывается |
| `agency_orders.stripe_invoice_id` | оплаченный счёт Stripe → заказ агентства, без дублей |

Функции: `has_module(org, module)`, `manages_organization(org)`, `billable_seats(org)` (без обслуживающих аккаунтов). Шаг чек-листа с `agency_setup_steps.module` показывается, только если модуль включён; шаг `subscription` отмечается сам при активной подписке.

### Почта фирмы (миграция `20261112000028_business_mail.sql`, решение 035)
| Таблица | Ключевые поля |
|---|---|
| `organization_mail_settings` | organization_id (PK), transport (`none`/`smtp`/`resend`), from_name, from_email, reply_to, smtp_host, smtp_port, smtp_user, secret_ciphertext (AES-256-GCM, **нет select у пользователя**), daily_limit, last_test_* |
| `mail_send_log` | organization_id, kind (`test`/`document`/`auto_offer`/`follow_up`/`review`/`mailing`/`notification`), recipients, ok, error, lead_id, sent_by — дневной лимит и история; пишет только сервер |

### OWO Hub (схема `hub`, миграция `20261223000069_hub.sql`, решение 071)

Фирма Hub — строка `public.organizations` (slug `owo-hub`, `industry_preset = 'hub'`); партнёры в ней — `memberships` с ролью owner (создаются при первом входе по коду). Админы платформы туда автоматически не добавляются.

| Таблица | Ключевые поля |
|---|---|
| `hub.login_codes` | organization_id, email (нижний регистр), code_hash (sha256, сам код не хранится), attempts, created_at, expires_at (+10 мин), used_at — RLS включён, политик для пользователей нет: пишет и читает только сервер |
| `hub.profiles` | (organization_id, user_id) PK → memberships, email (копия адреса входа), first_name, last_name, title, phone (E.164 или пусто), created_at, updated_at — читают участники фирмы Hub, меняет только владелец свои поля first_name/last_name/title/phone |
| `hub.clients` | (organization_id, id) unique, name, about (одна строка), owner_id (не используется с решения 080, старые значения оставлены), stage 0–7 (сколько шагов до запуска рекламы закрыто подряд; у клиента с онбордингом держится вместе с `hub.tasks.step_key`, `lib/hub/steps-repository.ts`), stage_since (ставит триггер), archived_at — миграция `20261224000070`, все участники Hub читают и меняют |
| `hub.client_contacts` | client_id → hub.clients, name, role, email (нижний регистр), phone (E.164 или пусто) |
| `hub.client_links` | client_id → hub.clients, kind (site, crm, meta_ads, google_ads, analytics, search_console, drive, figma, hosting, other), url (http/https), label; один вид на клиента |
| `hub.tasks` (0071) | client_id → `hub.clients` (null = внутренняя; клиента с задачами удалить нельзя, только в архив), parent_id (подзадача, один уровень; клиент всегда как у задачи), title, description, status `todo/doing/review/done`, priority `normal/high`, due_on (date), assignee_id → memberships, step_key (шаг онбординга, один на клиента), source_thread_id (письмо, без внешнего ключа), position, created_by, done_at (ставит триггер) — видят и меняют все участники Hub |
| `hub.task_comments` (0071) | task_id, author_id (только от своего имени), body — удалить можно только свой |
| `hub.task_events` (0071) | task_id, actor_id, kind `created/status/assignee/due/client`, old_value, new_value — пишет только триггер, у пользователей только чтение |
| `hub.mail_boxes` (0072) | address, kind (personal, shared, system), provider (`none` = не подключён, `demo` = только локальная примерная база), position. Пользователи только читают |
| `hub.mail_threads` (0072) | box_id, client_id (удалили клиента → null), subject, category (mail, report, notification), assignee_id (кто взял письмо), closed_at («не требует ответа» до следующего письма), last_at (ставит триггер) |
| `hub.mail_messages` (0072) | thread_id, direction, status (received, draft, scheduled, sent, bounced), from, recipients (jsonb), subject, body_html (очищен `sanitizeHtml`), body_text, author_id, track, sent_at, scheduled_at |
| `hub.mail_reads` (0072) | (thread_id, user_id), read_at. Прочитано у каждого своё |
| `hub.mail_events` (0072) | message_id, type (sent, delivered, opened, clicked, bounced), detail, at |
| `hub.mail_files` (0072) | message_id (null до сохранения черновика), name, mime, size (до 10 МБ), inline, content (bytea) |
| `hub.mail_connections` (0073) | вход в Zoho: account_id, login, region, refresh_token_enc и access_token_enc (AES-256-GCM), inbox_id, sent_id, import_since, backfilled, next_sync_at, failures, connected_by. **Пользователям закрыта**, пишет сервер |
| дополнения 0073 | `mail_boxes`: provider ещё `zoho` и `resend`, connection_id, connected_by, synced_at, next_sync_at, problem. `mail_messages`: external_id (уникален в фирме), external_thread, sending_at, send_attempts, send_error. `mail_events`: approx (точное время неизвестно) |
| `hub.mail_templates` (0072) | name, category, subject, body_html с полями `{imię}`, `{firma}` |
| `hub.connections` (0074) | (organization_id, provider `google`), secret_enc (refresh token, AES-GCM), email, connected_by, connected_at. Только сервер, политик для пользователей нет |
| `hub.client_sources` (0074) | client_id, platform (meta, search_console), external_id (один аккаунт = один клиент), ad_account_id → `public.ad_accounts`, use_hub, hub_error, pause_on_detach. Пользователи только читают |
| `hub.clients.crm_organization_id` (0074) | фирма, чья CRM показывает цифры клиента; null = цифры в фирме Hub |
| `hub.chat_channels` (0079) | kind (team, client, direct), name (только team), client_id (один канал на клиента, создаёт триггер), user_a < user_b (личный, один на пару), archived_at. Личный видят только двое (`hub.chat_can`) |
| `hub.chat_messages` (0079) | channel_id, parent_id (ветка, один уровень), author_id, body (упоминания `<@id>`), mentions, edited_at, deleted_at. Правит и удаляет только автор |
| `hub.chat_reactions` (0079) | (message_id, user_id, emoji) |
| `hub.chat_files` (0079) | message_id (null до отправки), name, mime, size (до 10 МБ), content (bytea), uploaded_by |
| `hub.chat_reads` (0079) | (channel_id, user_id), read_at: докуда дочитан канал. Видит только сам человек |
| `hub.chat_tasks` (0079) | (message_id, task_id): задача, сделанная из сообщения |
| `hub.reports` (0076) | client_id, period_from, period_to (один рапорт на клиента и период), status (draft, sending, sent, unknown), data (jsonb, цифры на момент отправки), attempt, sending_at, sent_at, sent_by, thread_id → `hub.mail_threads`, auto_problem, auto_checked_at. Пользователи только читают |
| `hub.client_contacts.gets_reports` (0076) | получает рапорты, по умолчанию нет |
| `hub.clients.report_auto_by`, `report_auto_from` (0076) | кто включил автоматическую рассылку (null = выключена) и с какого понедельника она идёт |

## Правила

- Телефон храним в E.164 (`+48...`), e-mail в нижнем регистре — для дедупликации.
- Дубликат лида (тот же телефон/e-mail за 30 дней) не теряем: создаём лид и связываем через событие `possible_duplicate`, показываем подсказку «Ten klient już pisał».
- Удаление лида — мягкое (`deleted_at`), окончательное — через 30 дней (RODO).
- Документы неизменяемы: правка = новая версия (`parent_document_id`).

Миграция `20261012000003_ingest.sql`: `ingest_lead` (security invoker) атомарно создаёт лид, `created` и двусторонние `possible_duplicate`. Поиск дубликатов по телефону ИЛИ e-mail за 30 дней, только в своей фирме, без мягко удалённых. Блокировка на фирму защищает от одновременных запросов. Нужен хотя бы один контакт (телефон/e-mail).

Миграция `20261012000004_intake.sql`: серверная `reserve_intake` резервирует попытку под транзакционной блокировкой, индекс по HMAC IP и времени. При успешном завершении журнал обновляет время последней заявки канала. Пользователи функции и записи журнала не меняют.

Миграция `20261012000005_search_leads.sql`: `search_leads` — параметризованный поиск/фильтры под RLS, без удалённых строк; телефон ищется по цифрам, `%`/`_` — буквальный текст, не маска. Пагинация по 50 строк и точное количество через PostgREST.

Миграция `20261013000006_lead_changes.sql`: `change_lead` блокирует строку, сверяет `updated_at`, меняет разрешённые поля и дописывает историю атомарно. Этап после `new` (кроме lost) ставит первый ответ один раз. `undo_lead_change` разрешает отменить свою правку 8 секунд, только если версия ещё не менялась; дописывает `restored`.

Миграция `20261013000007_manual_channel.sql`: всем существующим и новым фирмам автоматически добавляется канал `manual` («Ręcznie»). Ручной лид использует его через общий `ingest_lead`; создание доступно сотруднику, настройки канала остаются за администратором.

Миграция `20261013000008_dashboard.sql`: `lead_dashboard` (security invoker/RLS) возвращает счётчики, среднюю реакцию за 30 дней, 12 старейших бонов без ответа, даты inquiry, новые лиды/выигранные запросы месяца, незавершённые follow-up на сегодня и раньше. Закрытые/удалённые лиды исключены из очереди; lost не создают inquiry. Границы месяца/дня — Europe/Warsaw.

Миграция `20261013000009_telegram.sql`: `telegram_links` (RLS, составной FK участника). Участник видит только свою привязку без хеша кода. `create_telegram_link` выдаёт срок 10 минут; код в базе хранится как SHA-256, погашается один раз сервером. Bot RPC сверяют private chat + Telegram user, фирму и действующее членство; команды повторяемы по `legacy_uid=telegram:<update_id>`, автор истории — привязанный пользователь.

Миграция `20261013000010_push.sql`: `push_subscriptions` с фирмой и участником, уникальным endpoint, ключами и RLS только на собственные устройства. Фирму/пользователя нельзя обновить. Общий sender повторно проверяет HTTPS endpoint известных push-провайдеров; 404/410 означает истекшую подписку.

Миграция `20261013000011_notifications.sql`: настройки трёх каналов автоматически создаются участнику; он меняет только свои enabled/events. Доставки пишутся триггером вместе с лидом. Ключ `(organization_id,lead_id,user_id,channel,kind)` различает первое уведомление и два напоминания. Очередь читает адресат и администратор своей фирмы; пишет только сервер. Claim использует SKIP LOCKED + lease на 5 минут, finish проверяет lease. До 5 попыток, интервалы 1/2/4/8 минут, затем dead. Исторический импорт с legacy_uid при вставке не уведомляет.

Миграция `20261013000012_legacy_import.sql`: серверная `import_legacy_lead` сохраняет нормализованные поля, исходную строку, оригинальную дату, этап и legacy_uid (`apps-script:<uid>`). Повтор не меняет существующий лид. Канал импорта создаётся автоматически. Outbox и cron не уведомляют о такой истории. Если исторический этап уже после new, контакт известен, но его время не придумано: лид не показывается ожидающим, неизвестная реакция не участвует в среднем времени.

Миграция `20261013000013_lead_integrity_fixes.sql`: телефонная часть поиска применяется только к строке, похожей на номер. Цифры в имени/e-mail не расширяют выдачу по телефону. При удалении membership поля assigned_to и actor_user_id становятся null только в этой фирме; organization_id и история остаются, доступ участника снимается. Фирма, где тот же человек остаётся участником, не затрагивается.

### Аватарки (миграция 035, решение 039)

- `organization_avatars` — `organization_id` (PK), `content_type` (png/jpeg/webp), `size_bytes` ≤ 256 КБ, `content bytea`, `updated_by`, `updated_at`. Читают члены кабинета, пишут owner/admin.
- `profile_avatars` — `user_id` (PK), те же поля. Читают сам человек и коллеги (`shares_organization`), пишет только он сам. Используется и в OWO Hub (решение 083).

### Задачи кабинета агентства (миграция 051)

- `lead_tasks` + `assigned_to` (участник той же фирмы), `stage_key`, `required`, `auto_action` (call/meeting/message/note/order), `template_id`, `created_by`.
- `stage_task_templates` — шаблоны задач этапа: исполнитель по умолчанию, срок в днях, автодействие, «обязательная». Читают участники, меняют owner/admin.
- Триггер `leads_stage_tasks`: при входе лида на этап создаёт задачи из шаблонов (только пресет `agency`, без дублей открытых).
- Функции `agency_stage_add/delete/reorder` (owner/admin, только агентство): новый этап встаёт перед финальными; нельзя удалить этап с лидами, `new`, `contacted` и финальные.
- Новые типы событий истории: `meeting`, `message`, `reminder`, `task_done`.

### Подзадачи и комментарии (миграция 0052)

- `lead_tasks.parent_id` (один уровень, тот же лид; триггер `lead_tasks_check_parent`), `unique (organization_id, id)`.
- `task_comments` — комментарии к задаче: читают участники, добавляет автор (`author_user_id = auth.uid()`), удаляет автор или owner/admin.
- `instantiate_stage_tasks` и `agency_stage_*` теперь работают для пресетов `agency` и `real-estate`.

### Удаление лида и позиции заказа (миграции 0053, 0054)

- `cabinet_delete_lead(org, lead)` — owner/admin, пресеты agency и real-estate: мягкое удаление лида; клиент агентства без заказов удаляется, с заказами — ошибка 23503.
- `agency_order_items` — позиции заказа (service_id, title, amount_grosze, position); `agency_orders.amount_grosze` = сумма позиций; существующие заказы получили по одной позиции. `agency_repeat_retainers` копирует позиции и service_id.
