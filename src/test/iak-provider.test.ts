import { describe, expect, it } from "vitest";
import {
  iakCategoryCountries,
  iakCustomerId,
  iakProductToProviderPackage,
  iakRefId,
  iakUnitsFromIdr,
  isRealIccid,
} from "@/lib/iak";
import { iakOrderToProfileRecord, providerForPackageCode } from "@/lib/esim-provider";
import {
  buildProviderProfilePayload,
  planIakOrderIccidMigration,
} from "@/lib/esim-provisioning-refresh.server";
import { calculateSellingPrice } from "@/lib/reseller-pricing";

describe("IAK provider", () => {
  it("routes iak: codes to IAK and keeps other routing", () => {
    expect(providerForPackageCode("iak:jpn_10gb30d")).toBe("iak");
    expect(providerForPackageCode("6ea0359b-8162-4f10-9ac0-f2456c11d5d3")).toBe("triposim");
    expect(providerForPackageCode("JC080")).toBe("esimaccess");
  });

  it("parses volume, days and keeps the rupiah cost through the unit conversion", () => {
    const pkg = iakProductToProviderPackage(
      {
        product_code: "jpn_10gb30d",
        product_nominal: "10 GB 30 days Japan Pro",
        product_price: 189237,
        product_description: "eSIM Japan",
      },
      ["JP"],
    )!;
    expect(pkg.packageCode).toBe("iak:jpn_10gb30d");
    expect(pkg.volume).toBe(10 * 1024 ** 3);
    expect(pkg.duration).toBe(30);
    const cost = calculateSellingPrice({ providerPriceUnits: pkg.price, markupPercent: 0, fixedMarkupIdr: 0, roundingIdr: 1 });
    expect(Math.abs(cost.providerCostIdr - 189237)).toBeLessThanOrEqual(1);
    expect(iakUnitsFromIdr(0)).toBe(0);
  });

  it("skips products without a parsable plan or country", () => {
    expect(iakProductToProviderPackage({ product_code: "x", product_nominal: "weird", product_price: 1 }, ["JP"])).toBeNull();
    expect(iakProductToProviderPackage({ product_code: "x", product_nominal: "1 GB 7 days", product_price: 1 }, [])).toBeNull();
  });

  it("resolves local and regional categories", () => {
    const regions = new Map([["asia_link", ["JP", "KR"]], ["south_america_11_countries", ["BR", "AR"]]]);
    expect(iakCategoryCountries("local_japan", regions)).toEqual(["JP"]);
    expect(iakCategoryCountries("regional_asia_link", regions)).toEqual(["JP", "KR"]);
    expect(iakCategoryCountries("regional_south_america_11_coun", regions)).toEqual(["BR", "AR"]);
    expect(iakCategoryCountries("local_nowhere", regions)).toEqual([]);
  });

  it("derives stable ref ids and customer ids per attempt", () => {
    expect(iakRefId("DJIWA-1", 1)).toBe(iakRefId("DJIWA-1", 1));
    expect(iakRefId("DJIWA-1", 1)).not.toBe(iakRefId("DJIWA-1", 2));
    expect(iakCustomerId(iakRefId("DJIWA-1"))).toMatch(/^08\d{10}$/);
  });

  it("turns a successful order into a profile record only with an activation code", () => {
    const base = { refId: "dj1", notFound: false, message: "", serialNumber: null, transactionId: null, priceIdr: null };
    expect(iakOrderToProfileRecord({ ...base, status: "pending", activationCode: null })).toBeNull();
    const record = iakOrderToProfileRecord({ ...base, status: "success", activationCode: "LPA:1$smdp.example$ABC" })!;
    expect(record["smdpAddress"]).toBe("smdp.example");
    expect(record["ac"]).toBe("LPA:1$smdp.example$ABC");
  });

  it("accepts only a plain 18-22 digit serial number as a real ICCID", () => {
    expect(isRealIccid("8965012603310223238")).toBe(true);
    expect(isRealIccid("123456789012345678")).toBe(true);
    expect(isRealIccid("1234567890123456789012")).toBe(true);
    expect(isRealIccid(null)).toBe(false);
    expect(isRealIccid(undefined)).toBe(false);
    expect(isRealIccid("")).toBe(false);
    expect(isRealIccid("   ")).toBe(false);
    expect(isRealIccid("12345678901234567")).toBe(false); // 17 digits
    expect(isRealIccid("12345678901234567890123")).toBe(false); // 23 digits
    expect(isRealIccid("89123456789012345X")).toBe(false);
    expect(isRealIccid("IAK-dj1")).toBe(false);
  });

  it("stores the real IAK serial number as the ICCID and carries the provider ids", () => {
    const record = iakOrderToProfileRecord({
      refId: "dj1",
      status: "success",
      notFound: false,
      message: "",
      activationCode: "LPA:1$smdp.example$ABC",
      serialNumber: "8965012603310223238",
      transactionId: "TR-1",
      priceIdr: null,
    })!;
    expect(record["iccid"]).toBe("8965012603310223238");
    expect(record["providerRefId"]).toBe("dj1");
    expect(record["providerTrId"]).toBe("TR-1");
    expect(record["iccidSource"]).toBe("provider_sn");
    expect(record["smdpAddress"]).toBe("smdp.example");
    expect(record["ac"]).toBe("LPA:1$smdp.example$ABC");
  });

  it("falls back to a synthetic ICCID when the serial number is empty or unusable", () => {
    for (const serialNumber of [null, "", "  ", "abc", "12345678901234567", "89123456789012345X"]) {
      const record = iakOrderToProfileRecord({
        refId: "dj1",
        status: "success",
        notFound: false,
        message: "",
        activationCode: "LPA:1$smdp.example$ABC",
        serialNumber,
        transactionId: null,
        priceIdr: null,
      })!;
      expect(record["iccid"]).toBe("IAK-dj1");
      expect(record["iccidSource"]).toBe("synthetic");
    }
  });
});

