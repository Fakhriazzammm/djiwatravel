import { sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db } from "@/db/client.server";
import { placeFirstyTopup } from "./firsty-order";
import { syncFirstyPackages } from "./firsty-packages.server";
import { isMissingTableError } from "./firsty-packages";

/**
 * Fulfils a paid top-up order: one package on the eSIM issued by the origin order. The top-up has
 * its own provisioning row (READY once Firsty accepted) but no eSIM profile and no provider_order_no,
 * which stays unique to the origin eSIM. Safe to repeat: the transaction id is the idempotency key.
 */
export async function provisionFirstyTopup(orderId: string, originOrderId: string) {
  const origin = await db.execute(sql`
    select provider_order_no from public.esim_provisioning_orders
    where order_id = ${originOrderId}::uuid and provider = 'firsty' and provider_order_no is not null limit 1`);
  const orderNo = (origin.rows[0] as { provider_order_no?: string } | undefined)?.provider_order_no;
  if (!orderNo) throw new Error("firsty_topup_origin_missing");
  const item = await db.execute(
    sql`select provider_package_code from public.customer_order_items where order_id = ${orderId}::uuid limit 1`,
  );
  const packageCode = (item.rows[0] as { provider_package_code?: string } | undefined)?.provider_package_code;
  if (!packageCode) throw new Error("order_items_not_found");

  const transactionId = `DJIWA-${orderId}`;
  const leaseOwner = randomUUID();
  await db.execute(sql`insert into public.esim_provisioning_orders(order_id, provider, provider_transaction_id, status, request_fingerprint, attempt_count, provisioning_attempts, updated_at)
    values (${orderId}::uuid, 'firsty', ${transactionId}, 'PENDING', ${transactionId}, 0, 0, now())
    on conflict (order_id) do nothing`);
  const claim = await db.execute(sql`update public.esim_provisioning_orders
    set status = 'PROVISIONING', lease_owner = ${leaseOwner}, lease_expires_at = now() + interval '5 minutes',
        attempt_count = attempt_count + 1, provisioning_attempts = provisioning_attempts + 1,
        last_provisioning_error = null, updated_at = now()
    where order_id = ${orderId}::uuid and status <> 'READY'
      and (status <> 'PROVISIONING' or lease_expires_at is null or lease_expires_at < now())
    returning id`);
  if (claim.rows.length === 0) return { started: false, status: "PROVISIONING" };
  await db.execute(
    sql`update public.customer_orders set status = 'PROVISIONING', updated_at = now() where id = ${orderId}::uuid and status in ('PAYMENT_CONFIRMED','PROVISIONING_FAILED')`,
  );
  try {
    const result = await placeFirstyTopup({ transactionId, orderNo, packageCode });
    await db.execute(
      sql`update public.esim_provisioning_orders set status = 'READY', provider_status = 'READY', last_provider_response = ${JSON.stringify(result)}::jsonb, lease_owner = null, lease_expires_at = null, updated_at = now() where order_id = ${orderId}::uuid`,
    );
    await db.execute(
      sql`update public.customer_orders set status = 'READY', updated_at = now() where id = ${orderId}::uuid`,
    );
    // The package lives on the origin eSIM: store it there so quota and Admin show it at once.
    await syncFirstyPackages(originOrderId, "poll").catch((error: unknown) => {
      if (!isMissingTableError(error)) console.warn("[firsty] topup sync deferred", { orderId });
    });
    return { started: true, status: "READY", providerOrderNo: orderNo };
  } catch (error) {
    const message = error instanceof Error ? error.message.slice(0, 500) : "firsty_topup_failed";
    console.error("[firsty] topup failed", { orderId, message });
    await db.execute(
      sql`update public.esim_provisioning_orders set status = 'FAILED', last_provisioning_error = ${message}, lease_owner = null, lease_expires_at = null, updated_at = now() where order_id = ${orderId}::uuid and lease_owner = ${leaseOwner}`,
    );
    await db.execute(
      sql`update public.customer_orders set status = 'PROVISIONING_FAILED', updated_at = now() where id = ${orderId}::uuid and status = 'PROVISIONING'`,
    );
    throw error;
  }
}
