import { describe, expect, it } from "vitest";
import {
  clampSellPrice,
  defaultSellPrice,
  quoteWholesale,
  resellerTier,
  slugify,
  validSlug,
} from "@/lib/reseller-wholesale";

describe("reseller wholesale", () => {
  it("prices tiers from provider cost", () => {
    const retail = 200_000;
    expect(
      quoteWholesale({ providerCostIdr: 100_000, retailIdr: retail, tier: "awal" })?.wholesaleIdr,
    ).toBe(135_000);
    expect(
      quoteWholesale({ providerCostIdr: 100_000, retailIdr: retail, tier: "menengah" })
        ?.wholesaleIdr,
    ).toBe(130_000);
    expect(
      quoteWholesale({ providerCostIdr: 100_000, retailIdr: retail, tier: "tinggi" })?.wholesaleIdr,
    ).toBe(125_000);
  });

  it("never goes above our retail", () => {
    const q = quoteWholesale({ providerCostIdr: 100_000, retailIdr: 125_000, tier: "awal" });
    expect(q?.wholesaleIdr).toBe(125_000);
    expect(q!.minSellIdr).toBeGreaterThanOrEqual(q!.wholesaleIdr);
  });

  it("refuses a package whose retail is under the hard floor", () => {
    expect(
      quoteWholesale({ providerCostIdr: 100_000, retailIdr: 119_000, tier: "tinggi" }),
    ).toBeNull();
    expect(quoteWholesale({ providerCostIdr: 0, retailIdr: 10_000, tier: "awal" })).toBeNull();
  });

  it("enforces the minimum rupiah margin on cheap packages", () => {
    const q = quoteWholesale({ providerCostIdr: 10_000, retailIdr: 20_000, tier: "tinggi" });
    expect(q!.wholesaleIdr - 10_000).toBeGreaterThanOrEqual(5_000);
  });

  it("keeps sell price within limits", () => {
    const q = quoteWholesale({ providerCostIdr: 100_000, retailIdr: 150_000, tier: "awal" })!;
    expect(clampSellPrice(q, 1)).toBe(q.minSellIdr);
    expect(clampSellPrice(q, 9_999_999)).toBe(q.maxSellIdr);
    expect(defaultSellPrice(q, 15)).toBeGreaterThanOrEqual(q.wholesaleIdr);
  });

  it("selects tier by 30-day volume", () => {
    expect(resellerTier(0)).toBe("awal");
    expect(resellerTier(20)).toBe("menengah");
    expect(resellerTier(100)).toBe("tinggi");
  });

  it("validates slugs", () => {
    expect(slugify("Toko eSIM Rina!")).toBe("toko-esim-rina");
    expect(validSlug("rina-esim")).toBe(true);
    expect(validSlug("admin")).toBe(false);
    expect(validSlug("-x-")).toBe(false);
    expect(validSlug("a")).toBe(false);
  });
});
