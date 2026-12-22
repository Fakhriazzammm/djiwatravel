-- Kampanye Liburan Natal & Tahun Baru 2026/27: diskon 10% eSIM internasional (bukan Indonesia).
-- Idempotent seed; Admin can edit or switch it off at /admin/vouchers. Rollback: delete the row
-- (only safe while it has no redemptions).
insert into public.vouchers
  (code, title, description, kind, value, max_discount_idr, min_spend_idr, products,
   international_only, listed, active, starts_at, ends_at, per_customer_limit, created_by)
select 'NATAL10', 'Liburan Natal & Tahun Baru 10%', 'Diskon 10% untuk eSIM internasional.',
       'percent', 10, 50000, 0, array['esim'], true, true, true,
       '2026-12-22T00:00:00+07', '2027-01-04T23:59:59+07', 1, 'system'
where not exists (select 1 from public.vouchers where upper(code) = 'NATAL10');
