-- "Langganan" as a purchase option on every Firsty package.
-- subscribable: Admin switch per package (default off, so nothing changes until Admin turns it on).
-- firsty_package_subscription_plans: the Firsty subscription plan made on demand for one package.
-- customer_orders.subscription_plan_reference: the order was bought as a subscription.
-- firsty_subscriptions.price_idr: the renewal price the customer agreed to.
-- Additive. Rollback: drop the columns and the table.
alter table public.esim_package_visibility add column if not exists subscribable boolean not null default false;
alter table public.customer_orders add column if not exists subscription_plan_reference text;
alter table public.firsty_subscriptions add column if not exists price_idr integer;
create table if not exists public.firsty_package_subscription_plans (
  package_code text primary key,
  plan_reference text not null,
  renewal_unit text not null,
  renewal_count integer not null,
  created_at timestamptz not null default now()
);
grant select, insert on public.firsty_package_subscription_plans to djiwatravel_app;
