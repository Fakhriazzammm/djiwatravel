import type { ResellerCatalogPackage } from "@/lib/esim-access-catalog";

/**
 * The package shape allowed to cross into the browser.
 *
 * The full reseller record carries our cost basis (`providerCostIdr`, `markupIdr`, the FX and
 * markup snapshot, the raw provider payload). Serialising it into the SSR payload both leaked
 * margins into the page source and made a destination page ~680 KB, so only the fields needed to
 * draw a card travel to the client. Anything that needs the real record (order creation, the
 * checkout price check) resolves it server-side by package code.
 */
export type ViewPackage = {
  packageCode: string;
  name: string;
  locationCodes: string[];
  volumeBytes: number;
  unlimited: boolean;
  durationDays: number;
  priceIdr: number;
  /**
   * False when the provider balance cannot cover this package: shown as sold out, never sold.
   * A boolean keeps the balance and the cost basis on the server.
   */
  sellable: boolean;
  /** True only when a verified provider balance is below this package's buffered cost. */
  preorderAvailable?: boolean;
};

/** Anything that carries at least the display fields — the full record or a narrower pick. */
export type PackageDisplaySource = Pick<
  ResellerCatalogPackage,
  "packageCode" | "name" | "locationCodes" | "volumeBytes" | "durationDays" | "sellingPrice"
> & { unlimited?: boolean };

export function toViewPackage(
  pkg: PackageDisplaySource,
  sellable = true,
  preorderAvailable = false,
): ViewPackage {
  return {
    packageCode: pkg.packageCode,
    name: pkg.name,
    locationCodes: [...pkg.locationCodes],
    volumeBytes: pkg.volumeBytes,
    unlimited: pkg.unlimited === true,
    durationDays: pkg.durationDays,
    priceIdr: pkg.sellingPrice.sellingPriceIdr,
    sellable,
    preorderAvailable,
  };
}

/** `hidden` holds the package codes the balance cannot cover; everything else is sellable. */
export function toViewPackages(
  packages: PackageDisplaySource[],
  hidden?: ReadonlySet<string>,
  preorderable?: ReadonlySet<string>,
): ViewPackage[] {
  return packages.map((pkg) =>
    toViewPackage(pkg, !hidden?.has(pkg.packageCode), preorderable?.has(pkg.packageCode) ?? false),
  );
}

/** Long validity (6 months or more) is a perk Djiwa markets; short validity stays a plain duration. */
export function validityLabel(days: number): string {
  return days >= 180 ? `🎁 Bonus aktif ${days} hari` : `${days} hari`;
}

/**
 * A "per day" plan (Firsty's renewing plans: "Jepang 1 GB per hari") refills its allowance every
 * day, and its duration is the plan's *expiry window* — not a quota that lasts that long. The
 * storefront must never render it as "🎁 Bonus aktif 365 hari": that reads as a year of daily data
 * and is exactly the misunderstanding a customer complains about after paying.
 */
export function isDailyPlanName(name: string): boolean {
  return /\/\s*day|per\s*day|per\s*hari|harian|daily/i.test(name);
}

/**
 * Validity text for a whole package. A "per day" plan is described by what it actually is (a daily
 * quota with an expiry date), never by a day count that sounds like paid usage.
 */
export function validityLabelFor(pkg: { name: string; durationDays: number }): string {
  if (isDailyPlanName(pkg.name)) return `Kuota harian · berlaku hingga ${pkg.durationDays} hari`;
  return validityLabel(pkg.durationDays);
}
