import { describe, expect, it } from "vitest";
import { isProvisioningDelayed, PROVISIONING_DELAY_MS } from "../lib/esim-provisioning-delay";

describe("isProvisioningDelayed", () => {
  it("flips exactly at the threshold and ignores bad input", () => {
    const now = 1_000_000_000;
    expect(isProvisioningDelayed(now - PROVISIONING_DELAY_MS + 1, now)).toBe(false);
    expect(isProvisioningDelayed(now - PROVISIONING_DELAY_MS, now)).toBe(true);
    expect(isProvisioningDelayed(Number.NaN, now)).toBe(false);
  });
});
