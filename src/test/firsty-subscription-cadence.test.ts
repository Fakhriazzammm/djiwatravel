import { describe, expect, it } from "vitest";
import { renewalLabel, subscriptionCadence } from "@/lib/firsty-subscriptions";

const plan = (over: Record<string, unknown> = {}) => ({
  type: "data",
  alignment: "relative",
  recurring: false,
  validity: { unit: "days", count: 7 },
  ...over,
});

describe("subscriptionCadence", () => {
  it("follows the package validity", () => {
    expect(subscriptionCadence(plan())).toEqual({ unit: "day", count: 7 });
    expect(subscriptionCadence(plan({ validity: { unit: "months", count: 1 } }))).toEqual({
      unit: "month",
      count: 1,
    });
  });
  it("refuses packages Firsty would not accept", () => {
    expect(subscriptionCadence(plan({ alignment: "absolute" }))).toBeNull();
    expect(subscriptionCadence(plan({ type: "voice" }))).toBeNull();
    expect(subscriptionCadence(plan({ recurring: true }))).toBeNull();
    expect(subscriptionCadence(plan({ validity: { unit: "days", count: 1 } }))).toBeNull();
    expect(subscriptionCadence(plan({ validity: { unit: "days", count: 365 } }))).toBeNull();
    expect(subscriptionCadence(plan({ validity: { unit: "months", count: 3 } }))).toBeNull();
  });
  it("labels the period for customers", () => {
    expect(renewalLabel({ unit: "month", count: 1 })).toBe("bulan");
    expect(renewalLabel({ unit: "day", count: 7 })).toBe("7 hari");
  });
});
