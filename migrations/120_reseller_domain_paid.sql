begin;
-- Domain price is now debited from the reseller's Djiwa Pay deposit when they request it.
alter table public.reseller_domain_orders
  add column if not exists pay_ref text,
  add column if not exists paid_at timestamptz,
  add column if not exists refunded_at timestamptz;
commit;
