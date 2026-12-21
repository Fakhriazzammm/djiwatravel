import type { ViewPackage } from "./package-view";

export type RowTag = "best_seller" | "best_deal" | "cheapest" | "biggest";

const GB = 1024 ** 3;

/**
 * Badges for the rows on screen, from the rows themselves: Terlaris is the package the shop really
 * sells most (when it is in the list), Best Deal the lowest price per GB, Termurah the lowest price,
 * Kuota Terbesar the most data. Each badge goes to a different row, so they spread over the list
 * instead of piling on the first one. Needs at least three rows to say anything.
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
  const seller = buyable.find((pkg) => pkg.packageCode === bestSellerCode);
  give("best_seller", seller);
  const finite = buyable.filter((pkg) => !pkg.unlimited && pkg.volumeBytes > 0);
  const best = (list: readonly ViewPackage[], score: (pkg: ViewPackage) => number) =>
    list
      .filter((pkg) => !tags.has(pkg.packageCode))
      .reduce<ViewPackage | undefined>(
        (top, pkg) => (!top || score(pkg) < score(top) ? pkg : top),
        undefined,
      );
  give(
    "best_deal",
    best(finite, (pkg) => pkg.priceIdr / (pkg.volumeBytes / GB)),
  );
  give(
    "cheapest",
    best(buyable, (pkg) => pkg.priceIdr),
  );
  give(
    "biggest",
    best(finite, (pkg) => -pkg.volumeBytes),
  );
  return tags;
}
