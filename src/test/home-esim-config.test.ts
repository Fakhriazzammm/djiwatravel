import { describe, expect, it } from "vitest";
import { buildSettingAudit, validateAdminSetting } from "../lib/admin-settings";
import {
  DEFAULT_HOME_ESIM_CONFIG,
  activeHomePromo,
  normalizeHomeEsimConfig,
  orderHomeDestinations,
  parseHomeEsimConfig,
  type HomeEsimConfig,
} from "../lib/home-esim-config";
import { usageView } from "../lib/travel-journey";
import { buildEsimHomeSummary } from "../lib/esim-home-summary";

const valid: HomeEsimConfig = {
  quickBuyEnabled: true,
  multiCountryEnabled: true,
  daySliderEnabled: true,
  myTripsWidgetEnabled: true,
  contextCardEnabled: true,
  japanBundleEnabled: true,
  destinationMosaicEnabled: true,
  guidesEnabled: true,
  heroSky: "auto",
  recentPurchasesEnabled: true,
  destinationOrder: ["KR", "JP"],
  lowQuotaPercent: 30,
  promo: { enabled: true, text: "Promo Jepang", destinationCode: "jp" },
  packageHighlights: {},
};

describe("home eSIM config", () => {
  it("normalizes codes and accepts a valid record", () => {
    const parsed = parseHomeEsimConfig(valid);
    expect(parsed.promo.destinationCode).toBe("JP");
    expect(parsed.destinationOrder).toEqual(["KR", "JP"]);
  });

  it("defaults the My Trips widget on for records saved before it existed, and rejects non-booleans", () => {
    const { myTripsWidgetEnabled: _omit, ...legacy } = valid;
    expect(parseHomeEsimConfig(legacy).myTripsWidgetEnabled).toBe(true);
    expect(
      parseHomeEsimConfig({ ...valid, myTripsWidgetEnabled: false }).myTripsWidgetEnabled,
    ).toBe(false);
    expect(() => parseHomeEsimConfig({ ...valid, myTripsWidgetEnabled: "no" })).toThrow();
    expect(DEFAULT_HOME_ESIM_CONFIG.myTripsWidgetEnabled).toBe(true);
  });

  it("defaults the redesigned Home blocks on for older records and rejects non-booleans", () => {
    const {
      contextCardEnabled: _a,
      japanBundleEnabled: _b,
      destinationMosaicEnabled: _c,
      guidesEnabled: _d,
      ...legacy
    } = valid;
    const parsed = parseHomeEsimConfig(legacy);
    expect(parsed.contextCardEnabled).toBe(true);
    expect(parsed.japanBundleEnabled).toBe(true);
    expect(parsed.destinationMosaicEnabled).toBe(true);
    expect(parsed.guidesEnabled).toBe(true);
    expect(parseHomeEsimConfig({ ...valid, guidesEnabled: false }).guidesEnabled).toBe(false);
    expect(() => parseHomeEsimConfig({ ...valid, japanBundleEnabled: "no" })).toThrow();
  });

  it("defaults the day slider on for older records and rejects non-booleans", () => {
    const { daySliderEnabled: _omit, ...legacy } = valid;
    expect(parseHomeEsimConfig(legacy).daySliderEnabled).toBe(true);
    expect(parseHomeEsimConfig({ ...valid, daySliderEnabled: false }).daySliderEnabled).toBe(false);
    expect(() => parseHomeEsimConfig({ ...valid, daySliderEnabled: "no" })).toThrow();
    expect(DEFAULT_HOME_ESIM_CONFIG.daySliderEnabled).toBe(true);
  });

  it("accepts records saved before package highlights existed", () => {
    const { packageHighlights: _omit, ...legacy } = valid;
    expect(parseHomeEsimConfig(legacy).packageHighlights).toEqual({});
    expect(DEFAULT_HOME_ESIM_CONFIG.packageHighlights).toEqual({});
  });

  it("normalizes package highlight pins and drops empty ones", () => {
    const parsed = parseHomeEsimConfig({
      ...valid,
      packageHighlights: {
        jp: { bestSellerPackageCode: " JP-3GB-15D ", bestDealPackageCode: "" },
        KR: {},
      },
    });
    expect(parsed.packageHighlights).toEqual({
      JP: { bestSellerPackageCode: "JP-3GB-15D", bestDealPackageCode: undefined },
    });
  });

  it.each([
    [{ ...valid, packageHighlights: [] }],
    [{ ...valid, packageHighlights: { "bad code!": { bestDealPackageCode: "A" } } }],
    [{ ...valid, packageHighlights: { JP: { bestDealPackageCode: "<script>" } } }],
    [
      {
        ...valid,
        packageHighlights: { JP: { bestSellerPackageCode: "A", bestDealPackageCode: "A" } },
      },
    ],
  ])("rejects an invalid package highlight record %#", (input) => {
    expect(() => parseHomeEsimConfig(input)).toThrow();
    expect(() => validateAdminSetting("homeEsim", input)).toThrow();
  });

  it.each([
    [{ ...valid, lowQuotaPercent: 2 }],
    [{ ...valid, lowQuotaPercent: 41 }],
    [{ ...valid, destinationOrder: ["JP", "jp"] }],
    [{ ...valid, destinationOrder: ["<b>"] }],
    [{ ...valid, promo: { enabled: true, text: "" } }],
    [{ ...valid, promo: { enabled: true, text: "<script>" } }],
    [{ ...valid, promo: { enabled: true, text: "x".repeat(81) } }],
    [
      {
        ...valid,
        promo: {
          enabled: true,
          text: "ok",
          startsAt: "2026-11-02T00:00:00Z",
          endsAt: "2026-11-01T00:00:00Z",
        },
      },
    ],
  ])("rejects an invalid admin write", (value) => {
    expect(() => parseHomeEsimConfig(value)).toThrow();
  });

  it("falls back to safe defaults for customers when the record is bad", () => {
    expect(normalizeHomeEsimConfig({ nonsense: true })).toEqual(DEFAULT_HOME_ESIM_CONFIG);
    expect(DEFAULT_HOME_ESIM_CONFIG.quickBuyEnabled).toBe(true);
    expect(DEFAULT_HOME_ESIM_CONFIG.lowQuotaPercent).toBe(20);
    expect(activeHomePromo(DEFAULT_HOME_ESIM_CONFIG, Date.now())).toBeNull();
  });

  it("judges the promo schedule by the clock it is given", () => {
    const config = parseHomeEsimConfig({
      ...valid,
      promo: {
        enabled: true,
        text: "Promo",
        startsAt: "2026-11-02T00:00:00Z",
        endsAt: "2026-11-05T00:00:00Z",
      },
    });
    expect(activeHomePromo(config, Date.parse("2026-11-01T00:00:00Z"))).toBeNull();
    expect(activeHomePromo(config, Date.parse("2026-11-03T00:00:00Z"))?.text).toBe("Promo");
    expect(activeHomePromo(config, Date.parse("2026-11-05T00:00:00Z"))).toBeNull();
  });

  it("pins admin-ordered destinations first and ignores unknown codes", () => {
    const list = [{ code: "SG" }, { code: "JP" }, { code: "KR" }];
    expect(orderHomeDestinations(list, ["KR", "XX", "JP"]).map((d) => d.code)).toEqual([
      "KR",
      "JP",
      "SG",
    ]);
  });

  it("is governed by the shared admin settings validation and audit", () => {
    expect(validateAdminSetting("homeEsim", valid)).toBe(true);
    expect(() => validateAdminSetting("homeEsim", { ...valid, lowQuotaPercent: 1 })).toThrow();
    expect(
      buildSettingAudit("homeEsim", null, valid, "admin@example.com", "pin Jepang").entityId,
    ).toBe("homeEsim");
  });

  it("drives the low-quota threshold everywhere through one input", () => {
    const base = { volumeBytes: 5_000_000_000, usedGb: 3.5, active: true };
    expect(usageView(base).low).toBe(false);
    expect(usageView({ ...base, lowPercent: 30 }).low).toBe(true);
    expect(usageView({ ...base, lowPercent: 30 }).lowThreshold).toBe(30);

    const order = {
      id: "o1",
      packageId: "JP",
      locationCodes: ["JP"],
      volumeBytes: 5_000_000_000,
      usedGb: 3.5,
      amount: 1,
      method: "qris" as const,
      status: "INSTALLED" as const,
      createdAt: Date.now(),
    };
    expect(buildEsimHomeSummary([order]).kind).toBe("active");
    expect(buildEsimHomeSummary([order], Date.now(), 30).kind).toBe("low");
  });
});

