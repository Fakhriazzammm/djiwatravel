import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client.server";
import { requireAdmin } from "./admin-guard";
import { getAdminEmailHandler } from "./admin-guard.server";
import { recordAdminAction } from "./admin-audit.server";
import { refreshTravelOrderProvisioning } from "./esim-provisioning-refresh.server";
import { FirstyApiError, firstyPatch, firstyPost } from "./firsty";
import { firstyEsimVariant, firstyOrderNo, parseFirstyOrderNo, type FirstyEsim } from "./firsty-order";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["suspend", "reactivate", "terminate"]), orderId: z.string().uuid(), confirm: z.literal(true).optional() }),
  z.object({ action: z.literal("swap"), orderId: z.string().uuid(), confirm: z.literal(true) }),
  z.object({ action: z.literal("activate_package"), orderId: z.string().uuid(), packageReference: z.string().min(5).max(60) }),
]);
export const adminFirstyEsimInput = (data: unknown) => schema.parse(data);

async function originRefs(orderId: string) {
  const rows = await db.execute(sql`
    select p.id, p.provider_order_no from public.esim_provisioning_orders p
    where p.provider = 'firsty' and p.order_id = ${orderId}::uuid and p.provider_order_no is not null limit 1`);
  const row = rows.rows[0] as { id: string; provider_order_no: string } | undefined;
  const refs = row ? parseFirstyOrderNo(row.provider_order_no) : null;
  if (!row || !refs) throw new Error("Order ini bukan eSIM Firsty atau belum punya eSIM.");
  return { provisioningId: row.id, ...refs };
}

/** Admin-only eSIM operations on Firsty. Terminate and swap cannot be undone, so they need `confirm`. */
export async function adminFirstyEsimHandler({ data }: { data: unknown }) {
  const input = adminFirstyEsimInput(data);
  if ((input.action === "terminate" || input.action === "swap") && input.confirm !== true) {
    throw new Error("Aksi permanen butuh konfirmasi.");
  }
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const ref = await originRefs(input.orderId);
  const base = `/profiles/${encodeURIComponent(ref.profileReference)}/esims/${encodeURIComponent(ref.esimReference)}`;
  let after: Record<string, unknown> = {};
  try {
    if (input.action === "suspend" || input.action === "reactivate" || input.action === "terminate") {
      const res = await firstyPatch<{ data?: { lifecycleStatus?: string } }>(`${base}/lifecycle`, { operation: input.action });
      after = { lifecycleStatus: res.data?.lifecycleStatus ?? null };
    } else if (input.action === "activate_package") {
      const res = await firstyPost<{ data?: { status?: string } }>(
        `${base}/packages/${encodeURIComponent(input.packageReference)}/activate`,
        {},
        `djiwa-activate-${input.packageReference}`,
      );
      after = { packageStatus: res.data?.status ?? null };
    } else {
      // The current eSIM keeps working until the customer installs the new one (esim.swapped).
      const res = await firstyPost<{ data?: FirstyEsim }>(`${base}/swap`, { esimVariant: firstyEsimVariant() }, `djiwa-swap-${randomUUID()}`);
      const next = res.data;
      if (!next?.esimReference) throw new Error("firsty_swap_no_esim_reference");
      await db.execute(sql`update public.esim_profiles set superseded_at = now(), installable = false
        where provisioning_order_id = ${ref.provisioningId}::uuid and superseded_at is null`);
      await db.execute(sql`update public.esim_provisioning_orders
        set provider_order_no = ${firstyOrderNo({ profileReference: next.profileReference ?? ref.profileReference, esimReference: next.esimReference })}, updated_at = now()
        where id = ${ref.provisioningId}::uuid`);
      await refreshTravelOrderProvisioning(input.orderId, { force: true });
      after = { newEsimReference: next.esimReference };
    }
  } catch (error) {
    await recordAdminAction({ actor, action: `firsty.${input.action}.failed`, entityType: "order", entityId: input.orderId,
      reason: error instanceof Error ? error.message.slice(0, 200) : "failed" }).catch(() => undefined);
    if (error instanceof FirstyApiError && error.status === 409) throw new Error(`Firsty menolak: ${error.code ?? "konflik status"}`);
    if (error instanceof FirstyApiError && error.isBalanceLow) throw new Error("Saldo Firsty kurang; top-up dulu di partner area.");
    throw error;
  }
  await recordAdminAction({ actor, action: `firsty.${input.action}`, entityType: "order", entityId: input.orderId,
    reason: "Aksi eSIM Firsty dari Admin", before: ref, after }).catch(() => undefined);
  return { orderId: input.orderId, action: input.action, ...after };
}
