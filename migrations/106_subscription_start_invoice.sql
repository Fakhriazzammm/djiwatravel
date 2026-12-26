-- First-period invoice for a customer who starts a data subscription from their eSIM page.
-- kind 'start': subscription_reference holds 'start:<provisioning_order_id>' until Firsty returns the real one.
-- Additive. Rollback: drop the index and the column.
alter table public.firsty_subscription_invoices
  add column if not exists kind text not null default 'renewal' check (kind in ('renewal', 'start'));
create unique index if not exists firsty_subscription_invoices_one_start_idx
  on public.firsty_subscription_invoices (provisioning_order_id) where kind = 'start' and status = 'PENDING';
