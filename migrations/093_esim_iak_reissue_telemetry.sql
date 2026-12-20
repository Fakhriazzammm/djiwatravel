-- Provider-agnostic eSIM re-issue and install-telemetry schema (PLAN-2026-12-20-001, task T1).
--
-- Adds the columns the sync/re-issue flow needs on esim_profiles (provider ref id, supersede
-- bookkeeping), a customer-side install telemetry table, and a re-issue request queue. All
-- statements are additive and idempotent: a second apply is a no-op and never errors.
--
-- Every statement is additive. If a production rollback is ever needed, the added
-- columns/tables can be discarded manually; no older application path depends on them and
-- superseded rows stay readable.
--
-- Apply: scripts/apply-migrations.sh (one transaction per file). Approval for production: T12.

-- 1. esim_profiles: original provider ref id + supersede chain (supersede, never erase).
alter table public.esim_profiles
  add column if not exists provider_ref_id text,
  add column if not exists superseded_at timestamptz,
  add column if not exists superseded_by_profile_id uuid references public.esim_profiles(id),
  add column if not exists supersede_reason text;

create index if not exists esim_profiles_provisioning_superseded_idx
  on public.esim_profiles (provisioning_order_id, superseded_at);

-- 2. Customer-side install telemetry. The provider gateway has no install/usage status, so
-- "installed" can only be *reported* by the customer or observed as a used code. No activation
-- code or LPA is ever stored here.
create table if not exists public.esim_install_events (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.esim_profiles(id),
  provisioning_order_id uuid references public.esim_provisioning_orders(id),
  customer_auth_subject text,
  event text not null check (event in (
    'qr_viewed',
    'install_link_opened',
    'install_attempted',
    'customer_confirmed_installed',
    'customer_reported_failed',
    'reissue_requested'
  )),
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists esim_install_events_profile_created_idx
  on public.esim_install_events (profile_id, created_at);

-- 3. Re-issue request queue. requested_by is who asked; only one 'open' request per order.
create table if not exists public.esim_reissue_requests (
  id uuid primary key default gen_random_uuid(),
  provisioning_order_id uuid not null references public.esim_provisioning_orders(id),
  profile_id uuid references public.esim_profiles(id),
  requested_by text not null check (requested_by in ('customer', 'admin')),
  status text not null default 'open' check (status in ('open', 'done', 'rejected')),
  reason text,
  handled_by text,
  created_at timestamptz not null default now(),
  handled_at timestamptz
);

create unique index if not exists esim_reissue_requests_one_open_per_order_idx
  on public.esim_reissue_requests (provisioning_order_id)
  where status = 'open';

-- 4. Runtime access for the app role, guarded so a scratch/test database without the role
-- still applies cleanly.
alter table public.esim_install_events enable row level security;
alter table public.esim_reissue_requests enable row level security;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'djiwatravel_app') then
    grant select, insert, update on table public.esim_install_events to djiwatravel_app;
    grant select, insert, update on table public.esim_reissue_requests to djiwatravel_app;

    if not exists (select 1 from pg_policies where schemaname = 'public'
      and tablename = 'esim_install_events' and policyname = 'esim_install_events_runtime') then
      create policy esim_install_events_runtime on public.esim_install_events
        to djiwatravel_app using (true) with check (true);
    end if;

    if not exists (select 1 from pg_policies where schemaname = 'public'
      and tablename = 'esim_reissue_requests' and policyname = 'esim_reissue_requests_runtime') then
      create policy esim_reissue_requests_runtime on public.esim_reissue_requests
        to djiwatravel_app using (true) with check (true);
    end if;
  end if;
end $$;
