-- Firsty package, usage and reconciliation schema (docs/PLAN-firsty-reconciliation.md, tasks F, G, K).
--
-- WRITTEN, NOT APPLIED. Apply only with scripts/apply-migrations.sh after the owner approves.
-- Every statement is additive and idempotent: a second apply is a no-op. Rollback, if ever needed,
-- is dropping the added tables/columns by hand; no older code path reads them.

-- 1. One row per Firsty package on an eSIM we ordered (G). Keyed by Firsty's packageReference, and
-- matched from package webhooks through our own externalTransactionId (provider_transaction_id of
-- the provisioning order, or the id of a later top-up order).
create table if not exists public.firsty_packages (
  id uuid primary key default gen_random_uuid(),
  provisioning_order_id uuid not null references public.esim_provisioning_orders(id),
  package_reference text not null unique,
  esim_reference text not null,
  profile_reference text not null,
  external_transaction_id text,
  plan_reference text,
  status text not null default 'pending',
  allowance_mb numeric,
  activated_at timestamptz,
  expires_at timestamptz,
  ended_at timestamptz,
  last_event_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists firsty_packages_order_idx on public.firsty_packages (provisioning_order_id);
create index if not exists firsty_packages_external_idx on public.firsty_packages (external_transaction_id);
create index if not exists firsty_packages_esim_idx on public.firsty_packages (esim_reference);

-- 2. Usage snapshots (F). `used_mb` is the running total Firsty reports, not a delta, so a repeated
-- or out-of-order webhook only ever overwrites the row with the newest reading.
create table if not exists public.firsty_package_usage (
  package_id uuid primary key references public.firsty_packages(id) on delete cascade,
  used_mb numeric not null default 0,
  remaining_mb numeric,
  threshold_percent integer,
  reading_at timestamptz not null default now(),
  source text not null default 'webhook' check (source in ('webhook', 'poll', 'reconcile')),
  updated_at timestamptz not null default now()
);

-- 3. Reconciliation runs and open items (K): what the scheduled job checked and what it repaired.
create table if not exists public.firsty_reconcile_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  checked integer not null default 0,
  repaired integer not null default 0,
  failed integer not null default 0,
  balance_low boolean not null default false,
  error text
);

alter table public.esim_provisioning_orders
  add column if not exists last_reconciled_at timestamptz;
create index if not exists esim_provisioning_orders_firsty_open_idx
  on public.esim_provisioning_orders (last_reconciled_at)
  where provider = 'firsty' and status <> 'READY';

-- 4. Same runtime grants the other provider tables use (see 009_order_payment_runtime_permissions.sql).
-- Adjust the role name to the one scripts/apply-migrations.sh documents before applying.
