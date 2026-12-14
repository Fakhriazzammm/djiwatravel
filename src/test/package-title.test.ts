import { describe, expect, it } from "vitest";
import { packageDestinationLabel } from "@/lib/package-copy";

const pkg = (name: string, locationCodes: string[]) => ({ name, locationCodes });

describe("packageDestinationLabel", () => {
  it("drops provider quota/FUP noise from names", () => {
    expect(packageDestinationLabel(pkg("Middle East (5 areas) 1GB/Day FUP1Mbps", ["SA", "AE"]))).toBe(
      "Middle East (5 areas)",
    );
    expect(packageDestinationLabel(pkg("Japan 1 GB 7 Days", ["JP", "XX"]))).toBe("Jepang");
  });
  it("uses the localized country name for single-country plans", () => {
    expect(packageDestinationLabel(pkg("Sweden 2GB/Day FUP1Mbps", ["SE"]))).toBe("Swedia");
  });
});
