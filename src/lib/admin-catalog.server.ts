import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireAdmin } from "@/lib/admin-guard";
import {
  buildAdminCatalogRows,
  filterAdminCatalogRows,
  paginateAdminCatalogRows,
  sortAdminCatalogRows,
  summarizeActiveRules,
  summarizeAdminCatalog,
  type AdminCatalogKpi,
  type AdminCatalogRuleSummary,
  type AdminCatalogSlice,
  type AdminCatalogSortDir,
  type AdminCatalogSortKey,
} from "@/lib/admin-catalog-view";
import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";
import { ADMIN_ORDER_RANGES } from "@/lib/admin-orders-query";
import { periodFilter } from "@/lib/admin-read-model.server";
import { MAX_BATCH_PACKAGES } from "@/lib/price-rules";
import { getActivePriceRules } from "@/lib/price-rules.server";
import { RESELLER_CONFIG } from "@/lib/reseller-config";
import { getResellerCatalog } from "@/lib/reseller-catalog-cache";
import { activeEsimProvider, fetchProviderBalance, PROVIDER_LABEL } from "@/lib/esim-provider";
import { getAdminHiddenPackages, getSubscribablePackages } from "@/lib/package-visibility.server";
import { affordableCeilingUsd, sellabilityMode } from "@/lib/sellability";
import {
  listOpenShortageAlerts,
  resolveCoveredShortageAlerts,
  type OpenShortageAlert,
} from "@/lib/provider-shortage-alert.server";
import { getBalanceSnapshot } from "@/lib/sellability.server";
import type { BalanceSnapshot } from "@/lib/sellability";

/**
 * Read model behind /admin/catalog.
 *
 * One server function returns the whole first screen: the page of rows, the KPIs over every
 * package, the balance, and the rule summary. Packages come from the same canonical provider
 * loader the customer storefront uses — there is no second admin-only catalogue — while the price
 * rules and the balance stay on the server and are resolved per row here.
 */

export type AdminCatalogBalanceView = {
  provider?: "firsty" | "esimaccess" | "iak";
  label?: string;
  state: "ok" | "unavailable";
  usd: number | null;
  idrReference: number | null;
  fxRateIdr: number;
  source: "live" | "cache" | "last-known" | "unknown";
  capturedAt: string | null;
  sellableCeilingUsd: number | null;
  sellabilityMode: "off" | "shadow" | "on";
};

export type AdminCatalogRuleView = {
  id: string;
  scopeType: "global" | "country" | "package";
  scopeKey: string | null;
  markupType: "percentage" | "fixed";
  markupValue: number;
  version: number;
  createdBy: string | null;
  reason: string | null;
  effectiveFrom: string;
  batchId: string | null;
};

export type AdminCatalogPayload = {
  slice: AdminCatalogSlice;
  kpi: AdminCatalogKpi;
  ruleSummary: AdminCatalogRuleSummary;
  rules: AdminCatalogRuleView[];
  balance: AdminCatalogBalanceView;
  /** Both supplier wallets, so Admin sees Firsty and eSIM Access side by side. */
  balances: AdminCatalogBalanceView[];
  shortageAlerts: OpenShortageAlert[];
  provider: { name: string; label: string };
  meta: {
    source: "provider" | "cache";
    syncedAt: string | null;
    stale: boolean;
    generatedAt: string;
    freshnessAgeSeconds: number | null;
  };
  defaults: {
    markupPercent: number;
    fixedMarkupIdr: number;
    usdToIdr: number;
    roundingIdr: number;
  };
  maxBatch: number;
};

const filterSchema = z.object({
  q: z.string().max(80).default(""),
  status: z.enum(["all", "unaffordable", "affordable"]).default("all"),
  provider: z.enum(["all", "esimaccess", "iak", "firsty"]).default("all"),
});

const readSchema = z.object({
  page: z.number().int().min(1).max(10_000).default(1),
  pageSize: z.union([z.literal(50), z.literal(100), z.literal(200)]).default(50),
  filter: filterSchema.default({ q: "", status: "all", provider: "all" }),
  sortKey: z
    .enum([
      "name",
      "providerCost",
      "sellingPrice",
      "marginPercent",
      "durationDays",
      "volumeBytes",
      "sold",
    ])
    .default("providerCost"),
  sortDir: z.enum(["asc", "desc"]).default("asc"),
  period: z.enum(ADMIN_ORDER_RANGES).default("ALL"),
});

export type AdminCatalogReadInput = {
  page?: number;
  pageSize?: 50 | 100 | 200;
  filter?: {
    q?: string;
    status?: "all" | "unaffordable" | "affordable";
    provider?: "all" | "esimaccess" | "iak" | "firsty";
  };
  sortKey?: AdminCatalogSortKey;
  sortDir?: AdminCatalogSortDir;
  period?: (typeof ADMIN_ORDER_RANGES)[number];
};

/**
 * Both supplier wallets, read independently: one failing provider never hides the other's balance.
 * eSIM Access reports USD (1/10,000 units); Firsty reports EUR, converted to the same IDR reference.
 */
