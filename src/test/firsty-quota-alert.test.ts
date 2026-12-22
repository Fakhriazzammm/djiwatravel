import { describe, expect, it } from "vitest";
import { quotaAlert } from "@/lib/firsty-quota-alert";

describe("quotaAlert", () => {
  it("stays quiet above the threshold", () => {
    expect(quotaAlert("p1", [{ status: "active", allowanceMb: 500, usedMb: 0 }], 20)).toBeNull();
  });

  it("alerts once the eSIM is at or under the threshold", () => {
    expect(quotaAlert("p1", [{ status: "active", allowanceMb: 500, usedMb: 410 }], 20)).toEqual({
      eventKey: "firsty-quota-low:p1:500",
      remainingPercent: 18,
      remainingLabel: "90 MB",
    });
  });

  it("counts a top-up package, so extra data lifts the eSIM above the threshold", () => {
    const readings = [
      { status: "active", allowanceMb: 500, usedMb: 450 },
      { status: "active", allowanceMb: 1024, usedMb: 0 },
    ];
    expect(quotaAlert("p1", readings, 20)).toBeNull();
  });

  it("ignores ended packages and readings without usage", () => {
    expect(quotaAlert("p1", [{ status: "expired", allowanceMb: 500, usedMb: 500 }], 20)).toBeNull();
    expect(quotaAlert("p1", [{ status: "active", allowanceMb: 500, usedMb: null }], 20)).toBeNull();
  });
});
