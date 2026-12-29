begin;
-- Store sales now debit the reseller's deposit (channel 'deposit'); the customer pays the reseller
-- directly. 'store' stays for earlier Mayar-paid sales so their sales balance is untouched.
do $$
declare c record;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.reseller_orders'::regclass and contype = 'c'
              and pg_get_constraintdef(oid) ilike '%channel%'
  loop
    execute format('alter table public.reseller_orders drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.reseller_orders
  add constraint reseller_orders_channel_check check (channel in ('manual','store','deposit'));
create index if not exists reseller_orders_deposit_recent_idx
  on public.reseller_orders (reseller_id, created_at desc) where channel = 'deposit';
commit;
