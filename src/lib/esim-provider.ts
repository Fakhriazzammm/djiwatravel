import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { isIakPackageCode, isRealIccid, type IakOrder } from "./iak";
import {
  eurToProviderUnits,
  fetchEurToIdr,
  fetchFirstyBalance,
  fetchFirstyPlan,
  fetchFirstyPlans,
  fetchFirstyPriceList,
  firstyPlansForCountry,
} from "./firsty";
import {
  firstyPlanToProviderPackage,
  firstyPlanReference,
  isFirstyPackageCode,
  type FirstyProviderPackage,
} from "./firsty-catalog";
import { READY_TO_INSTALL } from "./esim-profile-state";
import { RESELLER_CONFIG } from "./reseller-config";

/**
 * Provider boundary. Firsty is the only provider for NEW sales: the catalogue, prices, balance and
 * orders all come from it. The other names exist only so an order bought earlier keeps reading its
 * own provider's status; the provider is derived from the package code stored on the order.
 */
export const catalogQuerySchema = z
  .object({
    locationCode: z.string().trim().max(8).optional(),
    type: z.string().trim().max(20).optional(),
    slug: z.string().trim().max(120).optional(),
    packageCode: z.string().trim().max(120).optional(),
    iccid: z.string().trim().max(40).optional(),
    dataType: z.string().trim().max(8).optional(),
  })
  .default({});

/** Provider balance in 1/10,000 USD units (193000 = US$19.30). */
export type ProviderBalance = {
  balanceUnits: number;
  usd: number;
  idrReference: number;
  fxRateIdr: number;
  fetchedAt: string;
};

export type EsimProviderName = "esimaccess" | "iak" | "firsty";

export function activeEsimProvider(): EsimProviderName {
  return "firsty";
}

export function providerForPackageCode(packageCode: string): EsimProviderName {
  if (isIakPackageCode(packageCode)) return "iak";
  if (isFirstyPackageCode(packageCode)) return "firsty";
  return "esimaccess";
}

export const PROVIDER_LABEL: Record<EsimProviderName, string> = {
  esimaccess: "eSIM Access (lama)",
  iak: "IAK (lama)",
  firsty: "Firsty",
};

async function loadFirstyPackageList(query: {
  locationCode?: string | undefined;
  packageCode?: string | undefined;
}): Promise<FirstyProviderPackage[]> {
  const priceList = await fetchFirstyPriceList();
  if (query.packageCode) {
    const plan = await fetchFirstyPlan(firstyPlanReference(query.packageCode));
    const pkg = plan ? firstyPlanToProviderPackage(plan, priceList) : null;
    return pkg ? [pkg] : [];
  }
  const plans = firstyPlansForCountry(await fetchFirstyPlans(), query.locationCode);
  return plans
    .map((plan) => firstyPlanToProviderPackage(plan, priceList))
    .filter((pkg): pkg is FirstyProviderPackage => pkg !== null);
}

/**
 * One catalogue query, answered in the shared package list shape so the existing normalization,
 * price rules and caches stay untouched. A code owned by a retired provider is no longer for sale.
 */
export const queryProviderPackages = createServerFn({ method: "POST" })
  .validator(catalogQuerySchema)
  .handler(async ({ data }) => {
    const owner = data.packageCode !== undefined ? providerForPackageCode(data.packageCode) : null;
    if (owner !== null && owner !== "firsty") return { obj: { packageList: [] } };
    // Every price this module feeds out is normalised (synchronously) against the in-process price
    // rule snapshot. Load it here — this is the single choke point both the live package lookup and
    // the catalogue refresh go through — so no process can price a package at the reseller default
    // markup while the storefront shows the operator's rule. A failure throws: the caller then uses
    // the already-priced cached catalogue rather than a silently lower price.
    const { ensurePriceRulesLoaded } = await import("./price-rules.server");
    await ensurePriceRulesLoaded();
    return { obj: { packageList: await loadFirstyPackageList(data) } };
  });

/** Live Firsty price in 1/10,000 USD units per package code; other codes keep their stored price. */
export async function fetchProviderPriceUnits(
  packageCodes: string[],
): Promise<Record<string, number>> {
  const firsty = [...new Set(packageCodes.filter((code) => isFirstyPackageCode(code)))];
  const prices: Record<string, number> = {};
  if (firsty.length === 0) return prices;
  try {
    const priceList = await fetchFirstyPriceList();
    for (const code of firsty) {
      const plan = await fetchFirstyPlan(firstyPlanReference(code));
      const pkg = plan ? firstyPlanToProviderPackage(plan, priceList) : null;
      if (pkg && pkg.price > 0) prices[code] = pkg.price;
    }
  } catch {
    // An unreadable rate card keeps the stored price.
  }
  return prices;
}

export async function fetchProviderBalance(
  provider: EsimProviderName = activeEsimProvider(),
): Promise<ProviderBalance & { provider: EsimProviderName }> {
  if (provider !== "firsty") throw new Error("provider_retired");
  const [{ availableEur }, eurToIdr] = await Promise.all([fetchFirstyBalance(), fetchEurToIdr()]);
  const idrReference = Math.round(availableEur * eurToIdr);
  return {
    provider,
    balanceUnits: eurToProviderUnits(availableEur, eurToIdr),
    usd: idrReference / RESELLER_CONFIG.usdToIdr,
    idrReference,
    fxRateIdr: RESELLER_CONFIG.usdToIdr,
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * An IAK order as a profile record. IAK returns only the LPA activation string and a serial number
 * (`sn`), which is the real ICCID once the eSIM exists. While no real ICCID is available the profile
 * is keyed by a stable synthetic `IAK-<refId>` so the order can still show something installable; a
 * later sync folds that placeholder into the real value in place. `providerRefId`/`providerTrId` let
 * admin and provider status queries line the profile up with the order again, and `iccidSource`
 * records whether the ICCID is the provider's own value. The activation code lives in the encrypted
 * columns alone and is never copied into provider metadata.
 */
export function iakOrderToProfileRecord(order: IakOrder): Record<string, unknown> | null {
  if (order.status !== "success" || !order.activationCode) return null;
  const smdp = /^LPA:1\$([^$]+)\$/i.exec(order.activationCode)?.[1];
  const sn = order.serialNumber?.trim() ?? "";
  const realIccid = isRealIccid(sn);
  return {
    iccid: realIccid ? sn : `IAK-${order.refId}`,
    providerRefId: order.refId,
    providerTrId: order.transactionId,
    iccidSource: realIccid ? "provider_sn" : "synthetic",
    qrCode: order.activationCode,
    ac: order.activationCode,
    ...(smdp ? { smdpAddress: smdp } : {}),
    esimStatus: READY_TO_INSTALL,
  };
}
