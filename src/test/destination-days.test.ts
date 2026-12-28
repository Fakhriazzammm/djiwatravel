import { describe, expect, it } from "vitest";
import {
  clampDays,
  DAILY_PLAN_NOTE,
  DAILY_PLAN_PRICED_DAYS,
  effectiveDays,
  initialDays,
  isDailyQuota,
  matchesQuota,
  matchPackagesForDays,
  pricePerChosenDay,
  sliderDaysAt,
  sliderMarks,
  sliderMaxDays,
  sliderPosition,
} from "@/lib/destination-days";
import { FIRSTY_RECURRING_ASSUMED_DAYS } from "@/lib/firsty-catalog";

const p = (code: string, days: number, price: number, name = code) => ({
  packageCode: code,
  name,
  durationDays: days,
  priceIdr: price,
});

describe("destination day slider rules", () => {
  const list = [
    p("a3", 3, 9000),
    p("b7", 7, 32000),
    p("a7", 7, 15000),
    p("c15", 15, 95000),
    p("d15", 15, 80000),
    p("e30", 30, 189000),
  ];

  it("shows the closest covering tier cheapest first, longer tiers after", () => {
    const m = matchPackagesForDays(list, 7);
    expect(m.tier).toBe(7);
    expect(m.fit.map((x) => x.packageCode)).toEqual(["a7", "b7"]);
    expect(m.longer.map((x) => x.packageCode)).toEqual(["d15", "c15", "e30"]);
  });

  it("moves to the next tier when no package has exactly that validity", () => {
    const m = matchPackagesForDays(list, 10);
    expect(m.tier).toBe(15);
    expect(m.fit.map((x) => x.packageCode)).toEqual(["d15", "c15"]);
    expect(m.longer.map((x) => x.packageCode)).toEqual(["e30"]);
  });

  it("returns nothing when no validity covers the days", () => {
    expect(matchPackagesForDays(list, 45)).toEqual({ tier: null, fit: [], longer: [] });
    expect(matchPackagesForDays([], 3)).toEqual({ tier: null, fit: [], longer: [] });
  });

  it("limits the slider to the longest package, up to a year", () => {
    expect(sliderMaxDays([p("x", 3, 1)])).toBe(7);
    expect(sliderMaxDays(list)).toBe(30);
    // Firsty sells 365-day packages, so the slider must reach them instead of stopping at 60.
    expect(sliderMaxDays([p("x", 365, 1)])).toBe(365);
    expect(sliderMarks(30)).toEqual([1, 7, 14, 30]);
    expect(sliderMarks(60)).toEqual([1, 7, 14, 30, 60]);
    expect(sliderMarks(365)).toEqual([1, 7, 14, 30, 60, 180, 365]);
    expect(sliderMarks(7)).toEqual([1, 7]);
  });

  it("spaces the long-range slider on a log scale so short trips stay reachable", () => {
    // 365-day range: 1, 7, 14, 30, 60, 180, 365 must not bunch up at the left edge.
    const positions = [1, 7, 14, 30, 60, 180, 365].map((day) => sliderPosition(day, 365));
    for (let i = 1; i < positions.length; i += 1) {
      expect(positions[i]! - positions[i - 1]!).toBeGreaterThan(8);
    }
    expect(sliderPosition(1, 365)).toBe(0);
    expect(sliderPosition(365, 365)).toBe(100);
    // Round-trip: the handle position maps back to the same day.
    for (const day of [1, 7, 30, 180, 365]) {
      expect(sliderDaysAt(sliderPosition(day, 365), 365)).toBe(day);
    }
    // Short ranges keep the plain linear scale.
    expect(sliderPosition(15, 30)).toBeCloseTo((14 / 29) * 100, 5);
    expect(sliderDaysAt(50, 30)).toBe(16);
  });

  it("counts a per-day plan as its funded days, not its expiry window", () => {
    // "Japan 500MB/Day" carries durationDays 1 (expiry) but is funded for 7 days of service.
    const daily = { packageCode: "d1", name: "Japan 500MB/Day", durationDays: 1, priceIdr: 13000 };
    const weekly = { packageCode: "w7", name: "Japan 1GB 7Days", durationDays: 7, priceIdr: 18000 };
    expect(effectiveDays(daily)).toBe(7);
    expect(effectiveDays(weekly)).toBe(7);
    // A 7-day trip must show the daily plan in the 7-day tier, not in the 1-day tier.
    const m = matchPackagesForDays([daily, weekly], 7);
    expect(m.tier).toBe(7);
    expect(m.fit.map((x) => x.packageCode).sort()).toEqual(["d1", "w7"]);
    // And the slider reaches 7 days even when only daily plans exist.
    expect(sliderMaxDays([daily])).toBe(7);
  });

  it("clamps days and starts at the best seller's validity", () => {
    expect(clampDays(0, 30)).toBe(1);
    expect(clampDays(99, 30)).toBe(30);
    expect(clampDays(Number.NaN, 30)).toBe(1);
    expect(initialDays(15, 30)).toBe(15);
    expect(initialDays(undefined, 30)).toBe(7);
    expect(initialDays(45, 30)).toBe(30);
  });

  // The customer-facing explanation names this number; if pricing changes it, the copy must change.
  it("states the same funded-days assumption the cost model uses", () => {
    // The price is built from the same number of days we promise and enforce: that equality is
    // what makes "we never sell below cost" true instead of aspirational.
    expect(DAILY_PLAN_PRICED_DAYS).toBe(FIRSTY_RECURRING_ASSUMED_DAYS);
    expect(DAILY_PLAN_NOTE).toMatch(/dihentikan otomatis/i);
    expect(DAILY_PLAN_NOTE).toContain(`${DAILY_PLAN_PRICED_DAYS} hari`);
    expect(DAILY_PLAN_NOTE).toMatch(/bukan setahun/i);
  });

  it("reads a per-day plan by its quota, never as a long paid validity", () => {
    expect(isDailyQuota({ name: "Jepang 1 GB per hari" })).toBe(true);
    expect(isDailyQuota({ name: "Jepang 1 GB per hari · lanjut lambat" })).toBe(true);
    expect(isDailyQuota({ name: "Jepang 1 GB" })).toBe(false);
  });

  it("prices per chosen day and filters daily versus total quota", () => {
    expect(pricePerChosenDay(p("x", 15, 15000), 5)).toBe(3000);
    expect(matchesQuota({ name: "Japan 1GB/Day" }, "daily")).toBe(true);
    expect(matchesQuota({ name: "Japan 1GB/Day" }, "total")).toBe(false);
    expect(matchesQuota({ name: "Japan 3GB 7Days" }, "total")).toBe(true);
    expect(matchesQuota({ name: "Japan 3GB 7Days" }, "all")).toBe(true);
  });
});
