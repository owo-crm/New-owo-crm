-- 0064 · CRM Adama (решение 070): убрать старые автозадачи, оставить только «Skontaktować się».
do $$
declare org uuid;
begin
  select organization_id into org from public.channels where public_key = 'baf24db7-6075-4ef8-b1cc-586341f44fea';
  if org is null then return; end if;
  delete from public.lead_tasks where organization_id = org and title <> 'Skontaktować się';
end $$;
