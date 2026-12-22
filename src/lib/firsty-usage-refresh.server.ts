import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";
import { getAuthenticatedUser } from "./customer-session.fn";
import { syncFirstyPackages } from "./firsty-packages.server";

/** Firsty is asked at most once per order in this window, however often the customer refreshes. */
export const FIRSTY_USAGE_MIN_AGE_MS = 60_000;

/**
 * Pulls the live package usage of the signed-in customer's own Firsty eSIM from Firsty and stores
 * it, so My eSIM shows current figures instead of the last webhook or nightly reconcile. Ownership
 * comes from the session; a recent reading is reused to keep provider calls bounded.
 */
export async function refreshFirstyUsageHandler(orderId: string) {
  const user = await getAuthenticatedUser();
  const owned = await db.execute(sql`
    select (select max(u.reading_at) from public.firsty_packages k
              join public.firsty_package_usage u on u.package_id = k.id
             where k.provisioning_order_id = p.id) as last_reading
      from public.customer_orders o
      join public.esim_provisioning_orders p on p.order_id = o.id
     where o.id = ${orderId}::uuid and o.customer_auth_subject = ${user.id}
       and o.topup_for_order_id is null and p.provider = 'firsty' and p.status = 'READY'
     limit 1`);
  const row = owned.rows[0] as { last_reading?: string | Date | null } | undefined;
  if (!row) return { refreshed: false as const, reason: "not_owned" as const };
  const last = row.last_reading ? new Date(row.last_reading).getTime() : 0;
  if (Date.now() - last < FIRSTY_USAGE_MIN_AGE_MS)
    return { refreshed: false as const, reason: "fresh" as const };
  await syncFirstyPackages(orderId, "poll");
  return { refreshed: true as const };
}
