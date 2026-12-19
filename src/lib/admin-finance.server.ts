import { createServerFn } from "@tanstack/react-start";
import { sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db/client.server";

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
  profit: number;
};

/** Omzet (what customers paid), modal (what the provider charged us) and the profit between them. */
export type OrderProfit = {
  orders: number;
  revenue: number;
  providerCost: number;
  profit: number;
  rows: OrderProfitRow[];
};

export type TravelFinanceReportView =
  | { state: "ok"; report: TravelFinanceReport; error: null; profit: OrderProfit | null }
  | { state: "unavailable"; report: null; error: string; profit: OrderProfit | null };

const PAID_STATUSES = sql`(o.paid_at is not null or o.status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED'))`;

/**
 * Profit comes from the order lines themselves: each line snapshots the provider unit cost and the
 * selling price at purchase time, so past orders keep their real margin when prices change later.
 * Payment-gateway fees are not part of it; they belong to the expense book.
 */
async function fetchOrderProfit(days: number): Promise<OrderProfit | null> {
  try {
    const since = sql`now() - (${days} * interval '1 day')`;
    const [totals, rows] = await Promise.all([
      db.execute(sql`select count(distinct o.id)::int as orders,
          coalesce(sum(i.line_total), 0)::numeric as revenue,
          coalesce(sum(i.provider_unit_cost * i.quantity), 0)::numeric as cost
        from public.customer_orders o join public.customer_order_items i on i.order_id = o.id
        where o.currency_code = 'IDR' and ${PAID_STATUSES} and coalesce(o.paid_at, o.created_at) >= ${since}`),
      db.execute(sql`select o.public_order_code as code, coalesce(o.paid_at, o.created_at) as paid_at,
          string_agg(coalesce(i.package_name_snapshot, 'Paket') || ' × ' || i.quantity::text, ', ' order by i.id) as package_name,
          sum(i.line_total)::numeric as revenue,
          sum(i.provider_unit_cost * i.quantity)::numeric as cost
        from public.customer_orders o join public.customer_order_items i on i.order_id = o.id
        where o.currency_code = 'IDR' and ${PAID_STATUSES} and coalesce(o.paid_at, o.created_at) >= ${since}
        group by o.id order by coalesce(o.paid_at, o.created_at) desc limit 25`),
    ]);
    const t = totals.rows[0] as Record<string, unknown>;
    const revenue = Math.round(Number(t["revenue"]));
    const providerCost = Math.round(Number(t["cost"]));
    return {
      orders: Number(t["orders"]),
      revenue,
      providerCost,
      profit: revenue - providerCost,
      rows: (rows.rows as Record<string, unknown>[]).map((row) => {
        const rowRevenue = Math.round(Number(row["revenue"]));
        const rowCost = Math.round(Number(row["cost"]));
        return {
          orderCode: String(row["code"]),
          paidAt: row["paid_at"] ? new Date(String(row["paid_at"])).toISOString() : null,
          packageName: String(row["package_name"]),
          revenue: rowRevenue,
          providerCost: rowCost,
          profit: rowRevenue - rowCost,
        };
      }),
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
