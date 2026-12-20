import { randomUUID } from "node:crypto";
import { z } from "zod";
import { pool } from "../db/client.server";
import { requireAdmin } from "./admin-guard";
import { getAdminEmailHandler } from "./admin-guard.server";
import { decryptEsimSecret } from "./esim-secret-crypto";
import { bareActivationCode } from "./esim-install-link";

export const adminEsimQrInput = (data: unknown) =>
  z.object({ orderId: z.string().uuid() }).parse(data);

/** Admin-only reveal of one order's eSIM QR/LPA. Every successful reveal is audit-logged. */
export async function revealAdminEsimQrHandler({
  data,
}: {
  data: ReturnType<typeof adminEsimQrInput>;
}) {
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const result = await pool.query(
    `select p.qr_payload_encrypted, p.activation_code_encrypted, p.smdp_address, p.iccid
       from public.esim_provisioning_orders po
       join public.esim_profiles p on p.provisioning_order_id = po.id
      where po.order_id = $1::uuid
      order by p.created_at desc
      limit 1`,
    [data.orderId],
  );
  const row = result.rows[0] as
    | {
        qr_payload_encrypted: string | null;
        activation_code_encrypted: string | null;
        smdp_address: string | null;
        iccid: string;
      }
    | undefined;
  if (!row?.qr_payload_encrypted) return null;
  const lpa = decryptEsimSecret(row.qr_payload_encrypted);
  const activationCode = bareActivationCode(
    row.activation_code_encrypted
      ? decryptEsimSecret(row.activation_code_encrypted)
      : (lpa.split("$")[2] ?? ""),
  );
  await pool.query(
    `insert into public.admin_audit_logs
       (id, action, entity_type, entity_id, reason, before_json, after_json)
     values ($1, 'order.esim_qr_view', 'customer_order', $2, $3, '{}'::jsonb, '{}'::jsonb)`,
    [randomUUID(), data.orderId, `${actor}: melihat QR eSIM`],
  );
  return { lpa, smdpAddress: row.smdp_address, activationCode, iccid: row.iccid };
}
