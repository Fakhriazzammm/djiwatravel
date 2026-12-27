import { describe, expect, it } from "vitest";
import { packageDataLabel } from "@/lib/package-copy";

const bytes = (mb: number) => mb * 1024 * 1024;
const pkg = (mb: number) => ({ name: "x", volumeBytes: bytes(mb), unlimited: false });

describe("packageDataLabel", () => {
  it("names a provider's 1000 MB as 1 GB, and keeps smaller sizes in MB", () => {
    expect(packageDataLabel(pkg(1000))).toBe("1 GB data");
    expect(packageDataLabel(pkg(3000))).toBe("3 GB data");
    expect(packageDataLabel(pkg(500))).toBe("500 MB data");
  });
});
