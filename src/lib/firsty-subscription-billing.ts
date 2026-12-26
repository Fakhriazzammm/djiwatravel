/** Renewal billing rules for Firsty subscriptions (pure, shared by the sweep and its tests). */
export const INVOICE_LEAD_MS = 3 * 86_400_000;
export const PAYMENT_GRACE_MS = 2 * 86_400_000;

export type BillingPhase = "wait" | "invoice" | "grace" | "void";

/**
 * Where a renewal sits: invoice is created 3 days before it is due; Firsty ends an unpaid
 * subscription at the period end (scheduled terminate), and the invoice stays payable for 2 more
 * days, after which it is void.
 */
export function billingPhase(input: {
  dueAtMs: number;
  nowMs: number;
  hasInvoice: boolean;
}): BillingPhase {
  if (input.nowMs > input.dueAtMs + PAYMENT_GRACE_MS) return "void";
  if (input.nowMs > input.dueAtMs) return input.hasInvoice ? "grace" : "void";
  if (!input.hasInvoice && input.dueAtMs - input.nowMs <= INVOICE_LEAD_MS) return "invoice";
  return "wait";
}
