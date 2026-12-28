import { describe, expect, it } from "vitest";
import {
  daysChips,
  matchesDays,
  pricePerValidityDay,
  scopeOf,
  scopeTabs,
  usageLevel,
} from "@/lib/destination-scopes";

const GB = 1024 ** 3;
const pkg = (name: string, gb: number, days: number, price = 10000, codes = ["JP"]) => ({
  name,
  locationCodes: codes,
  volumeBytes: gb * GB,
  unlimited: false,
  durationDays: days,
  priceIdr: price,
});
const codes = (n: number) => Array.from({ length: n }, (_, i) => `C${i}`);

describe("scopeOf", () => {
  it("splits coverage into country, multi-country, region and world", () => {
    expect(scopeOf({ locationCodes: ["JP"] })).toBe("own");
    expect(scopeOf({ locationCodes: ["JP", "KR", "CN"] })).toBe("multi");
    expect(scopeOf({ locationCodes: codes(14) })).toBe("regional");
    expect(scopeOf({ locationCodes: codes(35) })).toBe("regional");
    expect(scopeOf({ locationCodes: codes(141) })).toBe("global");
  });
});

describe("scopeTabs", () => {
  it("lists only scopes that have packages and hides a lone scope", () => {
    const own = pkg("Japan 1GB 7Days", 1, 7);
    const asia = pkg("Asia 1GB 7Days", 1, 7, 20000, codes(14));
    expect(scopeTabs([own, asia]).map((t) => [t.id, t.count])).toEqual([
      ["own", 1],
      ["regional", 1],
    ]);
    expect(scopeTabs([own, own])).toEqual([]);
  });
});

describe("daysChips / matchesDays", () => {
  const rows = [
    pkg("Japan 1GB 7Days", 1, 7),
    pkg("Japan 3GB 30Days", 3, 30),
    pkg("Japan 1GB/Day", 1, 1),
    pkg("Japan 1GB 365Days", 1, 365),
  ];

  it("builds chips from the days present, plus per-day plans", () => {
    expect(daysChips(rows).map((c) => c.label)).toEqual([
      "Semua",
      "7 hari",
      "30 hari",
      "1 tahun",
      "Per hari",
    ]);
  });

  it("offers no chips when there is nothing to choose between", () => {
    expect(daysChips([pkg("Japan 1GB 7Days", 1, 7), pkg("Japan 2GB 7Days", 2, 7)])).toEqual([]);
  });

  it("every chip leads to at least one package, and per-day plans stay out of day chips", () => {
    for (const chip of daysChips(rows)) {
      expect(rows.some((r) => matchesDays(r, chip.id))).toBe(true);
    }
    expect(matchesDays(rows[2]!, 1)).toBe(false);
    expect(matchesDays(rows[2]!, "daily")).toBe(true);
  });
});

describe("usageLevel", () => {
  it("scores quota against the days it must last", () => {
    expect(usageLevel(pkg("Japan 1GB 7Days", 1, 7))).toBe("Chat & peta");
    expect(usageLevel(pkg("Japan 3GB 15Days", 3, 15))).toBe("Medsos & video");
    expect(usageLevel(pkg("Japan 21GB 7Days", 21, 7))).toBe("Streaming & hotspot");
  });

  it("reads a per-day plan's quota as one day", () => {
    expect(usageLevel(pkg("Japan 500MB/Day", 0.5, 1))).toBe("Medsos & video");
    expect(usageLevel(pkg("Japan 3GB/Day", 3, 1))).toBe("Streaming & hotspot");
  });

  it("flags unmetered plans", () => {
    expect(usageLevel({ ...pkg("Japan Unlimited", 1, 7), unlimited: true })).toBe("Tanpa batas");
  });
});

describe("pricePerValidityDay", () => {
  it("divides by validity, and by the 7 funded days for per-day plans", () => {
    expect(pricePerValidityDay(pkg("Japan 3GB 30Days", 3, 30, 46000))).toBe(1500);
    expect(pricePerValidityDay(pkg("Japan 500MB/Day", 0.5, 1, 13000))).toBe(1900);
  });
});
