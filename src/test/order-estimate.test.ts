import { describe, expect, it } from "vitest";
import { formatDateRange, orderEstimate } from "../lib/personal-shopper";

const paid = "2026-12-08T13:00:00.000Z";
const ev = (status: string, at: string) => ({ status, at });

describe("orderEstimate", () => {
  it("gives a 7–14 day window from payment while the parcel is on its way", () => {
    const e = orderEstimate(
      { status: "SHIPPED", paidAt: paid, events: [ev("PAID", paid)] },
      new Date("2026-12-11T10:00:00Z"),
    );
    expect(e?.headline).toBe("15–22 Des");
    expect(e?.dayOfArrival).toBe(3);
    expect(e?.late).toBe(false);
  });
  it("flags an order past 14 days that is still not in Indonesia", () => {
    const e = orderEstimate(
      { status: "PURCHASED", paidAt: paid, events: [ev("PAID", paid)] },
      new Date("2026-12-23T10:00:00Z"),
    );
    expect(e?.late).toBe(true);
    expect(e?.caption).toBe("Lebih lama dari estimasi");
  });
  it("switches to the courier window once dispatched, counted from arrival", () => {
    const e = orderEstimate({
      status: "DISPATCHED",
      paidAt: paid,
      events: [ev("PAID", paid), ev("ARRIVED", "2026-12-17T09:00:00Z")],
    });
    expect(e?.headline).toBe("Tiba 18–22 Des");
  });
  it("has nothing to estimate before payment or after cancellation", () => {
    expect(orderEstimate({ status: "PAYMENT_PENDING", paidAt: null, events: [] })).toBeNull();
    expect(orderEstimate({ status: "CANCELLED", paidAt: paid, events: [] })).toBeNull();
  });
  it("writes a range across a month end", () => {
    expect(formatDateRange(new Date("2026-12-28T05:00:00Z"), new Date("2027-01-04T05:00:00Z"))).toBe(
      "28 Des – 4 Jan",
    );
  });
});
