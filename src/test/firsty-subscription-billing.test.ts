import { describe, expect, it } from "vitest";
import { billingPhase, INVOICE_LEAD_MS, PAYMENT_GRACE_MS } from "@/lib/firsty-subscription-billing";

const DUE = Date.parse("2026-12-30T00:00:00Z");
const phase = (nowMs: number, hasInvoice: boolean) =>
  billingPhase({ dueAtMs: DUE, nowMs, hasInvoice });

describe("subscription billing phases", () => {
  it("waits until 3 days before the renewal", () => {
    expect(phase(DUE - INVOICE_LEAD_MS - 1, false)).toBe("wait");
  });
  it("invoices inside the 3-day window, once", () => {
    expect(phase(DUE - INVOICE_LEAD_MS, false)).toBe("invoice");
    expect(phase(DUE - 1000, false)).toBe("invoice");
    expect(phase(DUE - 1000, true)).toBe("wait");
  });
  it("keeps a billed renewal payable for 2 days after it is due, then voids", () => {
    expect(phase(DUE + 1000, true)).toBe("grace");
    expect(phase(DUE + PAYMENT_GRACE_MS, true)).toBe("grace");
    expect(phase(DUE + PAYMENT_GRACE_MS + 1, true)).toBe("void");
  });
  it("never invoices a renewal that is already past due", () => {
    expect(phase(DUE + 1000, false)).toBe("void");
  });
});
