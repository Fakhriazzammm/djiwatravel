import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";
import { getAuthenticatedUser } from "./customer-session.fn";
import type { FirstyPackageRow } from "./esim-package-view";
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

/** The signed-in customer's own eSIM packages (original plus top-ups) with their latest usage. */
export async function listFirstyPackagesHandler(orderId: string): Promise<FirstyPackageRow[]> {
  const user = await getAuthenticatedUser();
  const result = await db.execute(sql`
    select k.package_reference, k.status, k.allowance_mb, u.used_mb, k.activated_at, k.expires_at
      from public.customer_orders o
      join public.esim_provisioning_orders p on p.order_id = o.id
      join public.firsty_packages k on k.provisioning_order_id = p.id
      left join public.firsty_package_usage u on u.package_id = k.id
     where o.id = ${orderId}::uuid and o.customer_auth_subject = ${user.id}
       and o.topup_for_order_id is null and p.provider = 'firsty'
     order by k.created_at asc`);
  const iso = (v: unknown) => (v ? new Date(v as string | Date).toISOString() : null);
  const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return (result.rows as Array<Record<string, unknown>>).map((r) => ({
    reference: String(r["package_reference"]),
    status: String(r["status"]),
    allowanceMb: num(r["allowance_mb"]),
    usedMb: num(r["used_mb"]),
    activatedAt: iso(r["activated_at"]),
    expiresAt: iso(r["expires_at"]),
  }));
}