async function readCatalogBalances(fallback: BalanceSnapshot): Promise<AdminCatalogBalanceView[]> {
  const providers = ["firsty", "esimaccess", "iak"] as const;
  const results = await Promise.all(
    providers.map(async (provider) => {
      try {
        const balance = await fetchProviderBalance(provider);
        const snapshot: BalanceSnapshot = {
          balanceUnits: balance.balanceUnits,
          capturedAtMs: Date.now(),
          source: "live",
        };
        return {
          provider,
          label: PROVIDER_LABEL[provider],
          state: "ok" as const,
          usd: balance.usd,
          idrReference: balance.idrReference,
          fxRateIdr: balance.fxRateIdr,
          source: "live" as const,
          capturedAt: balance.fetchedAt,
          sellableCeilingUsd: affordableCeilingUsd(snapshot),
          sellabilityMode: sellabilityMode(),
        };
      } catch {
        return {
          provider,
          label: PROVIDER_LABEL[provider],
          state: "unavailable" as const,
          usd: null,
          idrReference: null,
          fxRateIdr: RESELLER_CONFIG.usdToIdr,
          source: "unknown" as const,
          capturedAt: null,
          sellableCeilingUsd: null,
          sellabilityMode: sellabilityMode(),
        };
      }
    }),
  );
  void fallback;
  return results as AdminCatalogBalanceView[];
}

export const readAdminCatalogPageInput = (data: unknown) => readSchema.parse(data ?? {});
export const readAdminCatalogPageHandler = async ({
  data,
}: {
  data: ReturnType<typeof readAdminCatalogPageInput>;
}): Promise<AdminCatalogPayload> => {
  await requireAdmin();
  const [catalog, rules, snapshot, hiddenCodes, subscribableCodes] = await Promise.all([
    getResellerCatalog(),
    getActivePriceRules(),
    getBalanceSnapshot(),
    getAdminHiddenPackages(),
    getSubscribablePackages(),
  ]);
  await resolveCoveredShortageAlerts(snapshot.balanceUnits).catch(() => undefined);
  const shortageAlerts = await listOpenShortageAlerts().catch(() => []);

  const salesResult = await db.execute(sql`
    select i.provider_package_code as code,
           coalesce(sum(i.quantity), 0)::int as sold,
           coalesce(sum(i.line_total), 0)::float8 as revenue
      from customer_order_items i
      join customer_orders o on o.id = i.order_id
     where o.paid_at is not null and o.currency_code = 'IDR'
       ${periodFilter(data.period, sql`o.paid_at`)}
     group by 1`);
  const sales = new Map<string, { sold: number; revenueIdr: number }>();
  for (const r of salesResult.rows as Array<{ code: string; sold: number; revenue: number }>) {
    sales.set(r.code, { sold: Number(r.sold), revenueIdr: Number(r.revenue) });
  }

  const rows = buildAdminCatalogRows(catalog.packages, {
    sales,
    rules,
    balanceUnits: snapshot.balanceUnits,
    hiddenCodes,
    subscribableCodes,
    usdToIdr: RESELLER_CONFIG.usdToIdr,
  });
  const filtered = filterAdminCatalogRows(rows, data.filter);
  const sorted = sortAdminCatalogRows(filtered, data.sortKey, data.sortDir);
  const slice = paginateAdminCatalogRows(sorted, data.page, data.pageSize, rows.length);

  const usd = snapshot.balanceUnits === null ? null : snapshot.balanceUnits / 10_000;
  const generatedAt = Date.now();

  return {
    slice,
    kpi: summarizeAdminCatalog(rows, filtered.length),
    ruleSummary: summarizeActiveRules(rules),
    rules: rules.map((rule) => ({
      id: rule.id,
      scopeType: rule.scopeType,
      scopeKey: rule.scopeKey,
      markupType: rule.markupType,
      markupValue: rule.markupValue,
      version: rule.version,
      createdBy: rule.createdBy,
      reason: rule.reason,
      effectiveFrom: rule.effectiveFrom,
      batchId: rule.batchId ?? null,
    })),
    shortageAlerts,
    provider: { name: activeEsimProvider(), label: PROVIDER_LABEL[activeEsimProvider()] },
    balances: await readCatalogBalances(snapshot),
    balance: {
      state: snapshot.balanceUnits === null ? "unavailable" : "ok",
      usd,
      idrReference: usd === null ? null : Math.round(usd * RESELLER_CONFIG.usdToIdr),
      fxRateIdr: RESELLER_CONFIG.usdToIdr,
      source: snapshot.source,
      capturedAt:
        snapshot.capturedAtMs === null ? null : new Date(snapshot.capturedAtMs).toISOString(),
      sellableCeilingUsd: affordableCeilingUsd(snapshot),
      sellabilityMode: sellabilityMode(),
    },
    meta: {
      source: catalog.source,
      syncedAt: catalog.syncedAt === null ? null : new Date(catalog.syncedAt).toISOString(),
      stale: catalog.stale,
      generatedAt: new Date(generatedAt).toISOString(),
      freshnessAgeSeconds:
        catalog.syncedAt === null
          ? null
          : Math.max(0, Math.round((generatedAt - catalog.syncedAt) / 1000)),
    },
    defaults: {
      markupPercent: RESELLER_CONFIG.markupPercent,
      fixedMarkupIdr: RESELLER_CONFIG.fixedMarkupIdr,
      usdToIdr: RESELLER_CONFIG.usdToIdr,
      roundingIdr: RESELLER_CONFIG.roundingIdr,
    },
    maxBatch: MAX_BATCH_PACKAGES,
  };
};

export const readAdminCatalogPage = createServerFn({ method: "POST" })
  .validator((data: unknown) => readSchema.parse(data ?? {}))
  .handler(readAdminCatalogPageHandler);
