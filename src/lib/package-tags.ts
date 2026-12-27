import { isDailyPlanName } from "./daily-plan-cap";
import { packageDisplayedGb } from "./package-copy";
import type { ViewPackage } from "./package-view";

export type RowTag = "best_seller" | "best_deal" | "cheapest" | "biggest";

/**
 * Labels and colours for the badges, shared by every surface that shows them (the destination list
 * and the package sheet) so the two can never drift into different names.
 */
export const TAG_BADGE: Record<RowTag, { label: string; className: string }> = {
  best_seller: { label: "🔥 Terlaris", className: "bg-brand-red text-white" },
  best_deal: { label: "⭐ Favorit", className: "bg-emerald-100 text-emerald-700" },
  cheapest: { label: "💸 Harga termurah", className: "bg-sky-100 text-sky-700" },
  biggest: { label: "🚀 Kuota terbesar", className: "bg-violet-100 text-violet-700" },
};

/**
 * The two badges the shop picks on purpose ("Terlaris" and "Favorit"), expressed as data sizes
 * instead of package codes so the pick follows the catalogue: every destination that sells a 10 GB
 * package highlights that one, and its 20 GB package carries the second badge.
 *
 * These are merchandising choices, not measurements — which is why they live here in one place
 * instead of being derived from sales. The two badges that *are* measurements (Termurah, Kuota
 * terbesar) stay computed from the rows, and are dropped rather than moved onto a wrong package when
 * a curated pick already took the row they belong to.
 */
export const CURATED_TAGS = { best_seller: 10, best_deal: 20 } as const;

/** Cheapest package of exactly `gb` GB, ignoring "per day" plans (their size is one day's quota). */
export function packageOfSize(rows: readonly ViewPackage[], gb: number): ViewPackage | undefined {
  return rows
    .filter(
      (pkg) =>
        !pkg.unlimited &&
        pkg.volumeBytes > 0 &&
        !isDailyPlanName(pkg.name) &&
        packageDisplayedGb(pkg.volumeBytes) === gb,
    )
    .reduce<ViewPackage | undefined>(
      (cheapest, pkg) => (!cheapest || pkg.priceIdr < cheapest.priceIdr ? pkg : cheapest),
      undefined,
    );
}

/**
 * Badges for the rows on screen. Terlaris and Favorit are the shop's two curated picks (see
 * `CURATED_TAGS`); Termurah is the lowest price and Kuota terbesar the most data, both measured from
 * the rows themselves. One badge per row, and a measured badge is never moved onto a package the
 * claim would be false for. Needs at least three rows to say anything.
 */
export function rowTags(
  rows: readonly ViewPackage[],
  bestSellerCode: string | undefined,
): Map<string, RowTag> {
  const tags = new Map<string, RowTag>();
  if (rows.length < 3) return tags;
  const give = (tag: RowTag, pick: ViewPackage | undefined) => {
    if (pick && !tags.has(pick.packageCode)) tags.set(pick.packageCode, tag);
  };
  const buyable = rows.filter((pkg) => pkg.sellable);
  const finite = buyable.filter((pkg) => !pkg.unlimited && pkg.volumeBytes > 0);

  // Curated first, so the measured badges below can never take those rows away from them.
  give(
    "best_seller",
    packageOfSize(finite, CURATED_TAGS.best_seller) ??
      buyable.find((pkg) => pkg.packageCode === bestSellerCode),
  );
  give(
    "best_deal",
    packageOfSize(finite, CURATED_TAGS.best_deal) ??
      finite.reduce<ViewPackage | undefined>(
        (top, pkg) =>
          !top || pkg.priceIdr / pkg.volumeBytes < top.priceIdr / top.volumeBytes ? pkg : top,
        undefined,
      ),
  );

  // Measured badges keep their true holder: the cheapest row overall and the biggest row overall.
  // If that row is already described by a curated badge it is skipped, never reassigned to a
  // package the label would be a lie about.
  give(
    "cheapest",
    buyable.reduce<ViewPackage | undefined>(
      (top, pkg) => (!top || pkg.priceIdr < top.priceIdr ? pkg : top),
      undefined,
    ),
  );
  give(
    "biggest",
    finite.reduce<ViewPackage | undefined>(
      (top, pkg) => (!top || pkg.volumeBytes > top.volumeBytes ? pkg : top),
      undefined,
    ),
  );
  return tags;
}
