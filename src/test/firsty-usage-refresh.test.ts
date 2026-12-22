import { beforeEach, describe, expect, it, vi } from "vitest";

const execute = vi.fn();
const sync = vi.fn();
vi.mock("@/db/client.server", () => ({ db: { execute: (...a: unknown[]) => execute(...a) } }));
vi.mock("@/lib/customer-session.fn", () => ({
  getAuthenticatedUser: async () => ({ id: "user-1" }),
}));
vi.mock("@/lib/firsty-packages.server", () => ({
  syncFirstyPackages: (...a: unknown[]) => sync(...a),
}));

const { refreshFirstyUsageHandler } = await import("@/lib/firsty-usage-refresh.server");
const orderId = "e13cdde6-ea48-495b-ba6e-5619a19a7b19";

describe("refreshFirstyUsageHandler", () => {
  beforeEach(() => {
    execute.mockReset();
    sync.mockReset();
  });

  it("never calls Firsty for an order the session does not own", async () => {
    execute.mockResolvedValue({ rows: [] });
    expect(await refreshFirstyUsageHandler(orderId)).toEqual({
      refreshed: false,
      reason: "not_owned",
    });
    expect(sync).not.toHaveBeenCalled();
  });

  it("reuses a reading younger than a minute", async () => {
    execute.mockResolvedValue({ rows: [{ last_reading: new Date(Date.now() - 10_000) }] });
    expect(await refreshFirstyUsageHandler(orderId)).toEqual({ refreshed: false, reason: "fresh" });
    expect(sync).not.toHaveBeenCalled();
  });

  it("pulls live usage from Firsty when the reading is stale", async () => {
    execute.mockResolvedValue({ rows: [{ last_reading: new Date(Date.now() - 3_600_000) }] });
    expect(await refreshFirstyUsageHandler(orderId)).toEqual({ refreshed: true });
    expect(sync).toHaveBeenCalledWith(orderId, "poll");
  });
});
