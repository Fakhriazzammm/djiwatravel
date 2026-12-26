-- Turns on the receipt email automation (only that one). Others stay OFF; Admin toggles them at /admin/email.
-- Idempotent: re-running keeps the switch ON and never re-sends (outbox keys are unique per order).
update public.email_automation_settings
   set enabled = true, updated_by = 'migration 103', updated_at = now()
 where kind = 'receipt' and enabled = false;
