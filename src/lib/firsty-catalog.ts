import { localizedCountryName } from "./package-copy";
import { eurToProviderUnits, type FirstyPlan, type FirstyPriceList } from "./firsty";

/**
 * Turns a Firsty plan into the eSIM Access list shape the catalogue already normalizes, prices
 * and caches, so a Firsty plan flows through the existing storefront, recommendation and checkout
 * boundaries without a parallel pipeline.
 *
 * Firsty publishes no price per plan. Its billing rate card gives a price per GB per country and a
 * fixed cost per eSIM, so a plan's cost is its data volume times the rate of the country it covers
 * — plus the one-off eSIM order fee. A plan that covers several countries (regional, global) has
 * no single rate in the rate card; its cost is estimated from the mean of the covered countries'
 * rates and flagged `basis: "coverage-mean"` so the operator can see it is an estimate. The
 * monthly active-eSIM fee is not included: it depends on how long the customer keeps the eSIM.
 */

export const FIRSTY_PROVIDER = "firsty";
export const FIRSTY_ORDER_FEE_CODE = "esim.order";
export const FIRSTY_ACTIVE_FEE_CODE = "esim.recurring";
const FIRSTY_PACKAGE_PREFIX = "firsty:";
const MIB_PER_GIB = 1024;
const BYTES_PER_GIB = 1024 ** 3;

export function isFirstyPackageCode(packageCode: string): boolean {
  return packageCode.trim().startsWith(FIRSTY_PACKAGE_PREFIX);
}

export function firstyPackageCode(planReference: string): string {
  return `${FIRSTY_PACKAGE_PREFIX}${planReference.trim()}`;
}

export function firstyPlanReference(packageCode: string): string {
  return packageCode.trim().replace(/^firsty:/, "");
}

export type FirstyCostBasis = "country" | "coverage-mean";

export type FirstyPlanCost = {
  /** Total provider cost in EUR for one order of this plan. */
  eur: number;
  gb: number;
  eurPerGb: number;
  basis: FirstyCostBasis;
  coveredCountries: number;
  ratedCountries: number;
  orderFeeEur: number;
  /** Monthly fee Firsty charges per active eSIM, and the months of it this plan's validity covers. */
  activeFeeEur: number;
  activeFeeMonths: number;
};

export type FirstyProviderPackage = {
  provider: typeof FIRSTY_PROVIDER;
  packageCode: string;
  slug: string;
  name: string;
  location: string;
  locationCode: string;
  volume: number;
  duration: number;
  price: number;
  unlimited: false;
  supportTopUpType: 1;
  firsty: {
    planReference: string;
    regionName: string;
    recurring: boolean;
    cost: FirstyPlanCost;
  };
};

export function firstyPlanGb(plan: FirstyPlan): number {
  const count = Number(plan.allowance?.count);
  if (!Number.isFinite(count) || count <= 0) return 0;
  return plan.allowance.unit === "gb" ? count : count / MIB_PER_GIB;
}

export function firstyOrderFeeEur(priceList: FirstyPriceList): number {
  const fee = priceList.fixedCosts.find((cost) => cost.costTypeCode === FIRSTY_ORDER_FEE_CODE);
  const cents = Number(fee?.eurCents);
  return Number.isFinite(cents) && cents > 0 ? cents / 100 : 0;
}

export function firstyActiveFeeEur(priceList: FirstyPriceList): number {
  const fee = priceList.fixedCosts.find((cost) => cost.costTypeCode === FIRSTY_ACTIVE_FEE_CODE);
  const cents = Number(fee?.eurCents);
  return Number.isFinite(cents) && cents > 0 ? cents / 100 : 0;
}

/**
 * Months of the active-eSIM fee built into a plan's price. One: the fee is billed per month an
 * eSIM is in service, and a plan's validity (up to 365 days) is its expiry window, not how long it
 * stays in service. Raise it only against a real Firsty invoice.
 */
export const FIRSTY_ACTIVE_FEE_MONTHS = 1;

/**
 * A renewing plan (`recurring`, e.g. "3GB per day for 365 days") is billed by Firsty on the data
 * actually used, so it has no fixed cost. Its price assumes this many days of full use (daily
 * allowance plus throttle volume), which caps the loss if a customer burns it daily. The operator
 * can still override the selling price per package in Admin.
 */
export const FIRSTY_RECURRING_ASSUMED_DAYS = 7;

/**
 * Throttled data runs at ~0.5 Mbps, so it costs far less to carry than full-speed data: it is
 * priced at this share of the normal per-GB rate.
 */
export const FIRSTY_THROTTLE_WEIGHT = 0.15;

/** Data one renewal period can consume, in GB-equivalents: the allowance plus weighted throttled volume. */
function firstyPeriodGb(plan: FirstyPlan): number {
  const throttle = Number(plan.allowance?.throttle?.count);
  const extra = Number.isFinite(throttle) && throttle > 0 ? throttle : 0;
  const base = firstyPlanGb(plan);
  if (base <= 0) return 0;
  return (
    base + FIRSTY_THROTTLE_WEIGHT * (plan.allowance.unit === "gb" ? extra : extra / MIB_PER_GIB)
  );
}

