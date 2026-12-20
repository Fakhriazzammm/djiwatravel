import { pool } from "@/db/client.server";
import { PROVISIONING_DELAY_MS } from "./esim-provisioning-delay";

/** Paid orders of one IAK product stuck at the provider before the product is taken off sale. */
export const IAK_PRODUCT_BLOCK_THRESHOLD = 2;
const CACHE_MS = 60_000;

export type BlockedIakProduct = { packageCode: string; stuckOrders: number; since: string };

let cache: { at: number; blocked: BlockedIakProduct[] } | null = null;

/**
 * IAK lists a product as `active` even while its supplier cannot fulfil it, so availability is
 * derived from our own orders: a product with two or more paid orders that IAK accepted but has
 * not delivered for 15 minutes is closed, and reopens by itself once a later order is delivered
 * (or the stuck ones resolve).
 */
export async function loadBlockedIakProducts(): Promise<BlockedIakProduct[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.blocked;
  const result = await pool.query(
    `with stuck as (
       select i.provider_package_code as code, coalesce(o.paid_at, o.updated_at) as at
         from public.customer_orders o
         join public.customer_order_items i on i.order_id = o.id
         join public.esim_provisioning_orders p on p.order_id = o.id and p.provider_order_no is not null
        where i.provider_package_code like 'iak:%'
          and o.fulfillment_mode <> 'preorder'
          and o.status in ('PAYMENT_CONFIRMED', 'PROVISIONING')
          and coalesce(o.paid_at, o.updated_at) < now() - make_interval(secs => $1)
     ), delivered as (
       select i.provider_package_code as code, max(coalesce(o.paid_at, o.created_at)) as at
         from public.customer_orders o
         join public.customer_order_items i on i.order_id = o.id
        where i.provider_package_code like 'iak:%' and o.status in ('READY', 'INSTALLED')
        group by 1
     )
     select s.code, count(*)::int as n, min(s.at) as since
       from stuck s left join delivered d on d.code = s.code
      group by s.code, d.at
     having count(*) >= $2 and (d.at is null or d.at < max(s.at))`,
    [PROVISIONING_DELAY_MS / 1000, IAK_PRODUCT_BLOCK_THRESHOLD],
  );
  const blocked = (result.rows as Array<{ code: string; n: number; since: Date | string }>).map(
    (row) => ({
      packageCode: row.code,
      stuckOrders: Number(row.n),
      since: new Date(row.since).toISOString(),
    }),
  );
  cache = { at: Date.now(), blocked };
  return blocked;
}

export async function blockedIakPackageCodes(): Promise<Set<string>> {
  return new Set((await loadBlockedIakProducts().catch(() => [])).map((item) => item.packageCode));
}
