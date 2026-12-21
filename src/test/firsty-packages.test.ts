import { describe, expect, it } from "vitest";
import { isFirstyPackageEvent, mapFirstyPackages, normalizeFirstyPackageStatus } from "@/lib/firsty-packages";

describe("firsty package mapping", () => {
  const packages = {
    data: { packages: [{ packageReference: "P1_A", externalTransactionId: "DJIWA-1", planReference: "P1", status: "Active", activatedAt: "2026-12-01T00:00:00Z" }, { status: "active" }] },
  };
  const usage = {
    data: { packages: [{ packageReference: "P1_A", usage: { total: 5, used: 1.5, remaining: 3.5, unit: "gb" } }] },
  };

  it("joins usage by packageReference, in MB, and skips rows without a reference", () => {
    const rows = mapFirstyPackages(packages, usage);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ packageReference: "P1_A", status: "active", allowanceMb: 5120, usedMb: 1536, remainingMb: 3584 });
  });

  it("tolerates missing bodies", () => {
    expect(mapFirstyPackages(null, undefined)).toEqual([]);
    expect(normalizeFirstyPackageStatus(undefined)).toBe("pending");
  });

  it("recognises package events only", () => {
    expect(isFirstyPackageEvent("package.usage")).toBe(true);
    expect(isFirstyPackageEvent("esim.installed")).toBe(false);
  });
});
