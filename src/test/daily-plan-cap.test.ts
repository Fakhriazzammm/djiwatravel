import { describe, expect, it } from "vitest";

import {
  DAILY_PLAN_FUNDED_DAYS,
  dailyPlanCapEnforced,
  dailyPlanFundedBytes,
} from "@/lib/daily-plan-cap";
import { FIRSTY_RECURRING_ASSUMED_DAYS } from "@/lib/firsty-catalog";

const GIB = 1024 ** 3;

/**
 * "Per day" plans refill every day and the provider bills the data actually used, so without a
 * funded-days cap one customer can cost more than the sale is worth (1 GB/day for a year ≈ EUR 259
 * of data against a ~Rp186.000 sale). These rules are the boundary between the price we charge and
 * the days we pay for.
 */
describe("daily plan funded days", () => {
  it("funds exactly the days the price is built from", () => {
    // If someone reprices the daily plans without changing the promise (or the other way round),
    // this fails instead of quietly selling at a loss.
    expect(DAILY_PLAN_FUNDED_DAYS).toBe(FIRSTY_RECURRING_ASSUMED_DAYS);
  });

  it("funds the daily allowance × the funded days", () => {
    expect(dailyPlanFundedBytes(GIB)).toBe(GIB * DAILY_PLAN_FUNDED_DAYS);
    expect(dailyPlanFundedBytes(3 * GIB)).toBe(3 * GIB * DAILY_PLAN_FUNDED_DAYS);
    expect(dailyPlanFundedBytes(0)).toBe(0);
    expect(dailyPlanFundedBytes(Number.NaN)).toBe(0);
  });

  it("keeps enforcement on unless it is explicitly switched off", () => {
    expect(dailyPlanCapEnforced({})).toBe(true);
    expect(dailyPlanCapEnforced({ DJIWA_DAILY_CAP_ENFORCE: "1" })).toBe(true);
    expect(dailyPlanCapEnforced({ DJIWA_DAILY_CAP_ENFORCE: "yes" })).toBe(true);
    for (const off of ["0", "false", "off", "no", " OFF "]) {
      expect(dailyPlanCapEnforced({ DJIWA_DAILY_CAP_ENFORCE: off })).toBe(false);
    }
  });
});
