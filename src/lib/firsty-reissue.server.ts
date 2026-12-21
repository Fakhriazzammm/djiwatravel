import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";
import { refreshTravelOrderProvisioning } from "./esim-provisioning-refresh.server";
import { firstyPost } from "./firsty";
import {
  firstyEsimVariant,
  firstyOrderNo,
  parseFirstyOrderNo,
  type FirstyEsim,
} from "./firsty-order";

export async function firstyOriginRefs(orderId: string) {
  const rows = await db.execute(sql`
    select p.id, p.provider_order_no from public.esim_provisioning_orders p
    where p.provider = 'firsty' and p.order_id = ${orderId}::uuid and p.provider_order_no is not null limit 1`);
  const row = rows.rows[0] as { id: string; provider_order_no: string } | undefined;
  const refs = row ? parseFirstyOrderNo(row.provider_order_no) : null;
  if (!row || !refs) throw new Error("Order ini bukan eSIM Firsty atau belum punya eSIM.");
  return { provisioningId: row.id, ...refs };
}

/**
 * Re-issue the eSIM of an order: Firsty swaps it for a new one (new QR/activation code) on the
 * same profile and package. The old profile row is retired; the order then reads the new one.
 */
export async function reissueFirstyEsim(
  orderId: string,
  ref: Awaited<ReturnType<typeof firstyOriginRefs>>,
) {
  const base = `/profiles/${encodeURIComponent(ref.profileReference)}/esims/${encodeURIComponent(ref.esimReference)}`;
  const res = await firstyPost<{ data?: FirstyEsim }>(
    `${base}/swap`,
    { esimVariant: firstyEsimVariant() },
    `djiwa-swap-${randomUUID()}`,
  );
  const next = res.data;
  if (!next?.esimReference) throw new Error("firsty_swap_no_esim_reference");
  await db.execute(sql`update public.esim_profiles set superseded_at = now(), installable = false
    where provisioning_order_id = ${ref.provisioningId}::uuid and superseded_at is null`);
  await db.execute(sql`update public.esim_provisioning_orders
    set provider_order_no = ${firstyOrderNo({ profileReference: next.profileReference ?? ref.profileReference, esimReference: next.esimReference })}, updated_at = now()
    where id = ${ref.provisioningId}::uuid`);
  await refreshTravelOrderProvisioning(orderId, { force: true });
  return { newEsimReference: next.esimReference };
}