describe("home hero sky", () => {
  it("defaults to auto, accepts a pinned phase, and rejects unknown values", () => {
    const { heroSky: _omit, ...legacy } = valid as typeof valid & { heroSky?: unknown };
    expect(parseHomeEsimConfig(legacy).heroSky).toBe("auto");
    expect(parseHomeEsimConfig({ ...valid, heroSky: "malam" }).heroSky).toBe("malam");
    expect(() => parseHomeEsimConfig({ ...valid, heroSky: "senja" })).toThrow();
    expect(DEFAULT_HOME_ESIM_CONFIG.heroSky).toBe("auto");
  });
});

describe("recent purchases toggle", () => {
  it("defaults on, accepts false, and rejects non-booleans", () => {
    const { recentPurchasesEnabled: _omit, ...legacy } = valid;
    expect(parseHomeEsimConfig(legacy).recentPurchasesEnabled).toBe(true);
    expect(
      parseHomeEsimConfig({ ...valid, recentPurchasesEnabled: false }).recentPurchasesEnabled,
    ).toBe(false);
    expect(() => parseHomeEsimConfig({ ...valid, recentPurchasesEnabled: "no" })).toThrow();
  });
});

describe("default promo slides", () => {
  it("link only to routes that exist", async () => {
    const { existsSync } = await import("node:fs");
    const { DEFAULT_PROMO_SLIDES } = await import("@/lib/home-esim-config");
    for (const slide of DEFAULT_PROMO_SLIDES) {
      const file = slide.href.slice(1).split(/[?#]/)[0]!.replace(/\//g, ".");
      expect(existsSync(`src/routes/${file}.tsx`), slide.href).toBe(true);
    }
  });
});
