import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client.server";
import { requireAdmin } from "./admin-guard";
import { getAdminEmailHandler } from "./admin-guard.server";
import { recordAdminAction } from "./admin-audit.server";
import { firstyOriginRefs, reissueFirstyEsim } from "./firsty-reissue.server";
import { FirstyApiError, firstyPatch, firstyPost } from "./firsty";

const schema = z.discriminatedUnion("action", [
  z.object({
    action: z.enum(["suspend", "reactivate", "terminate"]),
    orderId: z.string().uuid(),
    confirm: z.literal(true).optional(),
  }),
  z.object({ action: z.literal("swap"), orderId: z.string().uuid(), confirm: z.literal(true) }),
  z.object({
    action: z.literal("activate_package"),
    orderId: z.string().uuid(),
    packageReference: z.string().min(5).max(60),
  }),
]);
export const adminFirstyEsimInput = (data: unknown) => schema.parse(data);

/** Admin-only eSIM operations on Firsty. Terminate and swap cannot be undone, so they need `confirm`. */
export async function adminFirstyEsimHandler({ data }: { data: unknown }) {
  const input = adminFirstyEsimInput(data);
  if ((input.action === "terminate" || input.action === "swap") && input.confirm !== true) {
    throw new Error("Aksi permanen butuh konfirmasi.");
  }
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const ref = await firstyOriginRefs(input.orderId);
  const base = `/profiles/${encodeURIComponent(ref.profileReference)}/esims/${encodeURIComponent(ref.esimReference)}`;
  let after: Record<string, unknown> = {};
  try {
    if (
      input.action === "suspend" ||
      input.action === "reactivate" ||
      input.action === "terminate"
    ) {
      // A key per invocation: a fixed `DJIWA-<orderId>-<op>` key would replay the cached answer to
      // an earlier suspend when suspend -> reactivate -> suspend repeats the same path and body
      // inside Firsty's 48-hour cache, so the second suspend would never reach Firsty even though
      // we record it as done. A per-invocation key loses cross-click dedupe, which is fine: state
      // conflicts are answered `409` and mapped by the handler below.
      const idempotencyKey = `djiwa-lifecycle-${input.orderId}-${input.action}-${randomUUID()}`;
      const res = await firstyPatch<{ data?: { lifecycleStatus?: string } }>(
        `${base}/lifecycle`,
        { operation: input.action },
        idempotencyKey,
      );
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
      after = await reissueFirstyEsim(input.orderId, ref);
    }
  } catch (error) {
    await recordAdminAction({
      actor,
      action: `firsty.${input.action}.failed`,
      entityType: "order",
      entityId: input.orderId,
      reason: error instanceof Error ? error.message.slice(0, 200) : "failed",
    }).catch(() => undefined);
    if (error instanceof FirstyApiError && error.status === 409)
      throw new Error(`Firsty menolak: ${error.code ?? "konflik status"}`);
    if (error instanceof FirstyApiError && error.isBalanceLow)
      throw new Error("Saldo Firsty kurang; top-up dulu di partner area.");
    throw error;
  }
  await recordAdminAction({
    actor,
    action: `firsty.${input.action}`,
    entityType: "order",
    entityId: input.orderId,
    reason: "Aksi eSIM Firsty dari Admin",
    before: ref,
    after,
  }).catch(() => undefined);
  return { orderId: input.orderId, action: input.action, ...after };
}
