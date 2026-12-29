-- Penghitung kunjungan toko per hari (hanya angka, tanpa data pengunjung).
begin;
create table if not exists public.reseller_store_traffic (
  reseller_id uuid not null references public.resellers(id),
  day date not null,
  views integer not null default 0,
  checkouts integer not null default 0,
  primary key (reseller_id, day)
);
alter table public.reseller_store_traffic enable row level security;
commit;
