-- Traffic growth: campaign attribution, returning visitors (opt-in random id), country, internal
-- search terms, and chart annotations. Additive only; all columns nullable.
alter table public.site_events add column if not exists visitor_id text;
alter table public.site_events add column if not exists country char(2);
alter table public.site_events add column if not exists utm_campaign text;
alter table public.site_events add column if not exists utm_medium text;

alter table public.site_events drop constraint if exists site_events_event_name_check;
alter table public.site_events add constraint site_events_event_name_check
  check (event_name in ('page_view', 'click', 'finder_submit', 'checkout_start', 'destination_view',
                        'order_start', 'search', 'search_empty'));

create index if not exists site_events_visitor_idx on public.site_events (visitor_id, created_at)
  where visitor_id is not null;
create index if not exists site_events_campaign_idx on public.site_events (utm_campaign)
  where utm_campaign is not null;

create table if not exists public.traffic_annotations (
  id uuid primary key default gen_random_uuid(),
  on_day date not null,
  label text not null check (char_length(label) between 2 and 80),
  created_by text,
  created_at timestamptz not null default now()
);
create index if not exists traffic_annotations_day_idx on public.traffic_annotations (on_day desc);
