-- Titip Belanja: the domestic leg. After "Tiba di Indonesia" an order is handed to an Indonesian
-- courier ("DISPATCHED") before it is received. `courier` / `tracking_number` keep the Japan leg;
-- the domestic courier and its tracking number get their own columns.
-- Rollback: update shopping_orders set status = 'ARRIVED' where status = 'DISPATCHED'; then restore the
-- previous check constraint and drop the two columns.
alter table shopping_orders drop constraint if exists shopping_orders_status_check;
alter table shopping_orders add constraint shopping_orders_status_check check (status in (
  'PAYMENT_PENDING','PAID','PURCHASED','SHIPPED','ARRIVED','DISPATCHED','DELIVERED','CANCELLED','EXPIRED'));
alter table shopping_orders add column if not exists domestic_courier text
  check (domestic_courier is null or char_length(domestic_courier) <= 60);
alter table shopping_orders add column if not exists domestic_tracking text
  check (domestic_tracking is null or char_length(domestic_tracking) <= 80);
