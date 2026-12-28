-- Reseller program: stores, per-reseller price overrides, and wholesale order records.
-- Additive and idempotent. Money stays in Djiwa Pay (wallet); these tables hold no balances.
begin;

create table if not exists public.resellers (
  id uuid primary key default gen_random_uuid(),
  auth_subject text not null unique,
  name text not null check (char_length(name) between 2 and 60),
  slug text not null unique check (slug ~ '^[a-z0-9]([a-z0-9-]{1,28}[a-z0-9])$'),
  whatsapp text not null,
  brand_color text not null default '#C8102E' check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  markup_percent integer not null default 15 check (markup_percent between 0 and 100),
  status text not null default 'pending' check (status in ('pending','approved','suspended')),
  review_note text,
  custom_domain text unique,
  custom_domain_status text not null default 'none' check (custom_domain_status in ('none','pending','verified')),
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.reseller_prices (
  reseller_id uuid not null references public.resellers(id) on delete cascade,
  package_code text not null,
  sell_price_idr integer not null check (sell_price_idr > 0),
  updated_at timestamptz not null default now(),
  primary key (reseller_id, package_code)
);

create table if not exists public.reseller_orders (
  order_id uuid primary key references public.customer_orders(id),
  reseller_id uuid not null references public.resellers(id),
  package_code text not null,
  provider_cost_idr integer not null,
  retail_idr integer not null,
  wholesale_idr integer not null,
  sell_price_idr integer not null,
  tier text not null,
  customer_name text not null,
  customer_whatsapp text not null,
  created_at timestamptz not null default now()
);
create index if not exists reseller_orders_reseller_created_idx
  on public.reseller_orders (reseller_id, created_at desc);

alter table public.resellers enable row level security;
alter table public.reseller_prices enable row level security;
alter table public.reseller_orders enable row level security;

commit;
