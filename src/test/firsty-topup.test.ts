import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.fn();
vi.mock("@/lib/firsty", async (orig) => ({ ...(await orig<typeof import("@/lib/firsty")>()), firstyPost: post }));

describe("placeFirstyTopup", () => {
  beforeEach(() => post.mockReset());
  it("orders a package on the origin eSIM with the transaction id as idempotency key", async () => {
    post.mockResolvedValue({ data: { packageReference: "P_1" } });
    const { placeFirstyTopup } = await import("@/lib/firsty-order");
    const out = await placeFirstyTopup({ transactionId: "DJIWA-t1", orderNo: "PR1:ES1", packageCode: "firsty:PLAN1234567890" });
    expect(out.packageReference).toBe("P_1");
    expect(post).toHaveBeenCalledWith(
      "/profiles/PR1/esims/ES1/packages",
      { planReference: "PLAN1234567890", externalTransactionId: "DJIWA-t1" },
      "DJIWA-t1",
    );
  });
  it("rejects a malformed order number before calling Firsty", async () => {
    const { placeFirstyTopup } = await import("@/lib/firsty-order");
    await expect(placeFirstyTopup({ transactionId: "x", orderNo: "bad", packageCode: "firsty:P" })).rejects.toThrow("firsty_topup_bad_order_no");
    expect(post).not.toHaveBeenCalled();
  });
});
