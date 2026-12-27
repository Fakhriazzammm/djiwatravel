import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";
import { FirstyApiError, firstyPatch } from "./firsty";
import { DAILY_PLAN_FUNDED_DAYS, dailyPlanServiceEnded, isDailyPlanName } from "./daily-plan-cap";
import { parseFirstyOrderNo } from "./firsty-order";
import { createCustomerNotification } from "./push.server";
import { recordAdminAction } from "./admin-audit.server";

/**
 * Enforcement for the funded-days promise on "per day" (renewing) plans.
 *
 * The provider bills the data actually consumed and refills the allowance every day for the whole
 * profile validity, so nothing in the product itself stops a customer from using 1 GB every day for
 * a year — roughly EUR 259 of data against a sale of ~Rp186.000. We charge for
 * `DAILY_PLAN_FUNDED_DAYS` days of full daily use, so that is exactly how long we keep paying: this
 * sweep suspends the eSIM once those days have passed since the plan activated.
 *
 * Suspension (not termination) on purpose: it stops the data metering immediately and an admin can
 * put the customer back with the reactivate action if this ever fires wrongly. A reachable admin
 * action matters more than the residual recurring profile fee.
 *
 * Never guesses: a row without a provider activation reading is skipped, because cutting a paying
 * customer off on a missing date would be a worse failure than the extra days of cost.
 */
export type DailyCapSweepReport = { checked: number; stopped: number; failed: number };

type CapRow = {
  order_id: string;
  subject: string | null;
  package_reference: string;
  package_name: string | null;
  provider_order_no: string | null;
  status: string;
  activated_at: Date | string | null;
};

const TERMINAL_STATUSES = "'ended', 'exhausted', 'expired', 'terminated', 'suspended'";

function toMs(value: Date | string | null): number | null {
  if (value === null) return null;
  const ms = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export async function sweepDailyPlanServiceEnds(
  now: number = Date.now(),
): Promise<DailyCapSweepReport> {
  // The order item keeps a trimmed package snapshot (no provider flags), so the plan type comes from
  // the name the customer bought — the same predicate the storefront uses (`isDailyPlanName`), with a
  // loose SQL prefilter in front of it.
  const rows = await db.execute(sql`
    select o.id as order_id, o.customer_auth_subject as subject, i.package_name_snapshot as package_name,
           k.package_reference, p.provider_order_no, k.status, k.activated_at
      from public.customer_order_items i
      join public.customer_orders o on o.id = i.order_id
      join public.esim_provisioning_orders p on p.order_id = o.id and p.provider = 'firsty'
      join public.firsty_packages k on k.provisioning_order_id = p.id
     where i.package_name_snapshot ~* '(/day|per day|per hari|harian|daily)'
       and o.status in ('READY', 'INSTALLED')
       and k.status not in (${sql.raw(TERMINAL_STATUSES)})
       and k.activated_at is not null
     order by k.activated_at asc
     limit 50`);

  const candidates = (rows.rows as unknown as CapRow[]).filter(
    (row) => row.package_name !== null && isDailyPlanName(row.package_name),
  );
  const report: DailyCapSweepReport = { checked: candidates.length, stopped: 0, failed: 0 };

  for (const row of candidates) {
    const activatedAtMs = toMs(row.activated_at);
    if (!dailyPlanServiceEnded(activatedAtMs, now)) continue;
    const refs = row.provider_order_no ? parseFirstyOrderNo(row.provider_order_no) : null;
    if (!refs) continue;
    const base = `/profiles/${encodeURIComponent(refs.profileReference)}/esims/${encodeURIComponent(refs.esimReference)}`;
    try {
      // A stable key per package: Firsty answers a repeat within 48h from its cache, so a second
      // sweep pass cannot suspend twice and cannot be mistaken for a new action.
      await firstyPatch<{ data?: { lifecycleStatus?: string } }>(
        `${base}/lifecycle`,
        { operation: "suspend" },
        `djiwa-daily-cap-${row.package_reference}`,
      );
      report.stopped += 1;
      await recordAdminAction({
        actor: "system:daily-cap",
        action: "firsty.daily_cap_stopped",
        entityType: "order",
        entityId: row.order_id,
        reason: `Paket harian: ${DAILY_PLAN_FUNDED_DAYS} hari masa pakai sudah terpakai, eSIM dihentikan`,
        before: { packageReference: row.package_reference, status: row.status },
        after: { lifecycleStatus: "suspend" },
      }).catch(() => undefined);
      if (row.subject) {
        await createCustomerNotification({
          subject: row.subject,
          orderId: row.order_id,
          type: "esim_daily_cap_stop",
          title: `Masa pakai ${DAILY_PLAN_FUNDED_DAYS} hari paket ini selesai`,
          body: `Kuota harian paket ini dibiayai untuk ${DAILY_PLAN_FUNDED_DAYS} hari masa pakai, dan itu sudah terpakai, jadi koneksi eSIM dihentikan otomatis. Butuh internet lagi? Beli paket baru — sebagian besar bisa masuk ke eSIM yang sama tanpa pasang ulang.`,
          href: `/my-esim/${row.order_id}`,
          eventKey: `daily_cap:${row.package_reference}`,
          source: "firsty_daily_cap",
        }).catch(() => undefined);
      }
    } catch (error) {
      // A 409 means Firsty is already in the state we wanted: count it as done, not as a failure.
      if (error instanceof FirstyApiError && error.status === 409) {
        report.stopped += 1;
        continue;
      }
      report.failed += 1;
      console.warn("[firsty] daily cap stop skipped", {
        orderId: row.order_id,
        message: error instanceof Error ? error.message.slice(0, 140) : "unknown",
      });
    }
  }
  return report;
}
