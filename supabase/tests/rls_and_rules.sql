-- Sourcing schema: anon cannot read tables, public functions hide drafts and sheet ids,
-- and a closed or overdue job rejects a response.

insert into public.jobs (slug, status, title, description, brand, deadline, compensation, form, criteria)
values
  ('open', 'published', '{"id":"Terbuka","en":"Open"}', '{}', 'Brand', null, '{}', '[]', '{}'),
  ('old', 'published', '{"id":"Lama","en":"Old"}', '{}', 'Brand', public.jakarta_today() - 1, '{}', '[]', '{}'),
  ('draft', 'draft', '{"id":"Draf","en":"Draft"}', '{}', 'Brand', null, '{}', '[]', '{}'),
  ('shut', 'closed', '{"id":"Tutup","en":"Closed"}', '{}', 'Brand', null, '{}', '[]', '{}');

do $$
declare names text;
begin
  select array_to_string(proargnames, ',') into names from pg_proc where proname = 'list_open_jobs';
  if names like '%sheet%' or names like '%form%' then
    raise exception 'list_open_jobs leaks columns: %', names;
  end if;
  select array_to_string(proargnames, ',') into names from pg_proc where proname = 'get_open_job';
  if names like '%sheet%' then
    raise exception 'get_open_job leaks sheet: %', names;
  end if;
end $$;

select set_config('tali.open_id', id::text, false) from public.jobs where slug = 'open';
select set_config('tali.draft_id', id::text, false) from public.jobs where slug = 'draft';
select set_config('tali.old_id', id::text, false) from public.jobs where slug = 'old';

set role anon;

do $$
begin
  begin
    perform 1 from public.jobs;
    raise exception 'anon could read jobs';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.subscribers;
    raise exception 'anon could read subscribers';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.responses;
    raise exception 'anon could read responses';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.admin_codes;
    raise exception 'anon could read admin codes';
  exception when insufficient_privilege then null;
  end;
end $$;

do $$
declare n int;
declare accepting boolean;
declare new_id uuid;
begin
  select count(*) into n from public.list_open_jobs();
  if n <> 1 then raise exception 'expected 1 open job, got %', n; end if;

  select count(*) into n from public.get_open_job('draft');
  if n <> 0 then raise exception 'draft was public'; end if;

  select g.accepting into accepting from public.get_open_job('old') g;
  if accepting then raise exception 'overdue job still accepting'; end if;

  new_id := public.submit_response(current_setting('tali.open_id')::uuid, '{"f_name":"Rani"}'::jsonb, '[]'::jsonb, 'id');
  if new_id is null then raise exception 'submit returned null'; end if;

  begin
    perform public.submit_response(current_setting('tali.draft_id')::uuid, '{}'::jsonb, '[]'::jsonb, 'id');
    raise exception 'draft accepted a response';
  exception when others then
    if sqlerrm not like '%job_not_open%' then raise; end if;
  end;

  begin
    perform public.submit_response(current_setting('tali.old_id')::uuid, '{}'::jsonb, '[]'::jsonb, 'id');
    raise exception 'overdue job accepted a response';
  exception when others then
    if sqlerrm not like '%job_closed%' then raise; end if;
  end;

  begin
    perform * from public.claim_sheet_writes(1);
    raise exception 'anon claimed sheet writes';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

do $$
declare st text;
begin
  select sheet_status into st from public.responses limit 1;
  if st <> 'pending' then raise exception 'backup row not pending, got %', st; end if;
end $$;

set role service_role;
select count(*) from public.jobs;

insert into public.subscribers (email, country, niches, platforms, tier, gender, locale, consent_at, confirmed_at)
values ('rani@example.com', 'ID', '{beauty}', '[]', 'nano', 'female', 'id', now(), now());

insert into public.notification_queue (job_id, subscriber_id, channel)
select j.id, s.id, 'email' from public.jobs j, public.subscribers s where j.slug = 'open';

do $$
begin
  begin
    insert into public.notification_queue (job_id, subscriber_id, channel)
    select j.id, s.id, 'email' from public.jobs j, public.subscribers s where j.slug = 'open';
    raise exception 'duplicate notification inserted';
  exception when unique_violation then null;
  end;
end $$;

insert into public.notification_queue (job_id, subscriber_id, channel)
select j.id, s.id, 'whatsapp' from public.jobs j, public.subscribers s where j.slug = 'open';

reset role;

set role anon;
do $$
begin
  begin
    perform 1 from public.bot_keys;
    raise exception 'anon could read bot keys';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.audit_events;
    raise exception 'anon could read the audit log';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
