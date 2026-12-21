import { describe, expect, it } from "vitest";
import { MAX_BATCH_PACKAGES, planBulkScopes } from "@/lib/price-rules";

describe("bulk pricing covers the whole catalogue", () => {
  it("allows a batch larger than the Firsty catalogue (select-all must not be refused)", () => {
    expect(MAX_BATCH_PACKAGES).toBeGreaterThanOrEqual(3000);
  });

  it("turns a fully selected country into one rule instead of one per package", () => {
    const catalogue = Array.from({ length: 1500 }, (_, index) => ({
      packageCode: `firsty:P${index}`,
      locationCodes: [index % 2 === 0 ? "JP" : "SG"],
    }));
    const scopes = planBulkScopes(catalogue, catalogue, "auto");
    expect(scopes.countryScopes.sort()).toEqual(["JP", "SG"]);
    expect(scopes.packageScopes).toEqual([]);
  });
});
