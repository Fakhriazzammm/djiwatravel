-- Reseller store sales (customer pays us via QRIS) and sales-balance withdrawals.
-- Sales balance is derived: sum(sell - wholesale) of paid store orders minus non-rejected withdrawals.
begin;

alter table public.reseller_orders
  add column if not exists channel text not null default 'manual' check (channel in ('manual','store'));

create table if not exists public.reseller_withdrawals (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.resellers(id),
  amount_idr integer not null check (amount_idr > 0),
  bank_name text not null check (char_length(bank_name) between 2 and 40),
  account_number text not null check (account_number ~ '^[0-9]{5,24}$'),
  account_holder text not null check (char_length(account_holder) between 2 and 80),
  status text not null default 'pending' check (status in ('pending','paid','rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index if not exists reseller_withdrawals_reseller_idx on public.reseller_withdrawals (reseller_id, created_at desc);
create index if not exists reseller_withdrawals_pending_idx on public.reseller_withdrawals (created_at) where status = 'pending';
alter table public.reseller_withdrawals enable row level security;

commit;