describe("IAK in-place ICCID migration", () => {
  const base = {
    provider: "iak",
    iccid: "8965012603310223238",
    providerRefId: "dj1",
  };

  it("moves the synthetic placeholder onto the real serial number", () => {
    expect(
      planIakOrderIccidMigration({
        ...base,
        syntheticRowExists: true,
        realIccidTakenByAnother: false,
      }),
    ).toEqual({ from: "IAK-dj1", to: "8965012603310223238" });
  });

  it("is idempotent: once the synthetic row is gone there is nothing to move", () => {
    expect(
      planIakOrderIccidMigration({
        ...base,
        syntheticRowExists: false,
        realIccidTakenByAnother: true,
      }),
    ).toBeNull();
  });

  it("never attempts the update when the ICCID is already owned by another profile", () => {
    expect(
      planIakOrderIccidMigration({
        ...base,
        syntheticRowExists: true,
        realIccidTakenByAnother: true,
      }),
    ).toBeNull();
  });

  it("ignores non-IAK providers, missing ref ids and non-real serial numbers", () => {
    expect(
      planIakOrderIccidMigration({ ...base, provider: "triposim", syntheticRowExists: true }),
    ).toBeNull();
    expect(
      planIakOrderIccidMigration({ ...base, providerRefId: "", syntheticRowExists: true }),
    ).toBeNull();
    expect(
      planIakOrderIccidMigration({ ...base, iccid: "IAK-dj1", syntheticRowExists: true }),
    ).toBeNull();
    expect(
      planIakOrderIccidMigration({ ...base, iccid: "short", syntheticRowExists: true }),
    ).toBeNull();
  });
});

describe("provider profile payload", () => {
  it("keeps order/transaction metadata and never the raw activation code", () => {
    const payload = buildProviderProfilePayload({
      provider: "iak",
      orderNo: "dj1",
      esimTranNo: null,
      status: "READY_TO_INSTALL",
      refId: "dj1",
      trId: "TR-1",
      iccidSource: "provider_sn",
    });
    expect(payload).toEqual({
      source: "provider_query",
      provider: "iak",
      orderNo: "dj1",
      esimTranNo: null,
      status: "READY_TO_INSTALL",
      refId: "dj1",
      trId: "TR-1",
      iccidSource: "provider_sn",
    });
    expect(JSON.stringify(payload)).not.toContain("LPA");
    expect(JSON.stringify(payload)).not.toContain("smdp");
  });

  it("omits provider-only fields for other providers instead of inventing them", () => {
    expect(
      buildProviderProfilePayload({ provider: "triposim", orderNo: "X-1", status: "ENABLED" }),
    ).toEqual({
      source: "provider_query",
      provider: "triposim",
      orderNo: "X-1",
      esimTranNo: null,
      status: "ENABLED",
    });
  });
});
