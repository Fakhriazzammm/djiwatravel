/**
 * Picks the two packages the Home card offers after a customer taps a destination: "Terlaris"
 * (best seller) and "Best Deal" (lowest price per day). Pure so the server reader, the Admin
 * preview and the tests all apply one rule.
 *
 * Order of precedence per slot: an Admin pin (if it is still in the live catalogue and sellable),
 * then the automatic pick. The two slots never return the same package.
 */

import type { PackageHighlight } from "./home-esim-config";
import { CURATED_TAGS, packageOfSize } from "./package-tags";
import { bestValuePackage, pricePerDay } from "./package-picker";
import type { ViewPackage } from "./package-view";

export type QuickPackageTag = "best_seller" | "best_deal";
export type QuickPackagePick = { tag: QuickPackageTag; pkg: ViewPackage; pinned: boolean };

/** Paid orders per package code over the sales window (server-derived, never browser-supplied). */
export type PackageSales = Readonly<Record<string, number>>;

const sellable = (packages: readonly ViewPackage[]) => packages.filter((pkg) => pkg.sellable);

function byCode(packages: readonly ViewPackage[], code?: string) {
  return code ? packages.find((pkg) => pkg.packageCode === code) : undefined;
}

/**
 * Automatic best seller: the sellable package with the most paid orders. With no sales yet, the
 * mid-range package (closest to a 12-day trip, the middle of the 8-15 day range) is the safest default for a first-time buyer.
 */
export function automaticBestSeller(
  packages: readonly ViewPackage[],
  sales: PackageSales,
  exclude?: string,
): ViewPackage | undefined {
  const pool = sellable(packages).filter((pkg) => pkg.packageCode !== exclude);
  const sold = pool
    .filter((pkg) => (sales[pkg.packageCode] ?? 0) > 0)
    .sort(
      (a, b) =>
        (sales[b.packageCode] ?? 0) - (sales[a.packageCode] ?? 0) ||
        pricePerDay(a) - pricePerDay(b) ||
        a.priceIdr - b.priceIdr,
    )[0];
  if (sold) return sold;
  const distance = (pkg: ViewPackage) => Math.abs(pkg.durationDays - 12);
  return [...pool].sort((a, b) => distance(a) - distance(b) || a.priceIdr - b.priceIdr)[0];
}

export function pickQuickPackages(
  packages: readonly ViewPackage[],
  sales: PackageSales = {},
  pin: PackageHighlight = {},
): QuickPackagePick[] {
  const live = sellable(packages);
  const pinnedDeal = byCode(live, pin.bestDealPackageCode);
  const pinnedSeller = byCode(live, pin.bestSellerPackageCode);
  const bestDealExcluding = (exclude?: ViewPackage) =>
    bestValuePackage(live.filter((pkg) => pkg !== exclude));

  let seller: ViewPackage | undefined;
  let deal: ViewPackage | undefined;
  if (pinnedSeller || pinnedDeal) {
    // A pin always wins; the other slot is filled automatically around it.
    seller = pinnedSeller ?? automaticBestSeller(live, sales, pinnedDeal?.packageCode);
    deal = pinnedDeal ?? bestDealExcluding(seller);
  } else {
    // The shop's two curated sizes win (10 GB = Terlaris, 20 GB = Favorit) so the Home card names
    // the same packages as the destination page badges. Sales and value only fill in when this
    // destination does not sell those sizes.
    const curatedSeller = packageOfSize(live, CURATED_TAGS.best_seller);
    deal = packageOfSize(
      live.filter((pkg) => pkg !== curatedSeller),
      CURATED_TAGS.best_deal,
    );
    seller = curatedSeller;
    if (!seller || !deal) {
      if (seller) {
        deal ??= bestDealExcluding(seller);
      } else if (deal) {
        seller = automaticBestSeller(live, sales, deal.packageCode);
      } else if (live.some((pkg) => (sales[pkg.packageCode] ?? 0) > 0)) {
        // Real sales decide Terlaris first; the second slot is the best value among the rest.
        seller = automaticBestSeller(live, sales);
        deal = bestDealExcluding(seller);
      } else {
        // No sales yet: lead with value, then a mid-range default for the first slot.
        deal = bestDealExcluding();
        seller = automaticBestSeller(live, sales, deal?.packageCode);
      }
    }
  }

  const picks: QuickPackagePick[] = [];
  if (seller) picks.push({ tag: "best_seller", pkg: seller, pinned: seller === pinnedSeller });
  if (deal && deal !== seller) {
    picks.push({ tag: "best_deal", pkg: deal, pinned: deal === pinnedDeal });
  }
  return picks;
}

