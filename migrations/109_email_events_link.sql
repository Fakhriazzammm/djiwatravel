-- Campaign stats (opened/clicked) need every email event linked to its outbox row.
-- Backfill past events by provider message id; additive and idempotent.
update public.travel_email_events e set outbox_id = o.id
  from public.travel_email_outbox o
 where e.outbox_id is null and e.message_id is not null and o.provider_email_id = e.message_id;
create index if not exists travel_email_events_outbox_idx on public.travel_email_events (outbox_id, event_type);
