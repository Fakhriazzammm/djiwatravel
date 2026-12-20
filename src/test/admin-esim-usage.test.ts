import { describe, expect, it } from "vitest";
import { describeAdminEsimUsage } from "@/lib/admin-esim-usage";

const base = {
  hasProfile: true,
  providerStatus: null,
  usedBytes: null,
  totalBytes: null,
  measuredAt: null,
};

describe("describeAdminEsimUsage", () => {
  it("flags orders without a profile", () => {
    expect(describeAdminEsimUsage({ ...base, hasProfile: false }).state).toBe("none");
  });
  it("is unused until data is consumed", () => {
    expect(describeAdminEsimUsage({ ...base, usedBytes: 0, totalBytes: 3221225472 }).state).toBe(
      "unused",
    );
    expect(describeAdminEsimUsage({ ...base, providerStatus: "READY_TO_INSTALL" }).state).toBe(
      "unused",
    );
  });
  it("is in use once bytes are used or the provider says so", () => {
    expect(describeAdminEsimUsage({ ...base, usedBytes: 1024, totalBytes: 3221225472 }).state).toBe(
      "in_use",
    );
    expect(describeAdminEsimUsage({ ...base, providerStatus: "IN_USE" }).state).toBe("in_use");
  });
  it("reports depleted, expired and removed profiles", () => {
    expect(describeAdminEsimUsage({ ...base, providerStatus: "USED_UP" }).state).toBe("depleted");
    expect(describeAdminEsimUsage({ ...base, providerStatus: "UNUSED_EXPIRED" }).state).toBe(
      "expired",
    );
    expect(describeAdminEsimUsage({ ...base, providerStatus: "DELETED" }).state).toBe("removed");
  });
});
