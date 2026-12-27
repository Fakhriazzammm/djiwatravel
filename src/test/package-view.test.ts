import { describe, expect, it } from "vitest";

import {
  isDailyPlanName,
  toViewPackage,
  toViewPackages,
  validityLabelFor,
} from "@/lib/package-view";
import type { ResellerCatalogPackage } from "@/lib/esim-access-catalog";

const full = {
  provider: "esimaccess",
  packageCode: "JC063",
  slug: "JP_1_7",
  name: "Japan 1GB 7Days",
  locationCodes: ["JP"],
  volumeBytes: 1073741824,
  durationDays: 7,
  providerPriceUnits: 7000,
  sellingPrice: {
    providerCostIdr: 11900,
    markupIdr: 2975,
    sellingPriceIdr: 15000,
    currency: "IDR",
    configSnapshot: { markupPercent: 25, fixedMarkupIdr: 0, usdToIdr: 17000, roundingIdr: 1000 },
  },
  supportsTopUp: true,
  providerSnapshot: { packageCode: "JC063", price: 7000 },
} as unknown as ResellerCatalogPackage;

// The cost basis must never reach the browser: it leaked margins into the page source and
// bloated the SSR payload.
describe("toViewPackage", () => {
  it("keeps only the fields a card needs", () => {
    expect(toViewPackage(full)).toEqual({
      packageCode: "JC063",
      name: "Japan 1GB 7Days",
      locationCodes: ["JP"],
      volumeBytes: 1073741824,
      unlimited: false,
      durationDays: 7,
      priceIdr: 15000,
      // Sellability is a server decision; only the resulting boolean crosses over.
      sellable: true,
      preorderAvailable: false,
    });
  });

  it("drops the cost basis, markup snapshot and provider payload", () => {
    const serialised = JSON.stringify(toViewPackage(full));
    for (const secret of [
      "providerCostIdr",
      "markupIdr",
      "providerCost",
      "configSnapshot",
      "usdToIdr",
      "markupPercent",
      "providerSnapshot",
      "providerPriceUnits",
    ]) {
      expect(serialised).not.toContain(secret);
    }
  });

  it("flags unlimited packages", () => {
    const unlimited = { ...full, unlimited: true } as ResellerCatalogPackage;
    expect(toViewPackage(unlimited).unlimited).toBe(true);
  });

  it("maps a whole list", () => {
    expect(toViewPackages([full, full])).toHaveLength(2);
  });
});

// "Bonus aktif 365 hari" on a per-day plan reads as a year of daily data; the label must say what
// the customer actually gets instead (a renewing daily quota with an expiry date).
describe("validityLabelFor", () => {
  it("describes a per-day plan by the days we fund, not as bonus days or a year of quota", () => {
    const label = validityLabelFor({ name: "Jepang 1 GB per hari", durationDays: 365 });
    expect(label).toBe("Kuota harian · 7 hari");
    expect(label).not.toContain("Bonus");
    expect(label).not.toContain("365");
  });

  it("names the funded total when the allowance is known", () => {
    const label = validityLabelFor({
      name: "Jepang 1 GB per hari",
      durationDays: 365,
      volumeBytes: 1024 ** 3,
    });
    expect(label).toBe("Kuota harian · 7 hari · total 7 GB");
  });

  it("keeps the bonus wording for a one-off plan with long validity", () => {
    expect(validityLabelFor({ name: "Jepang 10 GB", durationDays: 365 })).toBe(
      "🎁 Bonus aktif 365 hari",
    );
    expect(validityLabelFor({ name: "Jepang 10 GB", durationDays: 30 })).toBe("30 hari");
  });

  it("recognises the provider's per-day naming in every language it ships", () => {
    for (const name of [
      "Japan 1GB/Day",
      "Japan 1GB per day",
      "Jepang 1 GB per hari",
      "Japan Daily 2GB",
      "Japan harian 3GB",
    ]) {
      expect(isDailyPlanName(name)).toBe(true);
    }
    for (const name of ["Japan 1GB 7Days", "Jepang 3 GB", "Asia 10 GB"]) {
      expect(isDailyPlanName(name)).toBe(false);
    }
  });
});
