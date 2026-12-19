/**
 * Estimated Mayar fee on a paid order, so profit needs no manual expense entry.
 *
 * Every payment so far went through QRIS (0.7% MDR). Other methods fall back to the same rate until
 * their real tariff is known; the report labels the figure as an estimate.
 */
const FEE_RATE_BY_METHOD: Record<string, number> = { qris: 0.007 };
const DEFAULT_FEE_RATE = 0.007;

export function estimatePaymentFee(amountIdr: number, paymentMethod: string | null): number {
  const rate = FEE_RATE_BY_METHOD[(paymentMethod ?? "").toLowerCase()] ?? DEFAULT_FEE_RATE;
  return Math.round(amountIdr * rate);
}
