import { createServerFn } from "@tanstack/react-start";
import { RESELLER_CONFIG } from "./reseller-config";
import {
  fetchEsimAccessBalanceServer,
  fetchEsimAccessPackagePrices,
  esimAccessQuerySchema,
  queryEsimAccessPackages,
  type ProviderBalance,
} from "./esim-access";
import {
  TRIPO_UNITS_PER_CENT,
  fetchTripoBalance,
  fetchTripoPackage,
  fetchTripoPackages,
  type TripoEsim,
  type TripoPackage,
} from "./triposim";
import {
  fetchIakBalance,
  fetchIakPackage,
  fetchIakPackages,
  isIakPackageCode,
  iakUnitsFromIdr,
  isRealIccid,
  type IakOrder,
} from "./iak";
import { READY_TO_INSTALL } from "./esim-profile-state";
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

/**
 * Provider boundary. `ESIM_PROVIDER` only chooses what the catalogue lists for NEW sales; every
 * existing order keeps the provider that sold it, which is derived from the package code stored on
 * the order (TripoSIM ids are UUIDs, eSIM Access codes never are). Old eSIMs, old preorders and
 * old retail URLs therefore keep working after the switch.
 */
export type EsimProviderName = "esimaccess" | "triposim" | "iak" | "firsty";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PROVIDER_NAMES: readonly EsimProviderName[] = ["esimaccess", "triposim", "iak", "firsty"];

export function activeEsimProvider(): EsimProviderName {
  const configured = process.env["ESIM_PROVIDER"]?.trim().toLowerCase() ?? "";
  return (PROVIDER_NAMES as readonly string[]).includes(configured)
    ? (configured as EsimProviderName)
    : "esimaccess";
}

export function providerForPackageCode(packageCode: string): EsimProviderName {
  if (isIakPackageCode(packageCode)) return "iak";
  if (isFirstyPackageCode(packageCode)) return "firsty";
  return UUID_RE.test(packageCode.trim()) ? "triposim" : "esimaccess";
}

export const PROVIDER_LABEL: Record<EsimProviderName, string> = {
  esimaccess: "eSIM Access",
  triposim: "TripoSIM",
  iak: "IAK",
  firsty: "Firsty",
};

const BYTES_PER_MB = 1024 * 1024;
const UNLIMITED_BYTES = 999 * 1024 ** 3;

function cleanTripoName(name: string | undefined, fallback: string) {
  return (
    (name ?? "")
      .replace(/\s*\((?:non)?hkip\)/gi, "")
      .replace(/\s+/g, " ")
      .trim() || fallback
  );
}

function tripoCountries(pkg: TripoPackage): string[] {
  const covered = (pkg.countries_covered ?? [])
    .map((entry) => (typeof entry === "string" ? entry : (entry.country_code ?? entry.code ?? "")))
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean);
  if (covered.length > 0) return [...new Set(covered)];
  return pkg.country_code ? [pkg.country_code.trim().toUpperCase()] : [];
}

/** Maps a TripoSIM package into the catalogue shape the app already normalizes and prices. */
export function tripoPackageToProviderPackage(pkg: TripoPackage) {
  const countries = tripoCountries(pkg);
  const unlimited = pkg.is_unlimited === true || /unlimited/i.test(pkg.name ?? "");
  const dataMb = Number(pkg.data_mb ?? 0);
  return {
    packageCode: pkg.id,
    slug: pkg.id,
    name: cleanTripoName(pkg.name, pkg.id),
    location: countries.join(","),
    volume: unlimited ? UNLIMITED_BYTES : Math.round(dataMb * BYTES_PER_MB),
    duration: Number(pkg.validity_days ?? 0),
    // Cents to the app's 1/10,000 USD provider units.
    price: Math.round(Number(pkg.price ?? 0) * TRIPO_UNITS_PER_CENT),
    speed: pkg.has_5g ? "4G/5G" : "4G",
    supportTopUpType: pkg.supports_topup ? 2 : 1,
    ...(unlimited ? { unlimited: true } : {}),
    provider: "triposim" as const,
    fupDailyMb: pkg.fup_daily_mb ?? null,
    fupThrottleKbps: pkg.fup_throttle_kbps ?? null,
    supportsHotspot: pkg.supports_hotspot ?? null,
    carrier: pkg.carrier_name ?? null,
  };
}

/**
 * The partner feed holds several near-identical listings per plan (same country, data and
 * validity, different routing). Keep the cheapest of each so customers see one clean option.
 */
export function dedupeTripoPackages(packages: readonly TripoPackage[]): TripoPackage[] {
  const best = new Map<string, TripoPackage>();
  for (const pkg of packages) {
    const price = Number(pkg.price ?? 0);
    if (!pkg.id || !Number.isFinite(price) || price <= 0) continue;
    const key = [
      tripoCountries(pkg).sort().join(","),
      pkg.data_mb ?? "u",
      pkg.validity_days ?? 0,
      pkg.is_unlimited ? "u" : "m",
      pkg.fup_daily_mb ?? "",
      pkg.fup_throttle_kbps ?? "",
      /fup/i.test(pkg.name ?? "") ? "fup" : "",
      /\/\s*day|daily/i.test(pkg.name ?? "") ? "daily" : "",
    ].join("|");
    const current = best.get(key);
    if (!current || price < Number(current.price)) best.set(key, pkg);
  }
  return [...best.values()];
}

