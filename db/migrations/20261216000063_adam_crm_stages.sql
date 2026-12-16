-- 0063 · CRM Adama (решение 070): 4 статуса и одна автозадача «Skontaktować się».
-- Только фирма, в которую пишет форма сайта agentwkapeluszu.pl (канал с этим публичным ключом).
do $$
declare org uuid;
begin
  select organization_id into org from public.channels where public_key = 'baf24db7-6075-4ef8-b1cc-586341f44fea';
  if org is null then return; end if;

  update public.pipeline_stages set label_pl = 'Nowy' where organization_id = org and key = 'new';
  update public.pipeline_stages set label_pl = 'Skontaktowany' where organization_id = org and key = 'contacted';
  update public.pipeline_stages set label_pl = 'W trakcie' where organization_id = org and key = 'negotiation';
  update public.pipeline_stages set label_pl = 'Grosze zarobione' where organization_id = org and key = 'won';

  delete from public.stage_task_templates where organization_id = org;
  if exists (select 1 from public.pipeline_stages where organization_id = org and key = 'new') then
    insert into public.stage_task_templates (organization_id, stage_key, title, due_days, auto_action, required, position)
    values (org, 'new', 'Skontaktować się', 0, 'call', false, 0);
  end if;
end $$;
