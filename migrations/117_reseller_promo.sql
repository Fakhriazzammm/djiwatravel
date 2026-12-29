-- Kode promo toko reseller: potongan nominal diambil dari untung reseller, bukan dari harga grosir kami.
begin;
create table if not exists public.reseller_promo_codes (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.resellers(id),
  code text not null check (code ~ '^[A-Z0-9]{3,16}$'),
  off_idr integer not null check (off_idr between 2500 and 15000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (reseller_id, code)
);
alter table public.reseller_promo_codes enable row level security;
alter table public.reseller_orders
  add column if not exists promo_code text,
  add column if not exists discount_idr integer not null default 0 check (discount_idr >= 0);
commit;
