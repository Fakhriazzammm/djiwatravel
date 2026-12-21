-- Firsty top-up (PLAN-firsty-reconciliation, task H): an extra package on an eSIM the customer
-- already owns is its own customer order, pointing at the order that issued the eSIM.
-- Additive and nullable: old readers ignore it. Rollback: drop the index, then the column.
alter table public.customer_orders
  add column if not exists topup_for_order_id uuid references public.customer_orders(id);
create index if not exists customer_orders_topup_for_idx
  on public.customer_orders (topup_for_order_id) where topup_for_order_id is not null;
