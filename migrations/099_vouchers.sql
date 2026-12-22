-- Voucher diskon (checkout). A voucher is an Admin-managed discount; one redemption row per order
-- records what it took off, so usage limits, refunds and reports read the order, not the browser.
-- The order's total_amount is already net of the discount (Mayar and Djiwa Pay charge that column);
-- subtotal/markup keep the price before discount, discount_amount the difference.
-- Additive. Rollback: drop voucher_redemptions, vouchers, then the two customer_orders columns.
create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  title text not null check (char_length(title) between 1 and 80),
  description text not null default '' check (char_length(description) <= 240),
  kind text not null check (kind in ('percent', 'fixed')),
  value integer not null check (value > 0),
  max_discount_idr integer check (max_discount_idr is null or max_discount_idr > 0),
  min_spend_idr integer not null default 0 check (min_spend_idr >= 0),
  products text[] not null default array['esim']::text[] check (cardinality(products) >= 1),
  members_only boolean not null default false,
  listed boolean not null default true,
  active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit integer check (usage_limit is null or usage_limit > 0),
  per_customer_limit integer not null default 1 check (per_customer_limit > 0),
  created_by text not null default 'admin',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100)
);
create unique index if not exists vouchers_code_upper_idx on public.vouchers (upper(code));

create table if not exists public.voucher_redemptions (
  id uuid primary key default gen_random_uuid(),
  voucher_id uuid not null references public.vouchers(id),
  product text not null,
  order_id uuid not null unique,
  customer_key text not null,
  discount_idr integer not null check (discount_idr > 0),
  created_at timestamptz not null default now()
);
create index if not exists voucher_redemptions_voucher_idx on public.voucher_redemptions (voucher_id);
create index if not exists voucher_redemptions_customer_idx on public.voucher_redemptions (voucher_id, customer_key);

alter table public.customer_orders add column if not exists voucher_code text;
alter table public.customer_orders add column if not exists discount_amount numeric not null default 0;

GRANT SELECT, INSERT, UPDATE ON public.vouchers TO djiwatravel_app;
GRANT SELECT, INSERT ON public.voucher_redemptions TO djiwatravel_app;
