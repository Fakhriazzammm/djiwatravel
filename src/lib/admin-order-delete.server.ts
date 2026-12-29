import { pool } from "../db/client.server";
import { requireAdmin } from "./admin-guard";
import { getAdminEmailHandler } from "./admin-guard.server";
import { recordAdminAction } from "./admin-audit.server";

export type DeletableKind = "esim" | "shop" | "ship";
export type DeleteOrdersResult = {
  deleted: number;
  skipped: { code: string; reason: string }[];
};

/**
 * Only orders that never took money (or were cancelled/expired) can be deleted. Paid orders are part
 * of the finance, refund and provider records, so they stay; use refund/cancel flows for those.
 */
const RULES: Record<
  DeletableKind,
  { table: string; codeColumn: string; statuses: string[]; extra: string }
> = {
  esim: {
    table: "public.customer_orders",
    codeColumn: "public_order_code",
    statuses: ["DRAFT", "ORDER_CREATED", "PAYMENT_PENDING", "CANCELLED"],
    extra: "and paid_at is null",
  },
  shop: {
    table: "public.shopping_orders",
    codeColumn: "public_code",
    statuses: ["PAYMENT_PENDING", "CANCELLED", "EXPIRED"],
    extra: "",
  },
  ship: {
    table: "public.shipping_orders",
    codeColumn: "public_code",
    statuses: ["PAYMENT_PENDING", "CANCELLED", "REJECTED", "EXPIRED"],
    extra: "",
  },
};

export async function deleteAdminOrdersHandler(input: {
  items: { kind: DeletableKind; code: string }[];
}): Promise<DeleteOrdersResult> {
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const items = input.items.slice(0, 100);
  const result: DeleteOrdersResult = { deleted: 0, skipped: [] };
  const client = await pool.connect();
  try {
    for (const item of items) {
      const rule = RULES[item.kind];
      if (!rule) {
        result.skipped.push({ code: item.code, reason: "Jenis tidak dikenal" });
        continue;
      }
      await client.query("begin");
      try {
        const found = await client.query(
          `select id, status from ${rule.table}
            where ${rule.codeColumn} = $1 for update`,
          [item.code],
        );
        const row = found.rows[0] as { id: string; status: string } | undefined;
        if (!row) {
          await client.query("rollback");
          result.skipped.push({ code: item.code, reason: "Tidak ditemukan" });
          continue;
        }
        const ok = await client.query(
          `select 1 from ${rule.table}
            where id = $1 and status = any($2::text[]) ${rule.extra}`,
          [row.id, rule.statuses],
        );
        if (!ok.rows[0]) {
          await client.query("rollback");
          result.skipped.push({
            code: item.code,
            reason: "Sudah dibayar/diproses, tidak bisa dihapus",
          });
          continue;
        }
        await client.query(`delete from ${rule.table} where id = $1`, [row.id]);
        await recordAdminAction(
          {
            actor,
            action: "order.delete",
            entityType: `${item.kind}_order`,
            entityId: item.code,
            reason: "hapus pesanan belum dibayar",
            before: { status: row.status },
          },
          client,
        );
        await client.query("commit");
        result.deleted += 1;
      } catch (error) {
        await client.query("rollback").catch(() => undefined);
        const code = (error as { code?: string }).code;
        result.skipped.push({
          code: item.code,
          reason:
            code === "23503" ? "Masih dipakai data lain (refund/pembayaran)" : "Gagal dihapus",
        });
      }
    }
  } finally {
    client.release();
  }
  return result;
}
