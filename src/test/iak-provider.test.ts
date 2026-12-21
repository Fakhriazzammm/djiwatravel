import { describe, expect, it } from "vitest";
import { isRealIccid } from "@/lib/iak";
import { iakOrderToProfileRecord, providerForPackageCode } from "@/lib/esim-provider";
import {
  buildProviderProfilePayload,
  planIakOrderIccidMigration,
} from "@/lib/esim-provisioning-refresh.server";
import { calculateSellingPrice } from "@/lib/reseller-pricing";

describe("IAK provider", () => {
  it("routes iak: codes to IAK and keeps other routing", () => {
    expect(providerForPackageCode("iak:jpn_10gb30d")).toBe("iak");
    expect(providerForPackageCode("JC080")).toBe("esimaccess");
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
      planIakOrderIccidMigration({ ...base, provider: "esimaccess", syntheticRowExists: true }),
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
      buildProviderProfilePayload({ provider: "esimaccess", orderNo: "X-1", status: "ENABLED" }),
    ).toEqual({
      source: "provider_query",
      provider: "esimaccess",
      orderNo: "X-1",
      esimTranNo: null,
      status: "ENABLED",
    });
  });
});
