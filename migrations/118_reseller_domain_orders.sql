-- Permintaan beli domain lewat Helipod (dibeli Admin setelah reseller membayar; harga = biaya + markup).
begin;
create table if not exists public.reseller_domain_orders (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.resellers(id),
  domain text not null check (domain ~ '^[a-z0-9][a-z0-9-]{0,60}(\.[a-z0-9-]{2,24}){1,2}$'),
  cost_idr integer not null check (cost_idr > 0),
  price_idr integer not null check (price_idr > cost_idr),
  status text not null default 'requested' check (status in ('requested','purchased','failed','cancelled')),
  helipod_domain_id text,
  dns_note text,
  error text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create unique index if not exists reseller_domain_orders_active_domain
  on public.reseller_domain_orders (domain) where status in ('requested','purchased');
alter table public.reseller_domain_orders enable row level security;
commit;
