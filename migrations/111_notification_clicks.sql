-- Notification click tracking (push tap). A click also counts as read. Additive, nullable.
alter table public.customer_notification_states add column if not exists clicked_at timestamptz;
