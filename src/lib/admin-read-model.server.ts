import { createServerFn } from "@tanstack/react-start";
import { sql } from "drizzle-orm";

import { db } from "@/db/client.server";
import { requireAdmin } from "@/lib/admin-guard";
import { describeAdminEsimUsage } from "@/lib/admin-esim-usage";
import {
  classifyAdminError,
  maskReference,
  toAdminBuyer,
  toAdminCustomer,
} from "@/lib/admin-display";
import { normalizePaymentQuery, type PaymentQuery } from "@/lib/admin-metrics";
import { RESELLER_CONFIG } from "@/lib/reseller-config";
import { PROVISIONING_DELAY_MS } from "@/lib/esim-provisioning-delay";
import { isMissingTableError } from "@/lib/firsty-packages";
import { fetchProviderBalance, PROVIDER_LABEL } from "@/lib/esim-provider";
import { affordableCeilingUsd, sellabilityMode, type BalanceSnapshot } from "@/lib/sellability";

import {
  ADMIN_ORDERS_PAGE_SIZE,
  ADMIN_ORDER_MODES,
  ADMIN_ORDER_RANGES,
  ADMIN_ORDER_STATUSES,
} from "./admin-orders-query";

const LIMIT = 50;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Provider credit as shown to admins: never includes keys, only the balance and a reference rate. */
export type ProviderBalanceView = {
  /** Provider whose wallet this is, so admins top up the right account. */
  supplier: "esimaccess" | "iak" | "firsty";
  providerLabel: string;
  state: "ok" | "unavailable";
  usd: number | null;
  idrReference: number | null;
  fxRateIdr: number;
  fetchedAt: string | null;
  error: string | null;
  /** Priciest package still sellable at this balance (buffer included); null when unknown. */
  sellableCeilingUsd: number | null;
  sellabilityMode: "off" | "shadow" | "on";
};

// Browser display values must come from this allowlist, never provider input.
// The admin shows the payment method the customer actually used (QRIS, VA, Djiwa Pay), not the
// gateway name: Mayar is the processor behind QRIS and VA, and the method is what staff need.
const PAYMENT_METHOD_LABELS: Record<string, string> = {
  qris: "QRIS",
  va: "Virtual Account",
  djiwa_pay: "Djiwa Pay",
};
export function adminPaymentProviderLabel(
  provider: unknown,
  paymentMethod?: unknown,
): string | null {
  if (typeof paymentMethod === "string" && Object.hasOwn(PAYMENT_METHOD_LABELS, paymentMethod)) {
    return PAYMENT_METHOD_LABELS[paymentMethod]!;
  }
  if (provider === "djiwa_pay") return "Djiwa Pay";
  // Untagged Mayar orders are QRIS, the same default the settlement job applies.
  if (provider === "mayar") return "QRIS";
  return null;
}

function paymentProviderLabel(row: Row): string | null {
  return adminPaymentProviderLabel(text(row, "payment_provider"), text(row, "payment_method"));
}

function safeEventType(row: Row, key: string, allowed: readonly string[]): string | null {
  const value = text(row, key);
  return value && allowed.includes(value) ? value : null;
}

const safeError = (row: Row, key: string) => classifyAdminError(text(row, key));
// Compatibility contract: unavailable reconcile fields remain explicitly unknown: null::int as attempt_count, null::timestamptz as next_reconcile_at.

type Row = Record<string, unknown>;

function text(row: Row, key: string): string | null {
  const value = row[key];
  return typeof value === "string" && value.length > 0 ? value : null;
}

function number(row: Row, key: string): number {
  const value = row[key];
  return typeof value === "number" ? value : Number(value ?? 0);
}

