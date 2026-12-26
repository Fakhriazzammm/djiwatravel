import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";
import { createCustomerNotification } from "./push.server";
import { readHomeEsimConfig } from "./home-esim-config.server";
import { quotaAlert, type QuotaReading } from "./firsty-quota-alert";

/**
 * After a Firsty usage reading (webhook, live poll or reconcile), tells the eSIM's owner once when
 * its quota falls to the Admin threshold (Home eSIM settings, 20% by default). Members only: a guest
 * has no account to notify. Idempotent through the notification event key.
 */
export async function notifyFirstyQuotaLow(provisioningId: string) {
  const owner = await db.execute(sql`
    select o.id as order_id, o.customer_auth_subject
      from public.esim_provisioning_orders p
      join public.customer_orders o on o.id = p.order_id
     where p.id = ${provisioningId}::uuid and o.customer_auth_subject is not null limit 1`);
  const order = owner.rows[0] as { order_id: string; customer_auth_subject: string } | undefined;
  if (!order) return { notified: false as const };

  const readings = await db.execute(sql`
    select k.status, k.allowance_mb, u.used_mb
      from public.firsty_packages k
      left join public.firsty_package_usage u on u.package_id = k.id
     where k.provisioning_order_id = ${provisioningId}::uuid`);
  const threshold = (await readHomeEsimConfig()).config.lowQuotaPercent;
  const alert = quotaAlert(
    provisioningId,
    (readings.rows as Array<Record<string, unknown>>).map((r): QuotaReading => ({
      status: String(r["status"]),
      allowanceMb: r["allowance_mb"] == null ? null : Number(r["allowance_mb"]),
      usedMb: r["used_mb"] == null ? null : Number(r["used_mb"]),
    })),
    threshold,
  );
  if (!alert) return { notified: false as const };

  const result = await createCustomerNotification({
    subject: order.customer_auth_subject,
    orderId: order.order_id,
    type: "esim_quota_low",
    title: `Kuota eSIM tinggal ${alert.remainingPercent}%`,
    body: `Sisa ${alert.remainingLabel}. Tambah kuota sekarang, masuk ke eSIM yang sama tanpa pasang ulang.`,
    href: `/my-esim/${order.order_id}?topup=1`,
    eventKey: alert.eventKey,
    source: "firsty_usage",
  });
  if (result.created) {
    const { queueLowQuotaEmail } = await import("./email-automation.server");
    await queueLowQuotaEmail({
      orderId: order.order_id,
      subject: order.customer_auth_subject,
      eventKey: alert.eventKey,
      title: `Kuota eSIM tinggal ${alert.remainingPercent}%`,
      body: `Sisa ${alert.remainingLabel}. Tambah kuota sekarang, masuk ke eSIM yang sama tanpa pasang ulang.`,
    }).catch(() => undefined);
  }
  return { notified: result.created };
}
