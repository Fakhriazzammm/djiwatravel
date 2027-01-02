import { describe, expect, it } from "vitest";
import { iccidSchema, topupCoverageMatches } from "@/lib/esim-topup";

describe("top-up by ICCID", () => {
  it("accepts a pasted ICCID with spaces and keeps digits only", () => {
    expect(iccidSchema.parse(" 8944 5000 1234 5678 901 ")).toBe("8944500012345678901");
  });
  it("rejects short or non-numeric input", () => {
    expect(iccidSchema.safeParse("12345").success).toBe(false);
    expect(iccidSchema.safeParse("abc".repeat(7)).success).toBe(false);
  });
  it("matches coverage regardless of order, not a different country", () => {
    expect(topupCoverageMatches(["JP", "KR"], ["KR", "JP"])).toBe(true);
    expect(topupCoverageMatches(["JP"], ["SG"])).toBe(false);
  });
});
