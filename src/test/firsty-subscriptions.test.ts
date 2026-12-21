import { describe, expect, it } from "vitest";
import { allowedFirstyActions, mapFirstySubscription, parseFirstyRenewal } from "@/lib/firsty-subscriptions";

describe("firsty subscriptions", () => {
  it("accepts monthly or 4-30 day renewals only", () => {
    expect(parseFirstyRenewal("month", 1)).toEqual({ unit: "month", count: 1 });
    expect(parseFirstyRenewal("day", 7)).toEqual({ unit: "day", count: 7 });
    expect(() => parseFirstyRenewal("day", 3)).toThrow();
    expect(() => parseFirstyRenewal("month", 2)).toThrow();
  });
  it("pending takes only terminate; suspended takes resume", () => {
    expect(allowedFirstyActions("pending")).toEqual(["terminate"]);
    expect(allowedFirstyActions("suspended")).toContain("resume");
    expect(allowedFirstyActions("terminated")).toEqual([]);
  });
  it("maps a read and rejects one without references", () => {
    const row = mapFirstySubscription({ data: { subscriptionReference: "S1", profileReference: "P1", esimReference: "E1", subscriptionPlanReference: "SP1", status: "Active", nextRenewalAt: "2026-02-01T00:00:00Z", currentPeriod: { startsAt: "a", endsAt: "b" } } });
    expect(row).toMatchObject({ subscriptionReference: "S1", status: "active", periodEndsAt: "b" });
    expect(mapFirstySubscription({ data: { status: "active" } })).toBeNull();
  });
});
