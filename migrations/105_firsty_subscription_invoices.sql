-- Renewal billing for Firsty subscriptions: one Mayar invoice per renewal period.
-- Additive. Rollback: drop table public.firsty_subscription_invoices.
create table if not exists public.firsty_subscription_invoices (
  id uuid primary key default gen_random_uuid(),
  subscription_reference text not null,
  provisioning_order_id uuid not null references public.esim_provisioning_orders(id),
  plan_reference text not null,
  due_at timestamptz not null,
  amount_idr integer not null check (amount_idr > 0),
  status text not null default 'PENDING' check (status in ('PENDING','PAID','VOID')),
  invoice_id text,
  transaction_id text,
  payment_url text,
  terminate_action_reference text,
  restarted boolean not null default false,
  finance_posted boolean not null default false,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (subscription_reference, due_at)
);
create index if not exists firsty_subscription_invoices_open_idx
  on public.firsty_subscription_invoices (status) where status = 'PENDING' or not finance_posted;
grant select, insert, update on public.firsty_subscription_invoices to djiwatravel_app;
