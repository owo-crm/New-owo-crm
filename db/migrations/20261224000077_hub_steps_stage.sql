-- 0077 · OWO Hub: закрытый шаг онбординга двигает этап клиента (задача H.3b, решение 080).
-- Правило живёт в lib/hub/steps-repository.ts: этап = сколько шагов закрыто подряд с начала пути.

-- Онбординг у клиента, который уже в пути: пройденные шаги закрыты не сегодня, а когда он дошёл до этапа.
grant insert (done_at) on hub.tasks to authenticated;

-- До этой миграции этап и шаги жили отдельно. Сводим один раз: что закрыто хоть где-то, закрыто везде.
update hub.tasks t
   set status = 'done', done_at = c.stage_since
  from hub.clients c
 where c.organization_id = t.organization_id and c.id = t.client_id
   and t.step_key is not null and t.status <> 'done'
   and array_position(array['meeting', 'offer', 'approval', 'access', 'materials', 'campaign', 'launch'], t.step_key) <= c.stage;

with next as (
  select c.organization_id, c.id,
         coalesce(min(s.n) filter (where t.status <> 'done' or (t.id is null and s.n > c.stage)) - 1, 7) as stage
    from hub.clients c
    cross join unnest(array['meeting', 'offer', 'approval', 'access', 'materials', 'campaign', 'launch'])
      with ordinality as s (key, n)
    left join hub.tasks t on t.organization_id = c.organization_id and t.client_id = c.id and t.step_key = s.key
   group by c.organization_id, c.id
)
update hub.clients c set stage = next.stage
  from next
 where next.organization_id = c.organization_id and next.id = c.id and next.stage > c.stage;
