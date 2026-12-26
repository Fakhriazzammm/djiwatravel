-- Email automation: receipts, install/quota reminders, shipping status and Admin broadcasts.
-- Additive only. Every automation starts OFF; Admin turns each one on at /admin/email.

alter table public.travel_email_outbox alter column order_id drop not null;
alter table public.travel_email_outbox add column if not exists kind text not null default 'order_status';
alter table public.travel_email_outbox add column if not exists broadcast_id uuid;
create index if not exists travel_email_outbox_kind_idx on public.travel_email_outbox (kind, created_at desc);

create table if not exists public.email_automation_settings (
  kind text primary key,
  enabled boolean not null default false,
  updated_by text,
  updated_at timestamptz not null default now()
);
insert into public.email_automation_settings (kind) values
  ('receipt'), ('install_reminder'), ('shopping_status'), ('shipping_status'), ('low_quota')
on conflict (kind) do nothing;

create table if not exists public.email_optouts (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);

create table if not exists public.email_broadcasts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  subject text not null check (char_length(subject) between 3 and 150),
  body_text text not null check (char_length(body_text) between 5 and 5000),
  segment text not null check (segment in ('not_installed', 'all_buyers', 'members', 'custom')),
  status text not null default 'queued' check (status in ('queued', 'cancelled')),
  recipient_count integer not null default 0 check (recipient_count >= 0),
  draft jsonb,
  created_by text not null,
  created_at timestamptz not null default now()
);

alter table public.email_automation_settings enable row level security;
alter table public.email_optouts enable row level security;
alter table public.email_broadcasts enable row level security;
grant select, insert, update on table public.email_automation_settings to djiwatravel_app;
grant select, insert on table public.email_optouts to djiwatravel_app;
grant select, insert, update on table public.email_broadcasts to djiwatravel_app;