function nullableNumber(row: Row, key: string): number | null {
  const value = row[key];
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function toSafeAdminPaymentWebhook(event: Row) {
  return {
    eventType: safeEventType(event, "event_type", ["payment.received", "payment_pending"]),
    status: safeEventType(event, "status", ["PAID", "PENDING", "FAILED", "EXPIRED"]),
    amount: nullableNumber(event, "amount"),
    currencyCode: text(event, "currency_code"),
    processedAt: text(event, "processed_at"),
    processingError: safeError(event, "processing_error"),
    createdAt: text(event, "created_at"),
  };
}

export function toSafeAdminProviderWebhook(event: Row) {
  return {
    notifyType: safeEventType(event, "notify_type", [
      "ORDER_STATUS",
      "ESIM_STATUS",
      "DATA_USAGE",
      "VALIDITY_USAGE",
      "SMDP_EVENT",
    ]),
    processedAt: text(event, "processed_at"),
    processingError: safeError(event, "processing_error"),
    providerEventAt: text(event, "provider_event_at"),
    syncedAt: text(event, "synced_at"),
  };
}

export type AdminOrdersQuery = {
  q?: string;
  status?: string;
  page?: number;
  mode?: string;
  range?: string;
};

function usageFromRow(row: Row) {
  const usedBytes = nullableNumber(row, "used_bytes");
  const totalBytes = nullableNumber(row, "total_bytes");
  return {
    ...describeAdminEsimUsage({
      hasProfile: row["has_profile"] !== null && row["has_profile"] !== undefined,
      providerStatus: text(row, "provider_status"),
      usedBytes,
      totalBytes,
      measuredAt: text(row, "usage_at"),
    }),
    usedPercent:
      usedBytes !== null && totalBytes
        ? Math.min(100, Math.round((usedBytes / totalBytes) * 100))
        : null,
  };
}

export const normalizeAdminOrdersQuery = (input: AdminOrdersQuery = {}) => ({
  q: (input.q ?? "").trim().slice(0, 80),
  status: (ADMIN_ORDER_STATUSES as readonly string[]).includes(input.status ?? "")
    ? (input.status as string)
    : "ALL",
  page: Math.min(200, Math.max(0, Math.trunc(Number(input.page ?? 0)) || 0)),
  mode: (ADMIN_ORDER_MODES as readonly string[]).includes(input.mode ?? "")
    ? (input.mode as string)
    : "ALL",
  range: (ADMIN_ORDER_RANGES as readonly string[]).includes(input.range ?? "")
    ? (input.range as string)
    : "ALL",
});

/** Order-date window [start, end) for a period tab, in Jakarta calendar time. ALL has no window. */
const JKT = sql`'Asia/Jakarta'`;
const jktDay = sql`(date_trunc('day', now() at time zone ${JKT}))`;
const jktWeek = sql`(date_trunc('week', now() at time zone ${JKT}))`;
const jktMonth = sql`(date_trunc('month', now() at time zone ${JKT}))`;
const PERIOD_BOUNDS: Record<
  string,
  { start: ReturnType<typeof sql>; end: ReturnType<typeof sql> | null }
> = {
  TODAY: { start: sql`${jktDay} at time zone ${JKT}`, end: null },
  YESTERDAY: {
    start: sql`(${jktDay} - interval '1 day') at time zone ${JKT}`,
    end: sql`${jktDay} at time zone ${JKT}`,
  },
  WEEK: { start: sql`${jktWeek} at time zone ${JKT}`, end: null },
  LAST_WEEK: {
    start: sql`(${jktWeek} - interval '7 days') at time zone ${JKT}`,
    end: sql`${jktWeek} at time zone ${JKT}`,
  },
  MONTH: { start: sql`${jktMonth} at time zone ${JKT}`, end: null },
  LAST_MONTH: {
    start: sql`(${jktMonth} - interval '1 month') at time zone ${JKT}`,
    end: sql`${jktMonth} at time zone ${JKT}`,
  },
  "3M": { start: sql`now() - interval '3 months'`, end: null },
  "6M": { start: sql`now() - interval '6 months'`, end: null },
  "7D": { start: sql`now() - interval '7 days'`, end: null },
  "30D": { start: sql`now() - interval '30 days'`, end: null },
};
export const periodFilter = (range: string, column = sql`o.created_at`) => {
  const b = PERIOD_BOUNDS[range];
  if (!b) return sql``;
  return b.end
    ? sql`and ${column} >= ${b.start} and ${column} < ${b.end}`
    : sql`and ${column} >= ${b.start}`;
};

export const getAdminOrdersHandler = async (input: AdminOrdersQuery = {}) => {
  await requireAdmin();
  const query = normalizeAdminOrdersQuery(input);
  const pattern = `%${query.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
  const searchFilter = query.q
    ? sql`and (o.public_order_code ilike ${pattern} or o.payment_reference ilike ${pattern}
               or coalesce(cp.email, a.email) ilike ${pattern}
               or cp.display_name ilike ${pattern}
               or regexp_replace(coalesce(cp.whatsapp, a.whatsapp, ''), '\\D', '', 'g') ilike ${pattern})`
    : sql``;
  const statusFilter = query.status === "ALL" ? sql`` : sql`and o.status = ${query.status}`;
  const modeFilter = query.mode === "ALL" ? sql`` : sql`and o.fulfillment_mode = ${query.mode}`;
  const rangeFilter = periodFilter(query.range);
  const result = await db.execute(sql`
    select o.id, o.public_order_code, o.status, o.currency_code, o.total_amount,
           o.paid_at, o.fulfillment_mode, o.topup_for_order_id is not null as is_topup,
           o.customer_auth_subject is not null as is_member,
           cp.display_name as customer_name,
           p.provider_status, u.used_bytes, u.total_bytes, u.usage_at, prof.present as has_profile,
           o.payment_provider, coalesce(a.payment_method, pd.payment_method) as payment_method, o.payment_reference, o.created_at, o.updated_at,
           p.status as provisioning_status,
           coalesce(p.provider, case when (select i.provider_package_code from public.customer_order_items i where i.order_id = o.id order by i.id limit 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then 'triposim' when (select i.provider_package_code from public.customer_order_items i where i.order_id = o.id order by i.id limit 1) like 'iak:%' then 'iak' else 'esimaccess' end) as esim_provider,
           coalesce(cp.email, a.email) as customer_email,
           coalesce(cp.whatsapp, a.whatsapp) as customer_whatsapp,
           items.item_summary
      from public.customer_orders o
      left join public.esim_provisioning_orders p on p.order_id = o.id
      left join public.guest_order_access a on a.order_id = o.id
      left join public.customer_order_payment_details pd on pd.order_id = o.id
      left join public.customer_profiles cp on cp.auth_user_id = o.customer_auth_subject
      left join lateral (
        select data_usage_order_usage as used_bytes, data_usage_total_volume as total_bytes,
               coalesce(provider_event_at, synced_at, processed_at) as usage_at
          from public.provider_webhook_events
         where provider = 'esimaccess' and notify_type = 'DATA_USAGE'
           and p.provider_order_no is not null
           and coalesce(payload->>'orderNo', payload->'content'->>'orderNo') = p.provider_order_no
         order by coalesce(provider_event_at, synced_at, processed_at) desc nulls last, id desc
         limit 1
      ) u on true
      left join lateral (
        select 1 as present from public.esim_profiles ep
         where ep.provisioning_order_id = p.id and ep.installable = true limit 1
      ) prof on true
      left join lateral (
        select string_agg(coalesce(package_name_snapshot, 'Paket belum tersedia') || ' × ' || quantity::text, ', ' order by id) as item_summary
          from public.customer_order_items where order_id = o.id
      ) items on true
     where true ${searchFilter} ${statusFilter} ${modeFilter} ${rangeFilter}
     order by o.created_at desc
     limit ${ADMIN_ORDERS_PAGE_SIZE} offset ${query.page * ADMIN_ORDERS_PAGE_SIZE}
  `);
  return (result.rows as Row[]).map((row) => ({
    detailHref: `/admin/orders/${text(row, "id")!}`,
    displayIdentifier: text(row, "public_order_code")!,
    status: text(row, "status")!,
    currencyCode: text(row, "currency_code")!,
    totalAmount: number(row, "total_amount"),
    paymentProviderLabel: paymentProviderLabel(row),
    paymentReference: maskReference(text(row, "payment_reference")),
    createdAt: text(row, "created_at")!,
    updatedAt: text(row, "updated_at")!,
    customer: toAdminBuyer(text(row, "customer_email"), text(row, "customer_whatsapp")),
    customerName: text(row, "customer_name")?.slice(0, 60) ?? null,
    isMember: row["is_member"] === true,
    isTopup: row["is_topup"] === true,
    fulfillmentMode: text(row, "fulfillment_mode"),
    paidAt: text(row, "paid_at"),
    itemSummary: text(row, "item_summary"),
    provisioningStatus: text(row, "provisioning_status"),
    esimProvider: text(row, "esim_provider"),
    usage: usageFromRow(row),
  }));
};

/** Headline counts for the Orders page; money is IDR-only and counts paid, non-refunded orders. */
export const getAdminOrdersSummaryHandler = async () => {
  await requireAdmin();
  const result = await db.execute(sql`
    select count(*) as total,
           count(*) filter (where created_at >= date_trunc('day', now())) as today,
           count(*) filter (where status = 'PAYMENT_PENDING') as pending,
           count(*) filter (where status in ('PROVISIONING', 'PAYMENT_CONFIRMED')) as processing,
           count(*) filter (where status = 'PROVISIONING_FAILED') as failed,
           count(*) filter (where status in ('PAYMENT_CONFIRMED', 'PROVISIONING')
                              and coalesce(paid_at, updated_at)
                                  < now() - make_interval(secs => ${PROVISIONING_DELAY_MS / 1000})) as stalled,
           count(*) filter (where status = 'EXPIRED' and paid_at is null) as expired_unpaid,
           coalesce(sum(total_amount) filter (
             where status = 'EXPIRED' and paid_at is null and currency_code = 'IDR'), 0) as expired_unpaid_amount,
           count(*) filter (where status in ('READY', 'INSTALLED')) as delivered,
           count(*) filter (where fulfillment_mode = 'preorder'
                              and status not in ('EXPIRED', 'CANCELLED', 'REFUNDED')) as preorder,
           coalesce(sum(total_amount) filter (
             where paid_at is not null and currency_code = 'IDR'
               and status not in ('CANCELLED', 'REFUNDED')), 0) as revenue,
           coalesce(sum(total_amount) filter (
             where paid_at >= date_trunc('day', now()) and currency_code = 'IDR'
               and status not in ('CANCELLED', 'REFUNDED')), 0) as revenue_today
      from public.customer_orders
  `);
  const row = (result.rows[0] ?? {}) as Row;
  const periodKeys = ["TODAY", "YESTERDAY", "WEEK", "LAST_WEEK", "MONTH", "LAST_MONTH"] as const;
  const periodRows = await Promise.all(
    periodKeys.map((key) =>
      db.execute(sql`
        select count(*) as orders,
               coalesce(sum(total_amount) filter (
                 where paid_at is not null and currency_code = 'IDR'
                   and status not in ('CANCELLED', 'REFUNDED')), 0) as revenue
          from public.customer_orders o
         where true ${periodFilter(key, sql`o.created_at`)}`),
    ),
  );
  const periods = periodKeys.map((key, i) => ({
    key,
    orders: number((periodRows[i]?.rows[0] ?? {}) as Row, "orders"),
    revenue: number((periodRows[i]?.rows[0] ?? {}) as Row, "revenue"),
  }));
  const activityRows = await db.execute(sql`
    select o.public_order_code, o.status, o.total_amount, o.currency_code, o.fulfillment_mode,
           o.updated_at, (o.paid_at is not null) as paid
      from public.customer_orders o
     order by o.updated_at desc limit 8`);
  const activity = (activityRows.rows as Row[]).map((r) => ({
    code: text(r, "public_order_code") ?? "",
    status: text(r, "status") ?? "",
    amount: number(r, "total_amount"),
    currency: text(r, "currency_code") ?? "IDR",
    preorder: text(r, "fulfillment_mode") === "preorder",
    at: text(r, "updated_at"),
  }));
  return {
    periods,
    activity,
    total: number(row, "total"),
    today: number(row, "today"),
    pending: number(row, "pending"),
    processing: number(row, "processing"),
    failed: number(row, "failed"),
    stalled: number(row, "stalled"),
    expiredUnpaid: number(row, "expired_unpaid"),
    expiredUnpaidAmount: number(row, "expired_unpaid_amount"),
    delivered: number(row, "delivered"),
    preorder: number(row, "preorder"),
    revenue: number(row, "revenue"),
    revenueToday: number(row, "revenue_today"),
  };
};

export const getAdminOrders = createServerFn({ method: "GET" }).handler(() =>
  getAdminOrdersHandler(),
);

export const getAdminOrderDetailInput = (data: { id: string }) => data;
export const getAdminOrderDetailHandler = async ({
  data,
}: {
  data: ReturnType<typeof getAdminOrderDetailInput>;
}) => {
  await requireAdmin();
  if (!UUID_RE.test(data.id)) return null;
  const orderResult = await db.execute(sql`
      select o.id, o.public_order_code, o.status, o.currency_code, o.total_amount, o.topup_for_order_id,
             o.payment_provider, coalesce(a.payment_method, pd.payment_method) as payment_method, o.payment_reference, o.paid_at, o.created_at, o.updated_at,
             o.payment_expires_at, o.esim_activation_expires_at,
             o.device_platform, o.device_browser, o.device_model,
             p.status as provisioning_status,
             coalesce(p.provider, case when (select i.provider_package_code from public.customer_order_items i where i.order_id = o.id order by i.id limit 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then 'triposim' when (select i.provider_package_code from public.customer_order_items i where i.order_id = o.id order by i.id limit 1) like 'iak:%' then 'iak' else 'esimaccess' end) as esim_provider,
             p.attempt_count, p.provisioning_attempts,
             p.last_provisioning_error, p.created_at as provisioning_created_at,
             p.updated_at as provisioning_updated_at,
             coalesce(cp.email, a.email) as customer_email,
             coalesce(cp.whatsapp, a.whatsapp) as customer_whatsapp,
             p.provider_status, u.used_bytes, u.total_bytes, u.usage_at, prof.present as has_profile
        from public.customer_orders o
        left join public.esim_provisioning_orders p on p.order_id = o.id
        left join public.guest_order_access a on a.order_id = o.id
      left join public.customer_order_payment_details pd on pd.order_id = o.id
        left join public.customer_profiles cp on cp.auth_user_id = o.customer_auth_subject
      left join lateral (
        select data_usage_order_usage as used_bytes, data_usage_total_volume as total_bytes,
               coalesce(provider_event_at, synced_at, processed_at) as usage_at
          from public.provider_webhook_events
         where provider = 'esimaccess' and notify_type = 'DATA_USAGE'
           and p.provider_order_no is not null
           and coalesce(payload->>'orderNo', payload->'content'->>'orderNo') = p.provider_order_no
         order by coalesce(provider_event_at, synced_at, processed_at) desc nulls last, id desc
         limit 1
      ) u on true
      left join lateral (
        select 1 as present from public.esim_profiles ep
         where ep.provisioning_order_id = p.id and ep.installable = true limit 1
      ) prof on true

       where o.id = ${data.id}::uuid
       limit 1
    `);
  const row = orderResult.rows[0] as Row | undefined;
  if (!row) return null;

  const [itemsResult, webhookResult, providerWebhookResult, packagesResult, topupsResult] =
    await Promise.all([
      db.execute(sql`
        select package_name_snapshot, quantity, line_total
          from public.customer_order_items where order_id = ${data.id}::uuid order by id
      `),
      db.execute(sql`
        select event_type, status, amount, currency_code,
               processed_at, processing_error, created_at
          from public.payment_webhook_events where order_id = ${data.id}::uuid order by created_at desc limit 20
      `),
      db.execute(sql`
        select notify_type, processed_at, processing_error, provider_event_at, synced_at
          from public.provider_webhook_events
         where notify_id in (
           select provider_order_no from public.esim_provisioning_orders where order_id = ${data.id}::uuid
         )
         order by coalesce(provider_event_at, synced_at) desc nulls last limit 20
      `),
      db
        .execute(
          sql`
        select k.package_reference, k.status, k.allowance_mb, k.activated_at, k.expires_at,
               u.used_mb, u.threshold_percent, u.reading_at
          from public.firsty_packages k
          join public.esim_provisioning_orders p on p.id = k.provisioning_order_id
          left join public.firsty_package_usage u on u.package_id = k.id
         where p.order_id = ${data.id}::uuid
         order by k.created_at
      `,
        )
        .catch((error: unknown) => {
          if (isMissingTableError(error)) return { rows: [] };
          throw error;
        }),
      db.execute(sql`
        select o.id, o.public_order_code, o.status, o.total_amount, o.created_at,
               (select i.package_name_snapshot from public.customer_order_items i where i.order_id = o.id order by i.id limit 1) as package_name
          from public.customer_orders o
         where o.topup_for_order_id = ${data.id}::uuid
         order by o.created_at desc limit 50
      `),
    ]);

  // Firsty reports usage per package: sum the live ones when eSIM Access has no reading.
  const livePackages = (packagesResult.rows as Row[]).filter((k) =>
    ["active", "throttled", "exhausted"].includes(text(k, "status") ?? ""),
  );
  const firstyUsed = livePackages.reduce((sum, k) => sum + (nullableNumber(k, "used_mb") ?? 0), 0);
  const firstyTotal = livePackages.reduce(
    (sum, k) => sum + (nullableNumber(k, "allowance_mb") ?? 0),
    0,
  );
  const firstyReadings = livePackages
    .map((k) => text(k, "reading_at"))
    .filter((v): v is string => Boolean(v));
  const usageRow: Row =
    row["used_bytes"] == null && firstyReadings.length > 0
      ? {
          ...row,
          used_bytes: firstyUsed * 1048576,
          total_bytes: firstyTotal > 0 ? firstyTotal * 1048576 : null,
          usage_at: firstyReadings.sort().at(-1) ?? null,
        }
      : row;

  const paymentWebhooks = (webhookResult.rows as Row[]).map(toSafeAdminPaymentWebhook);

  return {
    displayIdentifier: text(row, "public_order_code")!,
    status: text(row, "status")!,
    currencyCode: text(row, "currency_code")!,
    totalAmount: number(row, "total_amount"),
    paymentProviderLabel: paymentProviderLabel(row),
    paymentReference: maskReference(text(row, "payment_reference")),
    paidAt: text(row, "paid_at"),
    createdAt: text(row, "created_at")!,
    updatedAt: text(row, "updated_at")!,
    paymentExpiresAt: text(row, "payment_expires_at"),
    esimActivationExpiresAt: text(row, "esim_activation_expires_at"),
    customer: toAdminBuyer(text(row, "customer_email"), text(row, "customer_whatsapp")),
    topupForOrderId: text(row, "topup_for_order_id"),
    topups: (topupsResult.rows as Row[]).map((t) => ({
      detailHref: `/admin/orders/${text(t, "id")!}`,
      code: text(t, "public_order_code"),
      status: text(t, "status")!,
      totalAmount: number(t, "total_amount"),
      createdAt: text(t, "created_at")!,
      packageName: text(t, "package_name"),
    })),
    provisioning: {
      esimSupplier: text(row, "esim_provider"),
      status: text(row, "provisioning_status"),
      attemptCount: number(row, "attempt_count"),
      provisioningAttempts: number(row, "provisioning_attempts"),
      lastError: safeError(row, "last_provisioning_error"),
      createdAt: text(row, "provisioning_created_at"),
      updatedAt: text(row, "provisioning_updated_at"),
    },
    usage: usageFromRow(usageRow),
    device: {
      platform: text(row, "device_platform"),
      browser: text(row, "device_browser"),
      model: text(row, "device_model"),
    },
    items: (itemsResult.rows as Row[]).map((item) => ({
      packageName: text(item, "package_name_snapshot") ?? "Paket belum tersedia",
      quantity: number(item, "quantity"),
      lineTotal: number(item, "line_total"),
    })),
    payment: {
      status: paymentWebhooks[0]?.status ?? (text(row, "paid_at") ? "PAID" : null),
      providerLabel: paymentProviderLabel(row),
      reference: maskReference(text(row, "payment_reference")),
      paidAt: text(row, "paid_at"),
      webhooks: paymentWebhooks,
    },
    providerWebhooks: (providerWebhookResult.rows as Row[]).map(toSafeAdminProviderWebhook),
    firstyPackages: (packagesResult.rows as Row[]).map((k) => ({
      reference: text(k, "package_reference")!,
      status: text(k, "status")!,
      allowanceMb: nullableNumber(k, "allowance_mb"),
      usedMb: nullableNumber(k, "used_mb"),
      thresholdPercent: nullableNumber(k, "threshold_percent"),
      activatedAt: text(k, "activated_at"),
      expiresAt: text(k, "expires_at"),
      readingAt: text(k, "reading_at"),
    })),
  };
};

export const getAdminOrderDetail = createServerFn({ method: "GET" })
  .validator((data: { id: string }) => data)
  .handler(getAdminOrderDetailHandler);

const paymentSortSql: Record<PaymentQuery["sort"], string> = {
  createdAt: "created_at",
  updatedAt: "updated_at",
  amount: "amount",
  status: "status",
};

export const getAdminPaymentsInput = (data: Partial<PaymentQuery> = {}) =>
  normalizePaymentQuery(data);
export const getAdminPaymentsHandler = async ({
  data,
}: {
  data: ReturnType<typeof getAdminPaymentsInput>;
}) => {
  await requireAdmin();
  const query = normalizePaymentQuery(data);
  const search = query.query ? `%${query.query.replace(/[%_]/g, "\\$&")}%` : null;
  const filters = [
    query.status !== "ALL" ? sql`status = ${query.status}` : sql`true`,
    search
      ? sql`(public_order_code ilike ${search} or status ilike ${search} or event_type ilike ${search} or coalesce(payment_provider, '') ilike ${search})`
      : sql`true`,
  ];
  const where = sql.join(filters, sql` and `);
  const sortColumn = paymentSortSql[query.sort];
  const direction = query.dir === "asc" ? sql.raw("asc") : sql.raw("desc");
  const base = sql`
      with payment_exceptions as (
        select w.id::text as id, w.order_id, o.public_order_code,
               w.status, w.event_type, w.amount, w.currency_code, w.processing_error as last_error,
               o.payment_provider, coalesce(a.payment_method, pd.payment_method) as payment_method, o.payment_reference, o.created_at as order_created_at,
               o.updated_at as order_updated_at, w.created_at, coalesce(w.processed_at, w.created_at) as updated_at,
               coalesce(cp.email, a.email) as customer_email, coalesce(cp.whatsapp, a.whatsapp) as customer_whatsapp, items.item_summary
          from public.payment_webhook_events w
          join public.customer_orders o on o.id = w.order_id
          left join public.guest_order_access a on a.order_id = o.id
      left join public.customer_order_payment_details pd on pd.order_id = o.id
          left join public.customer_profiles cp on cp.auth_user_id = o.customer_auth_subject
          left join lateral (select string_agg(coalesce(package_name_snapshot, 'Paket belum tersedia') || ' × ' || quantity::text, ', ' order by id) item_summary from public.customer_order_items where order_id = o.id) items on true
         where w.processing_error is not null or w.processed_at is null or w.status in ('FAILED', 'EXPIRED')
        union all
        select ('pending:' || o.id::text) as id, o.id as order_id, o.public_order_code,
               o.status, 'payment_pending'::text as event_type, o.total_amount as amount, o.currency_code,
               null::text as last_error, o.payment_provider, coalesce(a.payment_method, pd.payment_method) as payment_method, o.payment_reference, o.created_at,
               o.updated_at, o.updated_at as created_at, o.updated_at,
               coalesce(cp.email, a.email) as customer_email, coalesce(cp.whatsapp, a.whatsapp) as customer_whatsapp, items.item_summary
          from public.customer_orders o
          left join public.guest_order_access a on a.order_id = o.id
      left join public.customer_order_payment_details pd on pd.order_id = o.id
          left join public.customer_profiles cp on cp.auth_user_id = o.customer_auth_subject
          left join lateral (select string_agg(coalesce(package_name_snapshot, 'Paket belum tersedia') || ' × ' || quantity::text, ', ' order by id) item_summary from public.customer_order_items where order_id = o.id) items on true
         where o.status = 'PAYMENT_PENDING' and not exists (select 1 from public.payment_webhook_events w where w.order_id = o.id and w.status = 'PAID')
        union all
        select w.id::text as id, w.order_id, o.public_order_code,
               w.status, w.event_type, w.amount, w.currency_code, null::text as last_error,
               o.payment_provider, coalesce(a.payment_method, pd.payment_method) as payment_method, o.payment_reference, o.created_at as order_created_at,
               o.updated_at as order_updated_at, w.created_at, coalesce(w.processed_at, w.created_at) as updated_at,
               coalesce(cp.email, a.email) as customer_email, coalesce(cp.whatsapp, a.whatsapp) as customer_whatsapp, items.item_summary
          from public.payment_webhook_events w
          join public.customer_orders o on o.id = w.order_id
          left join public.guest_order_access a on a.order_id = o.id
          left join public.customer_order_payment_details pd on pd.order_id = o.id
          left join public.customer_profiles cp on cp.auth_user_id = o.customer_auth_subject
          left join lateral (select string_agg(coalesce(package_name_snapshot, 'Paket belum tersedia') || ' × ' || quantity::text, ', ' order by id) item_summary from public.customer_order_items where order_id = o.id) items on true
         where w.status = 'PAID' and w.processing_error is null and w.processed_at is not null
        union all
        select ('expired:' || o.id::text) as id, o.id as order_id, o.public_order_code,
               o.status, 'payment_expired'::text as event_type, o.total_amount as amount, o.currency_code,
               null::text as last_error, o.payment_provider, coalesce(a.payment_method, pd.payment_method) as payment_method, o.payment_reference, o.created_at,
               o.updated_at, o.updated_at as created_at, o.updated_at,
               coalesce(cp.email, a.email) as customer_email, coalesce(cp.whatsapp, a.whatsapp) as customer_whatsapp, items.item_summary
          from public.customer_orders o
          left join public.guest_order_access a on a.order_id = o.id
          left join public.customer_order_payment_details pd on pd.order_id = o.id
          left join public.customer_profiles cp on cp.auth_user_id = o.customer_auth_subject
          left join lateral (select string_agg(coalesce(package_name_snapshot, 'Paket belum tersedia') || ' × ' || quantity::text, ', ' order by id) item_summary from public.customer_order_items where order_id = o.id) items on true
         where o.status = 'EXPIRED' and not exists (select 1 from public.payment_webhook_events w where w.order_id = o.id and w.status in ('PAID', 'EXPIRED'))
      )
    `;
  const [countResult, result] = await Promise.all([
    db.execute(sql`${base} select count(*)::int as total from payment_exceptions where ${where}`),
    db.execute(
      sql`${base} select * from payment_exceptions where ${where} order by ${sql.raw(sortColumn)} ${direction}, id desc limit ${query.pageSize} offset ${query.page * query.pageSize}`,
    ),
  ]);
  const rows = result.rows as Row[];
  const total = Number((countResult.rows[0] as Row | undefined)?.["total"] ?? 0);
  return {
    rows: rows.map((row) => ({
      displayIdentifier: maskReference(text(row, "id")),
      detailHref: `/admin/orders/${text(row, "order_id")!}`,
      status: text(row, "status")!,
      amount: nullableNumber(row, "amount"),
      currencyCode: text(row, "currency_code"),
      eventType: safeEventType(row, "event_type", [
        "payment.received",
        "payment_pending",
        "payment_expired",
      ]),
      paymentProviderLabel: paymentProviderLabel(row),
      paymentReference: maskReference(text(row, "payment_reference")),
      itemSummary: text(row, "item_summary"),
      orderCreatedAt: text(row, "order_created_at"),
      orderUpdatedAt: text(row, "order_updated_at"),
      attemptCount: nullableNumber(row, "attempt_count"),
      nextReconcileAt: text(row, "next_reconcile_at"),
      lastError: safeError(row, "last_error"),
      createdAt: text(row, "created_at")!,
      updatedAt: text(row, "updated_at")!,
      exceptionAt: text(row, "updated_at")!,
      customer: toAdminCustomer(text(row, "customer_email"), text(row, "customer_whatsapp")),
    })),
    total,
    page: query.page,
    pageSize: query.pageSize,
    hasMore: (query.page + 1) * query.pageSize < total,
  };
};

export const getAdminPayments = createServerFn({ method: "GET" })
  .validator((data: Partial<PaymentQuery> = {}) => normalizePaymentQuery(data))
  .handler(getAdminPaymentsHandler);

export const getAdminProvisioningHandler = async () => {
  await requireAdmin();
  const result = await db.execute(sql`
    select o.id as order_id, o.public_order_code, o.status as order_status,
           coalesce(p.status, 'NOT_STARTED') as status, p.attempt_count, p.provisioning_attempts,
           p.last_provisioning_error, p.next_retry_at,
           coalesce(p.created_at, o.created_at) as created_at,
           coalesce(p.updated_at, o.updated_at) as updated_at,
           (o.status in ('PAYMENT_CONFIRMED','PROVISIONING')
             and coalesce(o.paid_at, p.created_at, o.updated_at)
                 < now() - make_interval(secs => ${PROVISIONING_DELAY_MS / 1000})) as stalled,
           coalesce(cp.email, a.email) as customer_email, coalesce(cp.whatsapp, a.whatsapp) as customer_whatsapp,
           o.paid_at, o.created_at as order_created_at, p.provider as esim_provider,
           (select string_agg(coalesce(i.package_name_snapshot, 'Paket belum tersedia') || ' × ' || i.quantity::text, ', ' order by i.id) from public.customer_order_items i where i.order_id = o.id) as item_summary
      from public.customer_orders o
      left join public.esim_provisioning_orders p on p.order_id = o.id
      left join public.guest_order_access a on a.order_id = o.id
      left join public.customer_profiles cp on cp.auth_user_id = o.customer_auth_subject
     where p.status in ('PENDING','PROVISIONING','FAILED')
        or (o.status in ('PAYMENT_CONFIRMED','PROVISIONING_FAILED')
            and (p.id is not null or o.fulfillment_mode <> 'preorder'))
     order by p.updated_at desc nulls first, o.updated_at desc limit ${LIMIT}
  `);
  return (result.rows as Row[]).map((row) => ({
    detailHref: `/admin/orders/${text(row, "order_id")!}`,
    displayIdentifier: maskReference(text(row, "public_order_code")),
    orderStatus: text(row, "order_status")!,
    status: text(row, "status")!,
    stalled: row["stalled"] === true,
    attemptCount: number(row, "attempt_count"),
    provisioningAttempts: number(row, "provisioning_attempts"),
    lastError: safeError(row, "last_provisioning_error"),
    nextRetryAt: text(row, "next_retry_at"),
    createdAt: text(row, "created_at")!,
    updatedAt: text(row, "updated_at")!,
    itemSummary: text(row, "item_summary"),
    esimProvider: text(row, "esim_provider"),
    paidAt: text(row, "paid_at"),
    orderCreatedAt: text(row, "order_created_at"),
    customer: toAdminCustomer(text(row, "customer_email"), text(row, "customer_whatsapp")),
  }));
};

export const getAdminProvisioning = createServerFn({ method: "GET" }).handler(
  getAdminProvisioningHandler,
);

export const getAdminSupportCasesHandler = async () => {
  await requireAdmin();
  const result = await db.execute(sql`
    select c.id, c.public_case_code, c.category, c.subject, c.description,
           c.status, c.priority, c.order_id, c.created_at, c.updated_at,
           m.body as latest_message, m.author_type as latest_author_type
      from public.support_cases c
      left join lateral (
        select body, author_type from public.support_case_messages
         where case_id = c.id order by created_at desc limit 1
      ) m on true
     order by c.updated_at desc limit ${LIMIT}
  `);
  return (result.rows as Row[]).map((row) => ({
    id: text(row, "id")!,
    caseCode: text(row, "public_case_code")!,
    category: text(row, "category")!,
    subject: text(row, "subject")!,
    description: text(row, "description")!,
    status: text(row, "status")!,
    priority: text(row, "priority")!,
    orderId: maskReference(text(row, "order_id")),
    latestMessage: text(row, "latest_message"),
    latestAuthorType: text(row, "latest_author_type"),
    createdAt: text(row, "created_at")!,
    updatedAt: text(row, "updated_at")!,
  }));
};

export const getAdminSupportCases = createServerFn({ method: "GET" }).handler(
  getAdminSupportCasesHandler,
);

export const getAdminRefundRequestsHandler = async () => {
  await requireAdmin();
  const result = await db.execute(sql`
    select r.id, r.order_id, o.public_order_code, o.status as order_status,
           o.currency_code, o.total_amount, r.status, r.eligibility_snapshot,
           r.created_at, r.updated_at, r.provider_error,
           (select count(*)::int from public.refund_events e where e.order_id = r.order_id) as event_count
      from public.refund_requests r
      join public.customer_orders o on o.id = r.order_id
     order by r.updated_at desc limit ${LIMIT}
  `);
  return (result.rows as Row[]).map((row) => ({
    // Internal refund request id: the admin decision action needs the real UUID (it is not a customer secret).
    id: text(row, "id")!,
    orderCode: maskReference(text(row, "public_order_code")),
    orderId: text(row, "order_id")!,
    orderStatus: text(row, "order_status")!,
    status: text(row, "status")!,
    currencyCode: text(row, "currency_code"),
    amount: nullableNumber(row, "total_amount"),
    eligibility: text(row, "eligibility_snapshot"),
    providerError: safeError(row, "provider_error"),
    eventCount: number(row, "event_count"),
    createdAt: text(row, "created_at")!,
    updatedAt: text(row, "updated_at")!,
  }));
};

export const getAdminRefundRequests = createServerFn({ method: "GET" }).handler(
  getAdminRefundRequestsHandler,
);

/** Collapses unknown/null providers into one "Lainnya" bucket so labels stay unique. */
function mergePaymentMix(rows: Row[]) {
  const totals = new Map<string, number>();
  for (const r of rows) {
    const label = adminPaymentProviderLabel(r["provider"], r["payment_method"]) ?? "Lainnya";
    totals.set(label, (totals.get(label) ?? 0) + number(r, "count"));
  }
  return [...totals].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
}

export const getAdminDashboardInput = (data: { period?: "daily" | "weekly" | "monthly" } = {}) => ({
  period: data.period ?? "daily",
});
export const getAdminDashboardHandler = async ({
  data,
}: {
  data: ReturnType<typeof getAdminDashboardInput>;
}) => {
  await requireAdmin();
  const period = data.period;
  const periodStart =
    period === "daily"
      ? sql`(date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta')`
      : period === "weekly"
        ? sql`(date_trunc('week', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta')`
        : sql`(date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta')`;
  const periodEnd =
    period === "daily"
      ? sql`((${periodStart}) + interval '1 day')`
      : period === "weekly"
        ? sql`((${periodStart}) + interval '7 days')`
        : sql`((${periodStart}) + interval '1 month')`;
  // Daily view buckets by hour so a single day is still a trend; week/month bucket by day.
  // The series ends at "now" so future buckets are not drawn as empty bars.
  const bucketTrunc = sql.raw(period === "daily" ? "'hour'" : "'day'");
  const bucketInterval = sql.raw(period === "daily" ? "interval '1 hour'" : "interval '1 day'");
  const bucketFmt = sql.raw(period === "daily" ? "'YYYY-MM-DD HH24:00'" : "'YYYY-MM-DD'");
  const bucketSeries = sql`generate_series(date_trunc(${bucketTrunc}, (${periodStart}) at time zone 'Asia/Jakarta'), least(((${periodEnd}) at time zone 'Asia/Jakarta') - ${bucketInterval}, date_trunc(${bucketTrunc}, now() at time zone 'Asia/Jakarta')), ${bucketInterval})`;
  const [
    countResult,
    dailyResult,
    statusResult,
    exceptionResult,
    paymentExceptionCountResult,
    freshnessResult,
    previousResult,
    revenueDailyResult,
    topPackagesResult,
    paymentMixResult,
  ] = await Promise.all([
    db.execute(
      sql`select count(*)::int as total, count(*) filter (where paid_at is not null or status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED'))::int as paid, coalesce(sum(total_amount) filter (where currency_code = 'IDR' and (paid_at is not null or status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED'))),0)::numeric as gross_idr, count(*) filter (where status in ('READY','INSTALLED'))::int as provisioning_ready, count(*) filter (where status = 'PROVISIONING_FAILED')::int as provisioning_failed, count(*) filter (where status in ('PAYMENT_CONFIRMED','PROVISIONING'))::int as paid_not_ready from public.customer_orders where created_at >= ${periodStart} and created_at < ${periodEnd}`,
    ),
    db.execute(
      sql`with b as (select s as bucket from ${bucketSeries} s) select to_char(b.bucket, ${bucketFmt}) as day, count(o.id)::int as count from b left join public.customer_orders o on date_trunc(${bucketTrunc}, o.created_at at time zone 'Asia/Jakarta') = b.bucket and o.created_at >= ${periodStart} and o.created_at < ${periodEnd} group by b.bucket order by b.bucket`,
    ),
    db.execute(
      sql`select status, count(*)::int as count from public.customer_orders where created_at >= ${periodStart} and created_at < ${periodEnd} group by status order by count desc`,
    ),
    db.execute(
      sql`with exceptions as (select o.id, o.public_order_code, o.status, o.total_amount as amount, o.currency_code, o.updated_at as exception_at, 'order' as kind, coalesce(cp.email, a.email) as customer_email, coalesce(cp.whatsapp, a.whatsapp) as customer_whatsapp from public.customer_orders o left join public.guest_order_access a on a.order_id=o.id left join public.customer_profiles cp on cp.auth_user_id=o.customer_auth_subject where o.created_at >= ${periodStart} and o.created_at < ${periodEnd} and o.status in ('ORDER_CREATED','PAYMENT_PENDING','PAYMENT_CONFIRMED','PROVISIONING_FAILED') union all select w.order_id, o.public_order_code, w.status, w.amount, w.currency_code, w.created_at, 'payment', coalesce(cp.email, a.email), coalesce(cp.whatsapp, a.whatsapp) from public.payment_webhook_events w join public.customer_orders o on o.id=w.order_id left join public.guest_order_access a on a.order_id=o.id left join public.customer_profiles cp on cp.auth_user_id=o.customer_auth_subject where o.created_at >= ${periodStart} and o.created_at < ${periodEnd} and (w.processing_error is not null or w.processed_at is null or w.status in ('FAILED','EXPIRED'))) select * from exceptions order by exception_at desc limit ${LIMIT}`,
    ),
    db.execute(
      sql`select count(*)::int as total from public.payment_webhook_events w join public.customer_orders o on o.id=w.order_id where o.created_at >= ${periodStart} and o.created_at < ${periodEnd} and (w.processing_error is not null or w.processed_at is null or w.status in ('FAILED','EXPIRED'))`,
    ),
    db.execute(
      sql`select greatest(max(updated_at), max(created_at))::text as last_data_at from public.customer_orders where created_at >= ${periodStart} and created_at < ${periodEnd}`,
    ),
    // Previous window of identical length, for period-over-period deltas.
    db.execute(
      sql`select count(*)::int as total, count(*) filter (where paid_at is not null or status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED'))::int as paid, coalesce(sum(total_amount) filter (where currency_code = 'IDR' and (paid_at is not null or status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED'))),0)::numeric as gross_idr from public.customer_orders where created_at >= ${periodStart} - (${periodEnd} - ${periodStart}) and created_at < ${periodStart}`,
    ),
    db.execute(
      sql`with b as (select s as bucket from ${bucketSeries} s) select to_char(b.bucket, ${bucketFmt}) as day, count(o.id) filter (where o.paid_at is not null or o.status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED'))::int as paid, coalesce(sum(o.total_amount) filter (where o.currency_code = 'IDR' and (o.paid_at is not null or o.status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED'))),0)::numeric as gross_idr from b left join public.customer_orders o on date_trunc(${bucketTrunc}, o.created_at at time zone 'Asia/Jakarta') = b.bucket and o.created_at >= ${periodStart} and o.created_at < ${periodEnd} group by b.bucket order by b.bucket`,
    ),
    db.execute(
      sql`select coalesce(i.package_name_snapshot, 'Paket belum tersedia') as name, sum(i.quantity)::int as quantity, coalesce(sum(i.line_total),0)::numeric as revenue from public.customer_order_items i join public.customer_orders o on o.id = i.order_id where o.created_at >= ${periodStart} and o.created_at < ${periodEnd} and o.currency_code = 'IDR' and (o.paid_at is not null or o.status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED')) group by 1 order by revenue desc limit 5`,
    ),
    db.execute(
      sql`select coalesce(a.payment_method, pd.payment_method) as payment_method, o.payment_provider as provider, count(*)::int as count from public.customer_orders o left join public.guest_order_access a on a.order_id = o.id left join public.customer_order_payment_details pd on pd.order_id = o.id where o.created_at >= ${periodStart} and o.created_at < ${periodEnd} and (o.paid_at is not null or o.status in ('PAYMENT_CONFIRMED','PROVISIONING','READY','INSTALLED')) group by 1, 2 order by count desc`,
    ),
  ]);
  const row = (countResult.rows[0] as Row | undefined) ?? {};
  return {
    period,
    /** When this read happened; never null, so the UI can always show freshness. */
    generatedAt: new Date().toISOString(),
    /** Newest order activity inside the period; null when the period has no orders. */
    updatedAt: text((freshnessResult.rows[0] as Row | undefined) ?? {}, "last_data_at"),
    counts: {
      total: number(row, "total"),
      paid: number(row, "paid"),
      grossIdr: nullableNumber(row, "gross_idr"),
      paymentExceptions: number(
        (paymentExceptionCountResult.rows[0] as Row | undefined) ?? {},
        "total",
      ),
      provisioningReady: number(row, "provisioning_ready"),
      provisioningFailed: number(row, "provisioning_failed"),
      paidNotReady: number(row, "paid_not_ready"),
    },
    daily: (dailyResult.rows as Row[]).map((r) => ({
      day: text(r, "day")!,
      count: number(r, "count"),
    })),
    /** Period-over-period baseline (same window length, immediately before the selected period). */
    previous: {
      total: number((previousResult.rows[0] as Row | undefined) ?? {}, "total"),
      paid: number((previousResult.rows[0] as Row | undefined) ?? {}, "paid"),
      grossIdr: nullableNumber((previousResult.rows[0] as Row | undefined) ?? {}, "gross_idr"),
    },
    revenueDaily: (revenueDailyResult.rows as Row[]).map((r) => ({
      day: text(r, "day")!,
      paid: number(r, "paid"),
      grossIdr: nullableNumber(r, "gross_idr") ?? 0,
    })),
    topPackages: (topPackagesResult.rows as Row[]).map((r) => ({
      name: text(r, "name") ?? "Paket belum tersedia",
      quantity: number(r, "quantity"),
      revenueIdr: nullableNumber(r, "revenue") ?? 0,
    })),
    paymentMix: mergePaymentMix(paymentMixResult.rows as Row[]),
    statuses: (statusResult.rows as Row[]).map((r) => ({
      status: text(r, "status")!,
      count: number(r, "count"),
    })),
    items: (exceptionResult.rows as Row[]).map((item) => ({
      detailHref: `/admin/orders/${text(item, "id")!}`,
      displayIdentifier: maskReference(text(item, "public_order_code")),
      status: text(item, "status")!,
      kind: text(item, "kind")!,
      amount: nullableNumber(item, "amount"),
      currencyCode: text(item, "currency_code"),
      exceptionAt: text(item, "exception_at")!,
      customer: toAdminCustomer(text(item, "customer_email"), text(item, "customer_whatsapp")),
    })),
    // Every wallet that pays for new orders; IAK is read-only and holds no balance here.
    providerBalances: await Promise.all(
      (["firsty", "esimaccess"] as const).map((provider) =>
        loadAdminProviderBalance(provider, RESELLER_CONFIG.usdToIdr),
      ),
    ),
  };
};

export const getAdminDashboard = createServerFn({ method: "GET" })
  .validator((data: { period?: "daily" | "weekly" | "monthly" } = {}) => ({
    period: data.period ?? "daily",
  }))
  .handler(getAdminDashboardHandler);

/** Provider credit shown on the dashboard; never throws, so the dashboard still renders. */
async function loadAdminProviderBalance(
  provider: "firsty" | "esimaccess",
  fxRateIdr: number,
): Promise<ProviderBalanceView> {
  const mode = sellabilityMode();
  try {
    const balance = await fetchProviderBalance(provider);
    const snapshot: BalanceSnapshot = {
      balanceUnits: balance.balanceUnits,
      capturedAtMs: Date.now(),
      source: "live",
    };
    return {
      supplier: balance.provider,
      providerLabel: PROVIDER_LABEL[balance.provider],
      state: "ok",
      usd: balance.usd,
      idrReference: balance.idrReference,
      fxRateIdr: balance.fxRateIdr,
      fetchedAt: balance.fetchedAt,
      error: null,
      sellableCeilingUsd: affordableCeilingUsd(snapshot),
      sellabilityMode: mode,
    };
  } catch (error) {
    return {
      supplier: provider,
      providerLabel: PROVIDER_LABEL[provider],
      state: "unavailable",
      usd: null,
      idrReference: null,
      fxRateIdr,
      fetchedAt: null,
      error:
        classifyAdminError(error instanceof Error ? error.message : String(error)) ??
        "processing_failed",
      sellableCeilingUsd: null,
      sellabilityMode: mode,
    };
  }
}