function rateForCountry(priceList: FirstyPriceList, countryCode: string): number | null {
  const code = countryCode.trim().toUpperCase();
  if (!code) return null;
  const rate = priceList.dataUsageRates.find((entry) => entry.countryCode.toUpperCase() === code);
  const eurPerGb = Number(rate?.eurPerGb);
  return Number.isFinite(eurPerGb) && eurPerGb > 0 ? eurPerGb : null;
}

/**
 * A plan Firsty cannot be rated for has no usable cost, and the catalogue hides it rather than
 * showing an invented price. A renewing plan (`recurring`) is priced on
 * `FIRSTY_RECURRING_ASSUMED_DAYS` days of full use, since Firsty bills it by usage.
 */
export function firstyPlanCostEur(
  plan: FirstyPlan,
  priceList: FirstyPriceList,
): FirstyPlanCost | null {
  const gb = firstyPlanGb(plan);
  if (gb <= 0) return null;
  const billedGb = plan.recurring ? firstyPeriodGb(plan) * FIRSTY_RECURRING_ASSUMED_DAYS : gb;
  const covered = plan.coverage?.countryCodes ?? [];
  const rates = covered
    .map((code) => rateForCountry(priceList, code))
    .filter((rate): rate is number => rate !== null);
  if (rates.length === 0) return null;
  const single = covered.length === 1 && rates.length === 1;
  const eurPerGb = single ? rates[0]! : rates.reduce((sum, rate) => sum + rate, 0) / rates.length;
  const orderFeeEur = firstyOrderFeeEur(priceList);
  const activeFeeEur = firstyActiveFeeEur(priceList);
  const activeFeeMonths = FIRSTY_ACTIVE_FEE_MONTHS;
  return {
    eur: billedGb * eurPerGb + orderFeeEur + activeFeeEur * activeFeeMonths,
    gb,
    eurPerGb,
    basis: single ? "country" : "coverage-mean",
    coveredCountries: covered.length,
    ratedCountries: rates.length,
    orderFeeEur,
    activeFeeEur,
    activeFeeMonths,
  };
}

/** "Asia 10 GB" or "Jepang 1 GB": the place and quota, not Firsty's internal plan code ("ASIA 10GB TS NR"). */
export function firstyPlanDisplayName(plan: FirstyPlan, fallback: string): string {
  const codes = plan.coverage?.countryCodes ?? [];
  // A single country is named in Indonesian ("Jepang 1 GB"), never by Firsty's English name or code.
  const region =
    codes.length === 1
      ? localizedCountryName(codes[0]!, plan.coverage?.regionName?.trim() ?? "")
      : plan.coverage?.regionName?.trim();
  const gb = firstyPlanGb(plan);
  if (!region || !Number.isFinite(gb) || gb <= 0) return plan.name.trim() || fallback;
  // Firsty sells "10 GB" as 10,000 MB (9.77 GiB): name it by the nearest whole GB when within 3%.
  const whole = Math.round(gb);
  const quota =
    whole > 0 && Math.abs(gb - whole) / whole < 0.03
      ? String(whole)
      : gb.toFixed(1).replace(/\.0$/, "");
  if (plan.recurring !== true) return `${region} ${quota} GB`;
  // Renewing plan: the quota comes back every day; a throttle keeps it slowly usable after that.
  return `${region} ${quota} GB per hari${plan.allowance?.throttle ? " · lanjut lambat" : ""}`;
}

export function firstyPlanToProviderPackage(
  plan: FirstyPlan,
  priceList: FirstyPriceList,
): FirstyProviderPackage | null {
  const cost = firstyPlanCostEur(plan, priceList);
  if (!cost) return null;
  const reference = plan.planReference.trim();
  const countries = (plan.coverage?.countryCodes ?? [])
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean);
  return {
    provider: FIRSTY_PROVIDER,
    packageCode: firstyPackageCode(reference),
    slug: `firsty-${reference.toLowerCase()}`,
    name: firstyPlanDisplayName(plan, reference),
    location: countries.join(","),
    locationCode: countries.length === 1 ? countries[0]! : "",
    volume: Math.round(firstyPlanGb(plan) * BYTES_PER_GIB),
    duration: Number(plan.validity?.count) > 0 ? Number(plan.validity.count) : 0,
    price: eurToProviderUnits(cost.eur, priceList.eurToIdr),
    unlimited: false,
    // Firsty can add a package to an existing eSIM, but our top-up flow is not wired to it yet.
    supportTopUpType: 1,
    firsty: {
      planReference: reference,
      regionName: plan.coverage?.regionName ?? "",
      recurring: plan.recurring === true,
      cost,
    },
  };
}
