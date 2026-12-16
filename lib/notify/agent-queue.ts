/** Kolejka „do oddzwonienia” w kabinecie agenta: nowe leady z formularza z ostatnich 7 dni. */
export const AGENT_QUEUE_SQL = `select id, client_name, phone_e164 from public.leads
  where organization_id=$1 and deleted_at is null and stage_key='new' and first_response_at is null
    and topic is not null and event_type is null and event_date is null
    and created_at > now() - interval '7 days'
  order by created_at asc limit 10`;
