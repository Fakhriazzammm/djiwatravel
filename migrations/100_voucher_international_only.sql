-- Voucher scope: only packages that do not cover Indonesia (international eSIM).
-- Additive. Rollback: alter table public.vouchers drop column international_only.
alter table public.vouchers add column if not exists international_only boolean not null default false;
