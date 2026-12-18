import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/db/client.server", () => ({ pool: { query: mocks.query } }));
import { queueEsimReadyEmail } from "@/lib/preorder-notifications.server";

beforeEach(() => vi.resetAllMocks());

describe("eSIM ready email", () => {
  it("queues one idempotent email linking members to their eSIM", async () => {
    mocks.query
      .mockResolvedValueOnce({
        rows: [{ public_order_code: "ABC476B", customer_auth_subject: "u1", email: "a@b.id" }],
      })
      .mockResolvedValueOnce({ rowCount: 1 });
    expect(await queueEsimReadyEmail("order-1")).toBe(true);
    const [, params] = mocks.query.mock.calls[1] as [string, string[]];
    expect(params[0]).toBe("esim_ready_email:order-1");
    expect(params[2]).toBe("a@b.id");
    expect(params[5]).toContain("/my-esim/order-1");
  });

  it("skips orders without a contact email", async () => {
    mocks.query.mockResolvedValueOnce({ rows: [{ public_order_code: "X", email: null }] });
    expect(await queueEsimReadyEmail("order-2")).toBe(false);
    expect(mocks.query).toHaveBeenCalledTimes(1);
  });
});
