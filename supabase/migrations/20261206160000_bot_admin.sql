-- API keys for bots acting as admins, and the audit log of what they do.
-- The secret is never stored. key_hash is sha256 of the bearer token.

create table public.bot_keys (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  key_hash text not null unique,
  prefix text not null,
  scopes text[] not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  bot_key_id uuid references public.bot_keys (id) on delete set null,
  bot_name text not null,
  action text not null,
  target text,
  ok boolean not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_events_created_idx on public.audit_events (created_at desc);

alter table public.bot_keys enable row level security;
alter table public.audit_events enable row level security;

revoke all on table public.bot_keys from public, anon, authenticated;
revoke all on table public.audit_events from public, anon, authenticated;
grant all on table public.bot_keys to service_role;
grant all on table public.audit_events to service_role;