async function loadTripoPackageList(query: {
  locationCode?: string | undefined;
  packageCode?: string | undefined;
}) {
  if (query.packageCode) {
    const pkg = await fetchTripoPackage(query.packageCode);
    return pkg ? [pkg] : [];
  }
  const list = await fetchTripoPackages(query.locationCode ? { country: query.locationCode } : {});
  return dedupeTripoPackages(list);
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
 * One catalogue query for the active provider, answered in the eSIM Access list shape so the
 * existing normalization, price rules and caches stay untouched.
 */
export const queryProviderPackages = createServerFn({ method: "POST" })
  .validator(esimAccessQuerySchema)
  .handler(async ({ data }) => {
    const owner = data.packageCode !== undefined ? providerForPackageCode(data.packageCode) : null;
    if (owner === "iak" || (owner === null && activeEsimProvider() === "iak")) {
      const list = data.packageCode
        ? [await fetchIakPackage(data.packageCode)].filter((pkg) => pkg !== null)
        : await fetchIakPackages(data.locationCode ? { country: data.locationCode } : {});
      // A product IAK still lists but cannot deliver is closed through the shared `available`
      // gate, so the catalogue, checkout and recommendations all stop offering it.
      const { blockedIakPackageCodes } = await import("./iak-product-health.server");
      const blocked = await blockedIakPackageCodes();
      return {
        obj: {
          packageList: list.map((pkg) =>
            blocked.has(pkg.packageCode) ? { ...pkg, available: false } : pkg,
          ),
        },
      };
    }
    if (owner === "firsty" || (owner === null && activeEsimProvider() === "firsty")) {
      const list = await loadFirstyPackageList(data);
      return { obj: { packageList: list } };
    }
    const wantsTripo =
      activeEsimProvider() === "triposim" ||
      (data.packageCode !== undefined && providerForPackageCode(data.packageCode) === "triposim");
    if (!wantsTripo) return queryEsimAccessPackages({ data });
    const list = await loadTripoPackageList(data);
    return { obj: { packageList: list.map(tripoPackageToProviderPackage) } };
  });

/** Live provider price in 1/10,000 USD units per package code, routed by each code's provider. */
export async function fetchProviderPriceUnits(
  packageCodes: string[],
): Promise<Record<string, number>> {
  const codes = [...new Set(packageCodes.filter(Boolean))];
  const prices: Record<string, number> = {};
  const legacy = codes.filter((code) => providerForPackageCode(code) === "esimaccess");
  if (legacy.length > 0) Object.assign(prices, await fetchEsimAccessPackagePrices(legacy));
  for (const code of codes.filter((value) => providerForPackageCode(value) === "iak")) {
    try {
      const pkg = await fetchIakPackage(code);
      if (pkg && pkg.price > 0) prices[code] = pkg.price;
    } catch {
      // Keep the stored price when IAK's live price cannot be read.
    }
  }
  for (const code of codes.filter((value) => providerForPackageCode(value) === "triposim")) {
    try {
      const pkg = await fetchTripoPackage(code);
      const price = Number(pkg?.price);
      if (Number.isFinite(price) && price > 0)
        prices[code] = Math.round(price * TRIPO_UNITS_PER_CENT);
    } catch {
      // An unreadable live price keeps the stored one, same as the eSIM Access path.
    }
  }
  const firsty = codes.filter((value) => providerForPackageCode(value) === "firsty");
  if (firsty.length > 0) {
    try {
      const priceList = await fetchFirstyPriceList();
      for (const code of firsty) {
        const plan = await fetchFirstyPlan(firstyPlanReference(code));
        const pkg = plan ? firstyPlanToProviderPackage(plan, priceList) : null;
        if (pkg && pkg.price > 0) prices[code] = pkg.price;
      }
    } catch {
      // An unreadable rate card keeps the stored price, same as the other providers.
    }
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
  if (provider === "firsty") {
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
  const { balanceCents } = await fetchTripoBalance();
  const usd = balanceCents / 100;
  return {
    provider,
    balanceUnits: balanceCents * TRIPO_UNITS_PER_CENT,
    usd,
    idrReference: Math.round(usd * RESELLER_CONFIG.usdToIdr),
    fxRateIdr: RESELLER_CONFIG.usdToIdr,
    fetchedAt: new Date().toISOString(),
  };
}

const TRIPO_STATUS_TO_PROFILE: Record<string, string> = {
  ready: READY_TO_INSTALL,
  installed: "ENABLED",
  active: "IN_USE",
  depleted: "USED_UP",
  expired: "USED_EXPIRED",
  suspended: "SUSPENDED",
};

/** A TripoSIM eSIM as the profile record shape the provisioning sync already understands. */
export function tripoEsimToProfileRecord(esim: TripoEsim): Record<string, unknown> {
  const totalMb = Number(esim.data_total_mb);
  const usedMb = Number(esim.data_used_mb);
  const toBytes = (mb: number) => Math.round(mb * BYTES_PER_MB);
  return {
    iccid: esim.iccid,
    ...(esim.qrcode ? { qrCode: esim.qrcode, ac: esim.qrcode } : {}),
    ...(esim.smdp_address ? { smdpAddress: esim.smdp_address } : {}),
    ...(esim.activation_code ? { activationCode: esim.qrcode ?? esim.activation_code } : {}),
    esimStatus: TRIPO_STATUS_TO_PROFILE[String(esim.status ?? "").toLowerCase()] ?? "UNKNOWN",
    ...(esim.expires_at ? { expiredTime: esim.expires_at } : {}),
    ...(esim.activated_at ? { activatedTime: esim.activated_at } : {}),
    ...(Number.isFinite(totalMb) && totalMb > 0 ? { totalVolume: toBytes(totalMb) } : {}),
    ...(Number.isFinite(usedMb) ? { orderUsage: toBytes(usedMb) } : {}),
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
