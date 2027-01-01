import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  esimAccessQuerySchema,
  fetchEsimAccessBalanceServer,
  fetchEsimAccessPackagePrices,
  queryEsimAccessPackages,
  type ProviderBalance,
} from "./esim-access";
import {
  fetchIakBalance,
  fetchIakPackage,
  fetchIakPackages,
  iakUnitsFromIdr,
  isIakPackageCode,
  isRealIccid,
  type IakOrder,
} from "./iak";
import { cheapestOffers, type ProviderOffer } from "./esim-cheapest";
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
 * Provider boundary. Two providers sell new packages: Firsty (codes prefixed `firsty:`) and
 * eSIM Access (bare codes). The catalogue lists both, each priced by the same operator price rules,
 * and every order is fulfilled by the provider its package code belongs to.
 */
export const catalogQuerySchema = esimAccessQuerySchema;

export type EsimProviderName = "esimaccess" | "iak" | "firsty";

/** The provider whose wallet is the default for balance reads (ESIM_PROVIDER, default firsty). */
export function activeEsimProvider(): EsimProviderName {
  const configured = process.env["ESIM_PROVIDER"]?.trim().toLowerCase() ?? "";
  return configured === "esimaccess" ? "esimaccess" : "firsty";
}

export function providerForPackageCode(packageCode: string): EsimProviderName {
  if (isIakPackageCode(packageCode)) return "iak";
  if (isFirstyPackageCode(packageCode)) return "firsty";
  return "esimaccess";
}

export const PROVIDER_LABEL: Record<EsimProviderName, string> = {
  esimaccess: "eSIM Access",
  iak: "IAK",
  firsty: "Firsty",
};

/** IAK products in the catalogue shape; ones it cannot currently deliver are closed. */
async function loadIakPackageList(query: {
  locationCode?: string | undefined;
  packageCode?: string | undefined;
}) {
  const list = query.packageCode
    ? [await fetchIakPackage(query.packageCode)].filter((pkg) => pkg !== null)
    : await fetchIakPackages(query.locationCode ? { country: query.locationCode } : {});
  const { blockedIakPackageCodes } = await import("./iak-product-health.server");
  const blocked = await blockedIakPackageCodes();
  return list.map((pkg) => (blocked.has(pkg.packageCode) ? { ...pkg, available: false } : pkg));
}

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
    // Three providers sell; a package code is always answered by the provider that owns it.
    // Every price this module feeds out is normalised (synchronously) against the in-process price
    // rule snapshot. Load it here — this is the single choke point both the live package lookup and
    // the catalogue refresh go through — so no process can price a package at the reseller default
    // markup while the storefront shows the operator's rule. A failure throws: the caller then uses
    // the already-priced cached catalogue rather than a silently lower price.
    const { ensurePriceRulesLoaded } = await import("./price-rules.server");
    await ensurePriceRulesLoaded();
    if (owner === "esimaccess") return queryEsimAccessPackages({ data });
    if (owner === "iak") return { obj: { packageList: await loadIakPackageList(data) } };
    const firsty = await loadFirstyPackageList(data);
    if (owner === "firsty") return { obj: { packageList: firsty } };
    // No package code given: all providers, keeping only the cheapest of identical offers.
    const iak = await loadIakPackageList(data).catch(() => []);
    const legacy = await queryEsimAccessPackages({ data }).catch(() => null);
    const legacyList =
      (legacy as { obj?: { packageList?: unknown[] } } | null)?.obj?.packageList ?? [];
    const offers = [...firsty, ...(legacyList as ProviderOffer[]), ...iak];
    return { obj: { packageList: cheapestOffers<ProviderOffer>(offers) } };
  });

/** Live Firsty price in 1/10,000 USD units per package code; other codes keep their stored price. */
export async function fetchProviderPriceUnits(
  packageCodes: string[],
): Promise<Record<string, number>> {
  const prices: Record<string, number> = {};
  const legacy = [
    ...new Set(packageCodes.filter((code) => providerForPackageCode(code) === "esimaccess")),
  ];
  if (legacy.length > 0) Object.assign(prices, await fetchEsimAccessPackagePrices(legacy));
  for (const code of new Set(packageCodes.filter(isIakPackageCode))) {
    try {
      const pkg = await fetchIakPackage(code);
      if (pkg && pkg.price > 0) prices[code] = pkg.price;
    } catch {
      // Keep the stored price when IAK's live price cannot be read.
    }
  }
  const firsty = [...new Set(packageCodes.filter((code) => isFirstyPackageCode(code)))];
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
  if (provider === "esimaccess") {
    return { ...(await fetchEsimAccessBalanceServer()), provider };
  }
  if (provider === "iak") {
    const { balanceIdr } = await fetchIakBalance();
    return {
      provider,
      balanceUnits: iakUnitsFromIdr(balanceIdr),
      usd: balanceIdr / RESELLER_CONFIG.usdToIdr,
      idrReference: balanceIdr,
      fxRateIdr: RESELLER_CONFIG.usdToIdr,
      fetchedAt: new Date().toISOString(),
    };
  }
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
