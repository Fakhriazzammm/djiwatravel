import { describe, expect, it } from "vitest";

import { CURATED_TAGS, rowTags } from "@/lib/package-tags";
import type { ViewPackage } from "@/lib/package-view";

const GIB = 1024 ** 3;
/** Providers sell "10 GB" as 10_485_760_000 bytes (9.77 GiB), so the label rule must cope with it. */
const solvedGb = (gb: number) => Math.round(gb * GIB * 1.024);

const pkg = (gb: number, price: number, name = `Jepang ${gb} GB`): ViewPackage => ({
  packageCode: `jp-${gb}`,
  name,
  locationCodes: ["JP"],
  volumeBytes: solvedGb(gb),
  unlimited: false,
  durationDays: 365,
  priceIdr: price,
  sellable: true,
});

/**
 * Terlaris and Favorit are merchandising picks that the shop wants on the 10 GB and 20 GB packages.
 * The two measured badges (Harga termurah, Kuota terbesar) must stay true, and must never be moved
 * onto a package the claim would be a lie about just because the true holder is already highlighted.
 */
describe("destination row badges", () => {
  const list = [
    pkg(3, 104_000),
    pkg(5, 145_000),
    pkg(10, 247_000),
    pkg(20, 452_000),
    pkg(49, 1_067_000),
  ];

  it("puts Terlaris on the 10 GB package and Favorit on the 20 GB package", () => {
    const tags = rowTags(list, undefined);
    expect(tags.get("jp-10")).toBe("best_seller");
    expect(tags.get("jp-20")).toBe("best_deal");
    expect(CURATED_TAGS).toEqual({ best_seller: 10, best_deal: 20 });
  });

  it("keeps the measured badges true and drops a claim whose row is already highlighted", () => {
    const tags = rowTags(list, undefined);
    // Cheapest price is the 3 GB package, which nothing else claims.
    expect(tags.get("jp-3")).toBe("cheapest");
    // The biggest package is 49 GB — it is still free, so it keeps its true badge.
    expect(tags.get("jp-49")).toBe("biggest");
    // No package carries two badges.
    expect(new Set([...tags.keys()]).size).toBe(tags.size);
  });

  it("does not put Kuota terbesar on a smaller package when the biggest one is curated", () => {
    const withBigTen = [pkg(3, 104_000), pkg(5, 145_000), pkg(10, 247_000), pkg(20, 452_000)];
    const tags = rowTags(withBigTen, undefined);
    // 10 GB is both the curated Terlaris and the biggest: it keeps Terlaris, and no other row is
    // told it has the most data.
    expect(tags.get("jp-10")).toBe("best_seller");
    expect([...tags.values()]).not.toContain("biggest");
  });

  it("falls back to the real best seller when the curated size is not sold here", () => {
    const small = [pkg(1, 63_000), pkg(2, 83_000), pkg(3, 104_000)];
    const tags = rowTags(small, "jp-2");
    expect(tags.get("jp-2")).toBe("best_seller");
  });

  it("ignores per-day plans when matching a size, since their volume is one day's quota", () => {
    const withDaily = [
      ...list,
      {
        ...pkg(10, 186_000, "Jepang 10 GB per hari"),
        packageCode: "jp-daily-10",
      },
    ];
    const tags = rowTags(withDaily, undefined);
    expect(tags.get("jp-10")).toBe("best_seller");
    expect(tags.has("jp-daily-10")).toBe(false);
  });

  it("says nothing at all for a list too short to compare", () => {
    expect(rowTags([pkg(10, 247_000)], undefined).size).toBe(0);
  });
});
