begin;
-- Reseller-only notification feed. Rows are written by triggers so every code path
-- (webhook, sweep, Admin action) produces them and none can be missed.
create table if not exists public.reseller_notifications (
  id uuid primary key default gen_random_uuid(),
  reseller_id uuid not null references public.resellers(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null default '',
  href text,
  dedupe_key text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (reseller_id, dedupe_key)
);
create index if not exists reseller_notifications_feed_idx
  on public.reseller_notifications (reseller_id, created_at desc);
create index if not exists reseller_notifications_unread_idx
  on public.reseller_notifications (reseller_id) where read_at is null;
alter table public.reseller_notifications enable row level security;

create or replace function public.reseller_rp(n bigint) returns text language sql immutable as
$$ select 'Rp' || replace(to_char(n, 'FM999G999G999G999'), ',', '.') $$;

create or replace function public.reseller_notify(
  p_reseller uuid, p_kind text, p_title text, p_body text, p_href text, p_key text
) returns void language sql as
$$ insert into public.reseller_notifications (reseller_id, kind, title, body, href, dedupe_key)
   values (p_reseller, p_kind, p_title, p_body, p_href, p_key)
   on conflict (reseller_id, dedupe_key) do nothing $$;

-- New store order waiting for the customer to pay.
create or replace function public.trg_reseller_store_order() returns trigger language plpgsql as $$
begin
  if new.channel = 'store' then
    perform public.reseller_notify(new.reseller_id, 'store_order',
      'Pesanan toko baru',
      new.customer_name || ' memesan paket seharga ' || public.reseller_rp(new.sell_price_idr) || '. Menunggu pembayaran pelanggan.',
      '/reseller/laporan', 'store_order:' || new.order_id);
  end if;
  return new;
end $$;
drop trigger if exists reseller_store_order_notify on public.reseller_orders;
create trigger reseller_store_order_notify after insert on public.reseller_orders
  for each row execute function public.trg_reseller_store_order();

-- Customer paid a store order.
create or replace function public.trg_reseller_order_paid() returns trigger language plpgsql as $$
declare ro record;
begin
  if new.status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED')
     and old.status is distinct from new.status
     and old.status not in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED') then
    select reseller_id, customer_name, sell_price_idr, wholesale_idr into ro
      from public.reseller_orders where order_id = new.id and channel = 'store';
    if found then
      perform public.reseller_notify(ro.reseller_id, 'order_paid',
        'Pesanan dibayar, untung ' || public.reseller_rp((ro.sell_price_idr - ro.wholesale_idr)::bigint),
        ro.customer_name || ' sudah membayar ' || public.reseller_rp(ro.sell_price_idr::bigint) || '. eSIM sedang diproses.',
        '/reseller/laporan', 'order_paid:' || new.id);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists reseller_order_paid_notify on public.customer_orders;
create trigger reseller_order_paid_notify after update of status on public.customer_orders
  for each row execute function public.trg_reseller_order_paid();

-- Withdrawal outcome.
create or replace function public.trg_reseller_withdrawal() returns trigger language plpgsql as $$
begin
  if new.status is distinct from old.status and new.status in ('paid','rejected') then
    perform public.reseller_notify(new.reseller_id, 'withdrawal',
      case new.status when 'paid' then 'Penarikan ditransfer' else 'Penarikan ditolak' end,
      public.reseller_rp(new.amount_idr::bigint) || case new.status when 'paid' then ' sudah ditransfer ke rekening Anda.'
        else ' tidak diproses' || coalesce(': ' || nullif(new.admin_note, ''), '.') end,
      '/reseller/mutasi', 'withdrawal:' || new.id || ':' || new.status);
  end if;
  return new;
end $$;
drop trigger if exists reseller_withdrawal_notify on public.reseller_withdrawals;
create trigger reseller_withdrawal_notify after update on public.reseller_withdrawals
  for each row execute function public.trg_reseller_withdrawal();

-- Domain purchase progress.
create or replace function public.trg_reseller_domain_order() returns trigger language plpgsql as $$
begin
  if new.status = 'purchased' and old.status is distinct from 'purchased' then
    perform public.reseller_notify(new.reseller_id, 'domain', 'Domain dibeli',
      new.domain || ' sudah dibeli. DNS diatur otomatis, HTTPS aktif dalam beberapa menit.',
      '/reseller/domain', 'domain_bought:' || new.id);
  elsif new.status = 'requested' and new.error is not null and new.error is distinct from old.error then
    perform public.reseller_notify(new.reseller_id, 'domain', 'Pembelian domain tertunda',
      new.domain || ' sudah dibayar tetapi belum berhasil dibeli. Admin menindaklanjuti; dana aman.',
      '/reseller/domain', 'domain_failed:' || new.id);
  elsif new.status = 'cancelled' and old.status is distinct from 'cancelled' and new.paid_at is null then
    perform public.reseller_notify(new.reseller_id, 'domain', 'Pembelian domain dibatalkan',
      new.domain || ' dibatalkan.', '/reseller/domain', 'domain_cancel:' || new.id);
  elsif new.refunded_at is not null and old.refunded_at is null then
    perform public.reseller_notify(new.reseller_id, 'domain', 'Pembelian domain dibatalkan',
      new.domain || ' dibatalkan; dana ' || public.reseller_rp(new.price_idr::bigint) || ' kembali ke deposit.',
      '/reseller/domain', 'domain_cancel:' || new.id);
  end if;
  return new;
end $$;
drop trigger if exists reseller_domain_order_notify on public.reseller_domain_orders;
create trigger reseller_domain_order_notify after update on public.reseller_domain_orders
  for each row execute function public.trg_reseller_domain_order();

-- Domain went live with HTTPS.
create or replace function public.trg_reseller_domain_live() returns trigger language plpgsql as $$
begin
  if new.custom_domain_status = 'verified' and old.custom_domain_status is distinct from 'verified' then
    perform public.reseller_notify(new.id, 'domain', 'Domain toko aktif',
      new.custom_domain || ' sudah aktif dengan HTTPS.', '/reseller/domain', 'domain_live:' || new.custom_domain);
  end if;
  return new;
end $$;
drop trigger if exists reseller_domain_live_notify on public.resellers;
create trigger reseller_domain_live_notify after update of custom_domain_status on public.resellers
  for each row execute function public.trg_reseller_domain_live();
commit;
