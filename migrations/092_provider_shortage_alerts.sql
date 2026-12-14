-- Provider balance shortage alerts. When a customer tries to buy something the supplier wallet cannot
-- cover (eSIM Access balance below package cost, or an unknown balance), one row per (kind, ref, reason)
-- records the demand so Admin can top up, and an email is queued to the ops address.
-- The outbox also carries non-order mail (admin alerts), so order_id becomes optional.
-- Rollback: drop table provider_shortage_alerts; delete outbox rows with order_id is null, then
-- alter table travel_email_outbox alter column order_id set not null.
create table if not exists public.provider_shortage_alerts (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  kind text not null check (char_length(kind) between 1 and 40),
  ref text not null check (char_length(ref) between 1 and 160),
  label text not null check (char_length(label) <= 200),
  reason text not null check (reason in ('unaffordable', 'balance_unknown')),
  required_units bigint,
  balance_units bigint,
  attempts integer not null default 1 check (attempts >= 1),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists provider_shortage_alerts_open_idx
  on public.provider_shortage_alerts (last_seen_at desc) where resolved_at is null;
alter table public.provider_shortage_alerts enable row level security;
grant select, insert, update on table public.provider_shortage_alerts to djiwatravel_app;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public'
    and tablename = 'provider_shortage_alerts' and policyname = 'provider_shortage_runtime') then
    create policy provider_shortage_runtime on public.provider_shortage_alerts
      to djiwatravel_app using (true) with check (true);
  end if;
end $$;

alter table public.travel_email_outbox alter column order_id drop not null;
