import { isUnlimitedPlan, isUnlimitedVolume } from "./data-allowance";

export type ProviderOffer = {
  packageCode: string;
  name?: string;
  location?: string;
  locationCode?: string;
  volume?: number;
  duration?: number;
  price?: number;
  available?: boolean;
};

const providerOf = (code: string) => /^(iak|firsty):/.exec(code)?.[1] ?? "esimaccess";

/** Firsty sells "10 GB" as 10,000 MB (9.77 GiB): within 3% of a whole number counts as that. */
function quotaGb(bytes: number) {
  const gb = bytes / 1024 ** 3;
  const whole = Math.round(gb);
  return whole > 0 && Math.abs(gb - whole) / whole < 0.03 ? whole : Math.round(gb * 10) / 10;
}

/** What the customer gets: same countries, quota, validity and allowance kind. */
function offerKey(pkg: ProviderOffer) {
  const countries = (pkg.location ?? pkg.locationCode ?? "")
    .split(",")
    .map((code) => code.trim().toUpperCase())
    .filter(Boolean)
    .sort()
    .join(",");
  const name = pkg.name ?? "";
  const unlimited = isUnlimitedPlan({ name }) || isUnlimitedVolume(pkg.volume);
  const daily = /\/\s*(day|hari)|daily|per hari|fup/i.test(name);
  return [
    countries,
    unlimited ? "unlimited" : quotaGb(pkg.volume ?? 0),
    pkg.duration ?? 0,
    daily ? "daily" : "total",
  ].join("|");
}

const sellable = (pkg: ProviderOffer) => (pkg.price ?? 0) > 0 && pkg.available !== false;

/**
 * Drops an offer only when another provider sells the identical one for less (first listed wins a
 * tie). Offers that differ in anything the customer gets are all kept.
 */
export function cheapestOffers<T extends ProviderOffer>(offers: readonly T[]): T[] {
  const best = new Map<string, { price: number; provider: string }>();
  for (const pkg of offers.filter(sellable)) {
    const key = offerKey(pkg);
    const current = best.get(key);
    if (!current || pkg.price! < current.price)
      best.set(key, { price: pkg.price!, provider: providerOf(pkg.packageCode) });
  }
  return offers.filter(
    (pkg) => sellable(pkg) && best.get(offerKey(pkg))!.provider === providerOf(pkg.packageCode),
  );
}
