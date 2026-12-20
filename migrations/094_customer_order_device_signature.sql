-- Coarse per-order device signature for customer_orders (PLAN-2026-12-20-002, task T1).
--
-- Adds three nullable text columns so an order can carry a rough device fingerprint
-- (platform, browser, model) captured at checkout. All statements are additive and
-- idempotent: a second apply is a no-op and never errors.
--
-- Every statement is additive. If a production rollback is ever needed, the added columns
-- can be discarded by ignoring them. No existing application path depends on them.
--
-- Apply: scripts/apply-migrations.sh (one transaction per file). Approval for production: T4.

alter table public.customer_orders
  add column if not exists device_platform text,
  add column if not exists device_browser text,
  add column if not exists device_model text;
