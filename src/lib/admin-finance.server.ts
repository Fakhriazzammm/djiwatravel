import { createServerFn } from "@tanstack/react-start";
import { sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db/client.server";
import { estimatePaymentFee } from "@/lib/payment-fee";

import { requireAdmin } from "@/lib/admin-guard";
import { getAdminEmailHandler } from "@/lib/admin-guard.server";
import { recordAdminAction } from "@/lib/admin-audit.server";
import { classifyAdminError } from "@/lib/admin-display";
import {
  fetchTravelFinanceReport,
  recordTravelExpense,
  travelExpenseInputSchema,
  type TravelFinanceReport,
} from "@/lib/travel-finance-book.server";

/**
 * Admin surface for the Travel finance book.
 *
 * The book is owned by the shared finance service; this module only relays what that service
 * reports, so the admin page can never disagree with the ledger.
 */

const reportInputSchema = z.object({
  days: z.coerce.number().int().min(1).max(366).default(30),
});

export type OrderProfitRow = {
  orderCode: string;
  paidAt: string | null;
  packageName: string;
  revenue: number;
  providerCost: number;
  gatewayFee: number;
  profit: number;
};

/** Omzet (what customers paid), modal (provider cost), estimated gateway fee and the net profit. */
export type OrderProfit = {
  orders: number;
  revenue: number;
  providerCost: number;
  gatewayFee: number;
  profit: number;
  rows: OrderProfitRow[];
  /** Same window length immediately before this one, for comparison. */
  previous: { orders: number; revenue: number; profit: number } | null;
  /** Packages ranked by profit within the window. */
  byPackage: { name: string; units: number; revenue: number; profit: number }[];
  /** Orders by payment method. */
  byMethod: { method: string; orders: number; revenue: number; fee: number }[];
};

export type TravelFinanceReportView =
  | { state: "ok"; report: TravelFinanceReport; error: null; profit: OrderProfit | null }
  | { state: "unavailable"; report: null; error: string; profit: OrderProfit | null };

const PAID_STATUSES = sql`(o.paid_at is not null or o.status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED'))`;

/**
 * Profit comes from the order lines themselves: each line snapshots the provider unit cost and the
 * selling price at purchase time, so past orders keep their real margin when prices change later.
 * The Mayar fee is estimated per order from its payment method (see `payment-fee.ts`).
 */
async function fetchOrderProfit(days: number): Promise<OrderProfit | null> {
  try {
    const rowsFor = async (from: number, to: number) =>
      (
        await db.execute(sql`select o.id, coalesce(a.payment_method, pd.payment_method) as payment_method,
          sum(i.line_total)::numeric as revenue, sum(i.provider_unit_cost * i.quantity)::numeric as cost
        from public.customer_orders o
        join public.customer_order_items i on i.order_id = o.id
        left join public.guest_order_access a on a.order_id = o.id
        left join public.customer_order_payment_details pd on pd.order_id = o.id
        where o.currency_code = 'IDR' and ${PAID_STATUSES}
          and coalesce(o.paid_at, o.created_at) >= now() - (${from} * interval '1 day')
          and coalesce(o.paid_at, o.created_at) < now() - (${to} * interval '1 day')
        group by o.id, a.payment_method, pd.payment_method`)
      ).rows as Record<string, unknown>[];
    const prevRows = await rowsFor(days * 2, days);
    const previous = prevRows.reduce<{ orders: number; revenue: number; profit: number }>(
      (t, r) => {
        const rev = Math.round(Number(r["revenue"]));
        const fee = estimatePaymentFee(
          rev,
          r["payment_method"] ? String(r["payment_method"]) : null,
        );
        return {
          orders: t.orders + 1,
          revenue: t.revenue + rev,
          profit: t.profit + rev - Math.round(Number(r["cost"])) - fee,
        };
      },
      { orders: 0, revenue: 0, profit: 0 },
    );
    const pkgResult =
      await db.execute(sql`select coalesce(i.package_name_snapshot, 'Paket') as name,
        sum(i.quantity)::int as units, sum(i.line_total)::numeric as revenue,
        sum(i.line_total - i.provider_unit_cost * i.quantity)::numeric as gross
      from public.customer_orders o join public.customer_order_items i on i.order_id = o.id
      where o.currency_code = 'IDR' and ${PAID_STATUSES}
        and coalesce(o.paid_at, o.created_at) >= now() - (${days} * interval '1 day')
      group by 1 order by gross desc limit 8`);
    const byPackage = (pkgResult.rows as Record<string, unknown>[]).map((r) => ({
      name: String(r["name"]),
      units: Number(r["units"]),
      revenue: Math.round(Number(r["revenue"])),
      profit: Math.round(Number(r["gross"])),
    }));
    const result =
      await db.execute(sql`select o.public_order_code as code, coalesce(o.paid_at, o.created_at) as paid_at,
        coalesce(a.payment_method, pd.payment_method) as payment_method,
        string_agg(coalesce(i.package_name_snapshot, 'Paket') || ' × ' || i.quantity::text, ', ' order by i.id) as package_name,
        sum(i.line_total)::numeric as revenue,
        sum(i.provider_unit_cost * i.quantity)::numeric as cost
      from public.customer_orders o
      join public.customer_order_items i on i.order_id = o.id
      left join public.guest_order_access a on a.order_id = o.id
      left join public.customer_order_payment_details pd on pd.order_id = o.id
      where o.currency_code = 'IDR' and ${PAID_STATUSES}
        and coalesce(o.paid_at, o.created_at) >= now() - (${days} * interval '1 day')
      group by o.id, a.payment_method, pd.payment_method
      order by coalesce(o.paid_at, o.created_at) desc`);
    const all = (result.rows as Record<string, unknown>[]).map((row): OrderProfitRow => {
      const revenue = Math.round(Number(row["revenue"]));
      const providerCost = Math.round(Number(row["cost"]));
      const gatewayFee = estimatePaymentFee(
        revenue,
        row["payment_method"] ? String(row["payment_method"]) : null,
      );
      return {
        orderCode: String(row["code"]),
        paidAt: row["paid_at"] ? new Date(String(row["paid_at"])).toISOString() : null,
        packageName: String(row["package_name"]),
        revenue,
        providerCost,
        gatewayFee,
        profit: revenue - providerCost - gatewayFee,
      };
    });
    const sum = (pick: (row: OrderProfitRow) => number) =>
      all.reduce((total, row) => total + pick(row), 0);
    const methods = new Map<string, { orders: number; revenue: number; fee: number }>();
    (result.rows as Record<string, unknown>[]).forEach((row, i) => {
      const key = row["payment_method"] ? String(row["payment_method"]) : "Tidak tercatat";
      const m = methods.get(key) ?? { orders: 0, revenue: 0, fee: 0 };
      m.orders += 1;
      m.revenue += all[i]!.revenue;
      m.fee += all[i]!.gatewayFee;
      methods.set(key, m);
    });
    return {
      previous,
      byPackage,
      byMethod: [...methods.entries()]
        .map(([method, m]) => ({ method, ...m }))
        .sort((a, b) => b.revenue - a.revenue),
      orders: all.length,
      revenue: sum((row) => row.revenue),
      providerCost: sum((row) => row.providerCost),
      gatewayFee: sum((row) => row.gatewayFee),
      profit: sum((row) => row.profit),
      rows: all.slice(0, 200),
    };
  } catch {
    return null;
  }
}

export const getTravelFinanceReportInput = (data: { days?: number } = {}) =>
  reportInputSchema.parse(data);
export const getTravelFinanceReportHandler = async ({
  data,
}: {
  data: ReturnType<typeof getTravelFinanceReportInput>;
}): Promise<TravelFinanceReportView> => {
  await requireAdmin();
  const profit = await fetchOrderProfit(data.days);
  try {
    return {
      state: "ok",
      report: await fetchTravelFinanceReport(data.days),
      error: null,
      profit,
    };
  } catch (error) {
    return {
      state: "unavailable",
      report: null,
      profit,
      error:
        classifyAdminError(error instanceof Error ? error.message : String(error)) ??
        "processing_failed",
    };
  }
};

export const getTravelFinanceReport = createServerFn({ method: "GET" })
  .validator((data: { days?: number } = {}) => reportInputSchema.parse(data))
  .handler(getTravelFinanceReportHandler);

export const submitTravelExpenseInput = (data: z.input<typeof travelExpenseInputSchema>) =>
  travelExpenseInputSchema.parse(data);
export const submitTravelExpenseHandler = async ({
  data,
}: {
  data: ReturnType<typeof submitTravelExpenseInput>;
}) => {
  await requireAdmin();
  try {
    const result = await recordTravelExpense(data);
    if (!result.duplicate) {
      await recordAdminAction({
        actor: (await getAdminEmailHandler()) ?? "admin",
        action: "finance.expense",
        entityType: "travel_expense",
        entityId: data.externalId,
        reason: `${data.category}: ${data.description}`,
        after: { amount: data.amount, category: data.category },
      }).catch(() => undefined);
    }
    return { ok: true as const, duplicate: result.duplicate, error: null };
  } catch (error) {
    return {
      ok: false as const,
      duplicate: false,
      error: classifyAdminError(error instanceof Error ? error.message : String(error)),
    };
  }
};

export const submitTravelExpense = createServerFn({ method: "POST" })
  .validator(travelExpenseInputSchema)
  .handler(submitTravelExpenseHandler);
