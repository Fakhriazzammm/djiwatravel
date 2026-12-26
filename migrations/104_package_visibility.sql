-- Admin-controlled storefront visibility per eSIM package. Absence of a row = visible.
create table if not exists public.esim_package_visibility (
  package_code text primary key,
  hidden boolean not null default true,
  updated_by text,
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.esim_package_visibility to djiwatravel_app;
