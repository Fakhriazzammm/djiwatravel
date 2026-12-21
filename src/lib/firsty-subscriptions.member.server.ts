import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client.server";
import { customerOrders } from "../../drizzle/schema";
import { getAuthenticatedUser } from "./customer-session.fn";
import { readSubscriptionForOrder } from "./firsty-subscriptions.server";

export async function memberSubscriptionHandler({ data }: { data: unknown }) {
  const { orderId } = z.object({ orderId: z.string().uuid() }).parse(data);
  const user = await getAuthenticatedUser();
  const owned = await db.select({ id: customerOrders.id }).from(customerOrders)
    .where(and(eq(customerOrders.id, orderId), eq(customerOrders.customerAuthSubject, user.id))).limit(1);
  if (owned.length === 0) return null;
  const s = await readSubscriptionForOrder(orderId);
  if (!s) return null;
  return {
    status: s.status,
    planName: s.planName ?? "Langganan data",
    priceIdr: s.priceIdr,
    nextRenewalAt: s.nextRenewalAt,
    periodEndsAt: s.periodEndsAt,
  };
}
