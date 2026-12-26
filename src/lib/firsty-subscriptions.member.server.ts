import { and, eq } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client.server";
import { customerOrders } from "../../drizzle/schema";
import { getAuthenticatedUser } from "./customer-session.fn";
import { firstyPost } from "./firsty";
import { readSubscriptionForOrder, syncFirstySubscription } from "./firsty-subscriptions.server";

async function ownedOrder(orderId: string) {
  const user = await getAuthenticatedUser();
  const owned = await db
    .select({ id: customerOrders.id })
    .from(customerOrders)
    .where(and(eq(customerOrders.id, orderId), eq(customerOrders.customerAuthSubject, user.id)))
    .limit(1);
  return owned.length > 0;
}

export async function memberSubscriptionHandler({ data }: { data: unknown }) {
  const { orderId } = z.object({ orderId: z.string().uuid() }).parse(data);
  if (!(await ownedOrder(orderId))) return null;
  const s = await readSubscriptionForOrder(orderId);
  if (!s) return null;
  const inv = await db
    .execute(
      sql`select i.payment_url, i.due_at, i.amount_idr
            from public.firsty_subscription_invoices i
            join public.esim_provisioning_orders po on po.id = i.provisioning_order_id
           where po.order_id = ${orderId}::uuid and i.status = 'PENDING' and i.payment_url is not null
           order by i.due_at desc limit 1`,
    )
    .catch(() => ({ rows: [] }));
  const open = inv.rows[0] as
    { payment_url: string; due_at: string | Date; amount_idr: number } | undefined;
  return {
    invoice: open
      ? {
          paymentUrl: open.payment_url,
          dueAt: new Date(open.due_at).toISOString(),
          amountIdr: Number(open.amount_idr),
        }
      : null,
    status: s.status,
    planName: s.planName ?? "Langganan data",
    priceIdr: s.priceIdr,
    nextRenewalAt: s.nextRenewalAt,
    periodEndsAt: s.periodEndsAt,
  };
}

/** The customer stops renewing: the subscription ends at the close of the paid period, data stays usable until then. */
export async function memberStopSubscriptionHandler({ data }: { data: unknown }) {
  const { orderId } = z.object({ orderId: z.string().uuid() }).parse(data);
  if (!(await ownedOrder(orderId))) throw new Error("eSIM tidak ditemukan.");
  const r = await db.execute(sql`
    select s.profile_reference, s.subscription_reference, s.status
      from public.firsty_subscriptions s
      join public.esim_provisioning_orders po on po.id = s.provisioning_order_id
     where po.order_id = ${orderId}::uuid and s.status <> 'terminated' limit 1`);
  const row = r.rows[0] as
    { profile_reference: string; subscription_reference: string; status: string } | undefined;
  if (!row) throw new Error("Langganan tidak ditemukan.");
  try {
    await firstyPost(
      `/profiles/${encodeURIComponent(row.profile_reference)}/subscriptions/${encodeURIComponent(row.subscription_reference)}/actions`,
      { action: "terminate", when: "period_end" },
      `djiwa-substop-${row.subscription_reference}`,
    );
  } catch (error) {
    console.error("[subscription] berhenti berlangganan ditolak", {
      reason: error instanceof Error ? error.message.slice(0, 160) : "unknown",
    });
    throw new Error("Belum bisa menghentikan langganan. Hubungi bantuan.");
  }
  await syncFirstySubscription(row.profile_reference, row.subscription_reference).catch(
    () => undefined,
  );
  return { ok: true as const };
}
