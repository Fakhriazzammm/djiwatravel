-- SES message ids differ from provider_email_id; events of one message share message_id, so copy the
-- outbox link from the already-linked (delivered) event to its opened/clicked siblings. Idempotent.
update public.travel_email_events e set outbox_id = k.outbox_id
  from (select distinct on (message_id) message_id, outbox_id from public.travel_email_events
         where outbox_id is not null and message_id is not null order by message_id, occurred_at) k
 where e.outbox_id is null and e.message_id = k.message_id;
