-- Sourcing-only schema. Fresh database: do not run this on the old campaign database.
-- Public visitors have no login. The app server uses the service role after its own admin check.
-- Anon can only call the three public functions below.

create extension if not exists pgcrypto;

create function public.jakarta_today() returns date
language sql
stable
as $$ select (now() at time zone 'Asia/Jakarta')::date $$;

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  status text not null default 'draft' check (status in ('draft', 'published', 'closed')),
  title jsonb not null,
  description jsonb not null default '{}'::jsonb,
  brand text not null default '',
  deadline date,
  compensation jsonb not null default '{}'::jsonb,
  form jsonb not null default '[]'::jsonb,
  criteria jsonb not null default '{}'::jsonb,
  sheet_id text,
  sheet_url text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  country text not null,
  region text not null default '',
  niches text[] not null default '{}',
  platforms jsonb not null default '[]'::jsonb,
  tier text not null,
  gender text not null,
  locale text not null default 'id' check (locale in ('id', 'en')),
  consent_at timestamptz not null,
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  confirm_token_hash text,
  confirm_expires_at timestamptz,
  edit_code_hash text,
  edit_code_expires_at timestamptz,
  edit_attempts int not null default 0,
  edit_token_hash text,
  edit_token_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.responses (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  answers jsonb not null,
  file_links jsonb not null default '[]'::jsonb,
  locale text not null default 'id',
  sheet_status text not null default 'pending' check (sheet_status in ('pending', 'written', 'failed')),
  sheet_error text,
  sheet_attempts int not null default 0,
  created_at timestamptz not null default now()
);

create table public.notification_queue (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  subscriber_id uuid not null references public.subscribers (id) on delete cascade,
  channel text not null default 'email' check (channel in ('email', 'whatsapp')),
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed', 'skipped')),
  attempts int not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  claimed_at timestamptz,
  unique (job_id, subscriber_id, channel)
);

create table public.admin_codes (
  email text primary key,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0
);

create index jobs_status_idx on public.jobs (status);
create index responses_job_idx on public.responses (job_id, created_at desc);
create index responses_sheet_idx on public.responses (sheet_status, created_at);
create index subscribers_confirm_idx on public.subscribers (confirm_token_hash);
create index notification_status_idx on public.notification_queue (status, created_at);

create function public.touch_updated_at() returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger jobs_touch before update on public.jobs
for each row execute function public.touch_updated_at();
create trigger subscribers_touch before update on public.subscribers
for each row execute function public.touch_updated_at();

create function public.list_open_jobs()
returns table (
  id uuid,
  slug text,
  title jsonb,
  description jsonb,
  brand text,
  deadline date,
  compensation jsonb
)
language sql
stable
security definer
set search_path = public
as $$
  select j.id, j.slug, j.title, j.description, j.brand, j.deadline, j.compensation
  from public.jobs j
  where j.status = 'published'
    and (j.deadline is null or j.deadline >= public.jakarta_today())
  order by j.published_at desc nulls last, j.created_at desc;
$$;

create function public.get_open_job(p_slug text)
returns table (
  id uuid,
  slug text,
  title jsonb,
  description jsonb,
  brand text,
  deadline date,
  compensation jsonb,
  form jsonb,
  accepting boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select j.id, j.slug, j.title, j.description, j.brand, j.deadline, j.compensation, j.form,
    (j.status = 'published' and (j.deadline is null or j.deadline >= public.jakarta_today())) as accepting
  from public.jobs j
  where j.slug = p_slug and j.status = 'published';
$$;

create function public.submit_response(p_job_id uuid, p_answers jsonb, p_file_links jsonb, p_locale text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  j public.jobs;
  new_id uuid;
begin
  select * into j from public.jobs where id = p_job_id;
  if not found then raise exception 'not_found'; end if;
  if j.status <> 'published' then raise exception 'job_not_open'; end if;
  if j.deadline is not null and j.deadline < public.jakarta_today() then
    raise exception 'job_closed';
  end if;
  if jsonb_typeof(coalesce(p_answers, 'null'::jsonb)) <> 'object' then
    raise exception 'invalid_answers';
  end if;
  insert into public.responses (job_id, answers, file_links, locale)
  values (p_job_id, p_answers, coalesce(p_file_links, '[]'::jsonb), coalesce(nullif(p_locale, ''), 'id'))
  returning id into new_id;
  return new_id;
end;
$$;

create function public.claim_sheet_writes(p_limit int)
returns setof public.responses
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with picked as (
    select r.id
    from public.responses r
    where r.sheet_attempts < 8
      and (
        r.sheet_status = 'failed'
        or (r.sheet_status = 'pending' and r.created_at < now() - interval '1 minute')
      )
    order by r.created_at
    for update skip locked
    limit p_limit
  )
  update public.responses r
  set sheet_attempts = r.sheet_attempts + 1
  from picked
  where r.id = picked.id
  returning r.*;
end;
$$;

create function public.claim_notifications(p_limit int)
returns setof public.notification_queue
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with picked as (
    select q.id
    from public.notification_queue q
    where q.channel = 'email'
      and q.attempts < 5
      and (
        q.status in ('pending', 'failed')
        or (q.status = 'sending' and q.claimed_at < now() - interval '10 minutes')
      )
    order by q.created_at
    for update skip locked
    limit p_limit
  )
  update public.notification_queue q
  set status = 'sending',
      attempts = q.attempts + 1,
      claimed_at = now()
  from picked
  where q.id = picked.id
  returning q.*;
end;
$$;

alter table public.jobs enable row level security;
alter table public.subscribers enable row level security;
alter table public.responses enable row level security;
alter table public.notification_queue enable row level security;
alter table public.admin_codes enable row level security;

revoke all on table public.jobs from public, anon, authenticated;
revoke all on table public.subscribers from public, anon, authenticated;
revoke all on table public.responses from public, anon, authenticated;
revoke all on table public.notification_queue from public, anon, authenticated;
revoke all on table public.admin_codes from public, anon, authenticated;
grant all on table public.jobs to service_role;
grant all on table public.subscribers to service_role;
grant all on table public.responses to service_role;
grant all on table public.notification_queue to service_role;
grant all on table public.admin_codes to service_role;

revoke all on function public.list_open_jobs() from public;
revoke all on function public.get_open_job(text) from public;
revoke all on function public.submit_response(uuid, jsonb, jsonb, text) from public;
revoke all on function public.claim_sheet_writes(int) from public, anon, authenticated;
revoke all on function public.claim_notifications(int) from public, anon, authenticated;
grant execute on function public.list_open_jobs() to anon, authenticated, service_role;
grant execute on function public.get_open_job(text) to anon, authenticated, service_role;
grant execute on function public.submit_response(uuid, jsonb, jsonb, text) to anon, authenticated, service_role;
grant execute on function public.claim_sheet_writes(int) to service_role;
grant execute on function public.claim_notifications(int) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'submissions',
  'submissions',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'video/mp4']
)
on conflict (id) do nothing;

drop policy if exists "public read submissions" on storage.objects;
create policy "public read submissions" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'submissions');
