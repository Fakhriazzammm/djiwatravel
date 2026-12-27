-- Per-member activity: a page view is linked to the signed-in account only when the visitor granted
-- analytics consent (the server checks a valid session AND a consented visitor id). Additive, nullable.
alter table public.site_events add column if not exists customer_auth_subject text;
alter table public.site_events add column if not exists standalone boolean;

create index if not exists site_events_member_idx
  on public.site_events (customer_auth_subject, created_at desc)
  where customer_auth_subject is not null;