const DURATION_BUCKETS = [3, 7, 15, 30, 60] as const;
const GB = 1024 ** 3;

/**
 * A short spread of other options (one per trip length: up to 3, 7, 15, 30 and 60 days) so the
 * quick sheet is more than two cards. Each bucket takes the cheapest package that still gives a
 * useful allowance (1 GB or unlimited), falling back to the cheapest. In stock first; pre-order
 * packages fill a bucket only when nothing in it is in stock. Because it reads the destination's
 * own catalogue, every country gets its own set.
 */
export function pickMorePackages(
  packages: readonly ViewPackage[],
  exclude: ReadonlySet<string>,
): ViewPackage[] {
  const open = packages.filter(
    (pkg) => (pkg.sellable || pkg.preorderAvailable) && !exclude.has(pkg.packageCode),
  );
  const out: ViewPackage[] = [];
  let previous = 0;
  for (const max of DURATION_BUCKETS) {
    const bucket = open.filter((pkg) => pkg.durationDays > previous && pkg.durationDays <= max);
    previous = max;
    const stocked = bucket.filter((pkg) => pkg.sellable);
    const pool = stocked.length > 0 ? stocked : bucket;
    const useful = pool.filter((pkg) => pkg.volumeBytes >= GB || pkg.volumeBytes <= 0);
    const best = [...(useful.length > 0 ? useful : pool)].sort(
      (a, b) => a.priceIdr - b.priceIdr,
    )[0];
    if (best) out.push(best);
  }
  return out;
}

/**
 * Destination-page "Pilihan tercepat": the Home picks (Terlaris, Best Deal, honouring Admin pins)
 * plus an automatic "Hemat" (cheapest sellable package that is not already a pick). Shown in
 * ascending price order so the row reads left to right as "less to more".
 */
export type FastPickTag = QuickPackageTag | "cheapest";
export type FastPick = { tag: FastPickTag; pkg: ViewPackage; pinned: boolean };

export function pickFastPackages(
  packages: readonly ViewPackage[],
  sales: PackageSales = {},
  pin: PackageHighlight = {},
): FastPick[] {
  const picks: FastPick[] = pickQuickPackages(packages, sales, pin);
  const taken = new Set(picks.map((pick) => pick.pkg.packageCode));
  const cheapest = sellable(packages)
    .filter((pkg) => !taken.has(pkg.packageCode))
    .sort((a, b) => a.priceIdr - b.priceIdr || b.volumeBytes - a.volumeBytes)[0];
  if (cheapest) picks.push({ tag: "cheapest", pkg: cheapest, pinned: false });
  return picks.sort((a, b) => a.pkg.priceIdr - b.pkg.priceIdr);
}

/**
 * Packages a country's quick-buy may offer. Only packages that cover that one country count; a
 * multi-country bundle (Global, Asia…) is used only when the country has none, so one bundle never
 * becomes the "Best Deal" for every destination. Regional destinations keep their bundles.
 */
export function countryScopedPackages<T extends { locationCodes: readonly string[] }>(
  packages: readonly T[],
  destinationCode: string,
  region: string,
): T[] {
  if (region === "Regional") return [...packages];
  const code = destinationCode.trim().toUpperCase();
  const only = packages.filter(
    (pkg) => pkg.locationCodes.length === 1 && pkg.locationCodes[0]?.trim().toUpperCase() === code,
  );
  return only.length > 0 ? only : [...packages];
}
