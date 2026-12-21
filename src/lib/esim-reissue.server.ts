import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client.server";
import { getAuthenticatedUser } from "./customer-session.fn";
import { FirstyApiError } from "./firsty";
import { firstyOriginRefs, reissueFirstyEsim } from "./firsty-reissue.server";

export const reissueMyEsimInput = (data: unknown) =>
  z.object({ orderId: z.string().uuid() }).parse(data);

/**
 * Customer self-service re-issue for a Firsty eSIM whose code is already spent (installed on a
 * phone that was lost/reset). Member orders only; one re-issue per order because each swap costs
 * a new eSIM. The `esim_reissue_requests` row is the audit trail and the once-only guard.
 */
export async function reissueMyEsimHandler({ data }: { data: unknown }) {
  const { orderId } = reissueMyEsimInput(data);
  const user = await getAuthenticatedUser();
  if (!user) throw new Error("Masuk dulu untuk menerbitkan ulang eSIM.");
  const owned = await db.execute(sql`
    select o.id from public.customer_orders o
    where o.id = ${orderId}::uuid and o.customer_auth_subject = ${user.id} and o.status in ('READY','INSTALLED') limit 1`);
  if (owned.rows.length === 0)
    throw new Error("Pesanan tidak ditemukan atau belum bisa diterbitkan ulang.");
  const ref = await firstyOriginRefs(orderId);
  const used = await db.execute(sql`
    select 1 from public.esim_reissue_requests where provisioning_order_id = ${ref.provisioningId}::uuid and status = 'done' limit 1`);
  if (used.rows.length > 0) {
    throw new Error("eSIM ini sudah pernah diterbitkan ulang. Hubungi support untuk bantuan.");
  }
  const claim = await db.execute(sql`
    insert into public.esim_reissue_requests (provisioning_order_id, requested_by, reason)
    values (${ref.provisioningId}::uuid, 'customer', 'Terbit ulang mandiri oleh pelanggan')
    on conflict do nothing returning id`);
  const requestId = (claim.rows[0] as { id: string } | undefined)?.id;
  if (!requestId) throw new Error("Permintaan terbit ulang sedang diproses.");
  try {
    await reissueFirstyEsim(orderId, ref);
  } catch (error) {
    await db.execute(
      sql`update public.esim_reissue_requests set status = 'rejected', handled_by = 'system', handled_at = now() where id = ${requestId}::uuid`,
    );
    if (error instanceof FirstyApiError && error.isBalanceLow) {
      throw new Error("Penerbitan ulang belum bisa sekarang. Hubungi support.");
    }
    throw new Error("Gagal menerbitkan ulang eSIM. Coba lagi nanti atau hubungi support.");
  }
  await db.execute(
    sql`update public.esim_reissue_requests set status = 'done', handled_by = 'system', handled_at = now() where id = ${requestId}::uuid`,
  );
  return { orderId };
}
