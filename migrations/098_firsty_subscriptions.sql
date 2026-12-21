-- Firsty Subscriptions (developers.firsty.app/documentation/concepts/subscriptions).
-- A subscription plan is our offer (up to five Firsty package plans plus a renewal schedule); a
-- subscription runs it on one eSIM. Firsty renews and reports by webhook; billing the customer is ours.
-- Additive. Rollback: drop both tables.
create table if not exists public.firsty_subscription_plans (
  id uuid primary key default gen_random_uuid(),
  plan_reference text not null unique,
  name text not null,
  included_plan_references text[] not null check (cardinality(included_plan_references) between 1 and 5),
  renewal_unit text not null check (renewal_unit in ('month', 'day')),
  renewal_count integer not null check (renewal_count >= 1),
  price_idr integer not null check (price_idr >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.firsty_subscriptions (
  id uuid primary key default gen_random_uuid(),
  subscription_reference text not null unique,
  provisioning_order_id uuid not null references public.esim_provisioning_orders(id),
  profile_reference text not null,
  esim_reference text not null,
  plan_reference text not null,
  status text not null,
  started_at timestamptz,
  next_renewal_at timestamptz,
  period_starts_at timestamptz,
  period_ends_at timestamptz,
  terminated_at timestamptz,
  scheduled_actions jsonb not null default '[]'::jsonb,
  last_event_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists firsty_subscriptions_order_idx on public.firsty_subscriptions (provisioning_order_id);
-- Firsty allows one live subscription per profile; keep the same rule locally.
create unique index if not exists firsty_subscriptions_live_idx
  on public.firsty_subscriptions (profile_reference) where status <> 'terminated';

grant select, insert, update on public.firsty_subscription_plans to djiwatravel_app;
grant select, insert, update on public.firsty_subscriptions to djiwatravel_app;
