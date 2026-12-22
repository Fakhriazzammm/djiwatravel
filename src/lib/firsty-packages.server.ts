import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";
import { FirstyApiError, firstyGet } from "./firsty";
import { parseFirstyOrderNo } from "./firsty-order";
import { mapFirstyPackages } from "./firsty-packages";
import { notifyFirstyQuotaLow } from "./firsty-quota-alert.server";
import { refreshTravelOrderProvisioning } from "./esim-provisioning-refresh.server";

type Source = "webhook" | "poll" | "reconcile";

/**
 * Re-reads one order's packages and usage from Firsty and stores them (tasks F and G). Idempotent:
 * rows are keyed by packageReference and usage is a running total, so a repeated or out-of-order
 * event only overwrites with the newest read. Returns the number of packages stored.
 */
export async function syncFirstyPackages(
  orderId: string,
  source: Source = "webhook",
): Promise<number> {
  const found = await db.execute(
    sql`select p.id, p.provider_order_no from public.esim_provisioning_orders p
        where p.provider = 'firsty' and p.order_id = coalesce(
          (select topup_for_order_id from public.customer_orders where id = ${orderId}::uuid), ${orderId}::uuid)
        limit 1`,
  );
  const row = found.rows[0] as { id?: string; provider_order_no?: string | null } | undefined;
  const refs = row?.provider_order_no ? parseFirstyOrderNo(row.provider_order_no) : null;
  if (!row?.id || !refs) return 0;

  const base = `/profiles/${encodeURIComponent(refs.profileReference)}/esims/${encodeURIComponent(refs.esimReference)}`;
  const [packages, usage] = await Promise.all([
    firstyGet<{ data?: { packages?: never[] } }>(`${base}/packages`),
    firstyGet<{ data?: { packages?: never[] } }>(`${base}/usage`),
  ]);
  const mapped = mapFirstyPackages(packages, usage);

  for (const pkg of mapped) {
    const stored = await db.execute(sql`
      insert into public.firsty_packages (
        provisioning_order_id, package_reference, esim_reference, profile_reference,
        external_transaction_id, plan_reference, status, allowance_mb, activated_at, expires_at,
        ended_at, last_event_at, updated_at
      ) values (
        ${row.id}::uuid, ${pkg.packageReference}, ${refs.esimReference}, ${refs.profileReference},
        ${pkg.externalTransactionId}, ${pkg.planReference}, ${pkg.status}, ${pkg.allowanceMb},
        ${pkg.activatedAt}::timestamptz, ${pkg.expiresAt}::timestamptz,
        case when ${pkg.status} in ('ended','exhausted','expired','terminated') then now() end, now(), now()
      )
      on conflict (package_reference) do update set
        status = excluded.status,
        allowance_mb = coalesce(excluded.allowance_mb, public.firsty_packages.allowance_mb),
        activated_at = coalesce(excluded.activated_at, public.firsty_packages.activated_at),
        expires_at = coalesce(excluded.expires_at, public.firsty_packages.expires_at),
        ended_at = coalesce(public.firsty_packages.ended_at, excluded.ended_at),
        last_event_at = now(), updated_at = now()
      returning id`);
    const packageId = (stored.rows[0] as { id?: string } | undefined)?.id;
    if (!packageId || pkg.usedMb === null) continue;
    await db.execute(sql`
      insert into public.firsty_package_usage (package_id, used_mb, remaining_mb, reading_at, source, updated_at)
      values (${packageId}::uuid, ${pkg.usedMb}, ${pkg.remainingMb}, now(), ${source}, now())
      on conflict (package_id) do update set
        used_mb = excluded.used_mb, remaining_mb = excluded.remaining_mb,
        reading_at = now(), source = excluded.source, updated_at = now()`);
  }
  // Low-quota push to the owner; a failed alert never fails the usage sync.
  if (mapped.some((pkg) => pkg.usedMb !== null)) {
    await notifyFirstyQuotaLow(row.id).catch((error: unknown) => {
      console.warn("[firsty] quota alert skipped", {
        orderId,
        message: error instanceof Error ? error.message.slice(0, 120) : "unknown",
      });
    });
  }
  return mapped.length;
}

export type FirstyReconcileReport = {
  checked: number;
  repaired: number;
  failed: number;
  balanceLow: boolean;
};

/** Orders not yet delivered, or last reconciled over this long ago. */
const STALE_HOURS = 6;
const BATCH = 40;

/**
 * Scheduled reconciliation (task K). Firsty stops retrying a webhook after its window, so an event
 * we answered 5xx for, or never received, is only recovered by reading the order again. Oldest
 * reconciled orders go first; a 402 means the Firsty balance is low and ends the run early.
 */
export async function reconcileFirstyOrders(): Promise<FirstyReconcileReport> {
  const run = await db.execute(
    sql`insert into public.firsty_reconcile_runs default values returning id`,
  );
  const runId = (run.rows[0] as { id: string }).id;
  const report: FirstyReconcileReport = { checked: 0, repaired: 0, failed: 0, balanceLow: false };
  let fatal: string | null = null;

  try {
    const open = await db.execute(sql`
      select order_id from public.esim_provisioning_orders
      where provider = 'firsty' and provider_order_no is not null
        and created_at > now() - interval '120 days'
        and (status <> 'READY' or last_reconciled_at is null
             or last_reconciled_at < now() - make_interval(hours => ${STALE_HOURS}))
      order by last_reconciled_at asc nulls first
      limit ${BATCH}`);
    for (const row of open.rows as Array<{ order_id: string }>) {
      report.checked += 1;
      try {
        const before = await db.execute(
          sql`select status from public.esim_provisioning_orders where order_id = ${row.order_id}::uuid`,
        );
        await refreshTravelOrderProvisioning(row.order_id, { force: true });
        await syncFirstyPackages(row.order_id, "reconcile");
        const after = await db.execute(
          sql`update public.esim_provisioning_orders set last_reconciled_at = now()
              where order_id = ${row.order_id}::uuid returning status`,
        );
        if (
          (before.rows[0] as { status?: string })?.status !==
          (after.rows[0] as { status?: string })?.status
        ) {
          report.repaired += 1;
        }
      } catch (error) {
        report.failed += 1;
        if (error instanceof FirstyApiError && error.isBalanceLow) {
          report.balanceLow = true;
          break;
        }
      }
    }
  } catch (error) {
    fatal = error instanceof Error ? error.message.slice(0, 200) : "unknown";
  }

  await db.execute(sql`
    update public.firsty_reconcile_runs set finished_at = now(), checked = ${report.checked},
      repaired = ${report.repaired}, failed = ${report.failed}, balance_low = ${report.balanceLow},
      error = ${fatal} where id = ${runId}::uuid`);
  if (fatal) throw new Error(fatal);
  return report;
}
