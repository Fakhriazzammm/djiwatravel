import { and, eq } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client.server";
import { customerOrders } from "../../drizzle/schema";
import { getAuthenticatedUser } from "./customer-session.fn";
import { readSubscriptionForOrder } from "./firsty-subscriptions.server";

export async function memberSubscriptionHandler({ data }: { data: unknown }) {
  const { orderId } = z.object({ orderId: z.string().uuid() }).parse(data);
  const user = await getAuthenticatedUser();
  const owned = await db
    .select({ id: customerOrders.id })
    .from(customerOrders)
    .where(and(eq(customerOrders.id, orderId), eq(customerOrders.customerAuthSubject, user.id)))
    .limit(1);
  if (owned.length === 0) return null;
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
