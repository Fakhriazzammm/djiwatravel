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
  if (!s) return { subscription: null, offers: await memberOffers(orderId) };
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
    offers: [],
    subscription: {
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
    },
  };
}

/** Plans the shop sells (active ones) when this eSIM has no subscription yet, plus a first invoice already open. */
async function memberOffers(orderId: string) {
  const r = await db
    .execute(
      sql`select p.plan_reference, p.name, p.price_idr, p.renewal_unit, p.renewal_count,
                 (select i.payment_url from public.firsty_subscription_invoices i
                   join public.esim_provisioning_orders po on po.id = i.provisioning_order_id
                  where po.order_id = ${orderId}::uuid and i.kind = 'start' and i.status = 'PENDING'
                    and i.plan_reference = p.plan_reference and i.payment_url is not null limit 1) as payment_url
            from public.firsty_subscription_plans p
           where p.active and p.price_idr > 0 order by p.price_idr`,
    )
    .catch(() => ({ rows: [] }));
  return (
    r.rows as Array<{
      plan_reference: string;
      name: string;
      price_idr: number;
      renewal_unit: string;
      renewal_count: number;
      payment_url: string | null;
    }>
  ).map((p) => ({
    planReference: p.plan_reference,
    name: p.name,
    priceIdr: Number(p.price_idr),
    renewalUnit: p.renewal_unit,
    renewalCount: Number(p.renewal_count),
    paymentUrl: p.payment_url,
  }));
}

export async function memberStartSubscriptionHandler({ data }: { data: unknown }) {
  const input = z
    .object({ orderId: z.string().uuid(), planReference: z.string().trim().length(10) })
    .parse(data);
  const user = await getAuthenticatedUser();
  const { requestSubscriptionStart } = await import("./firsty-subscription-billing.server");
  return requestSubscriptionStart({
    orderId: input.orderId,
    customerAuthSubject: user.id,
    planReference: input.planReference,
  });
}
