-- Traffic dashboard: browser family per event (Chrome, Safari, ...). The server derives it from the
-- User-Agent and stores only the family name; the User-Agent itself is never stored. Additive, nullable.
alter table public.site_events add column if not exists browser text;

-- Live counter and range scans read page views by time.
create index if not exists site_events_page_view_idx
  on public.site_events (created_at desc)
  where event_name = 'page_view';
