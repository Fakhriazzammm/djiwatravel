/**
 * How long a paid eSIM may stay "being prepared" before the customer is told it is slower than
 * usual and Admin is alerted. IAK normally finishes in about two minutes.
 */
export const PROVISIONING_DELAY_MS = 15 * 60_000;

export function isProvisioningDelayed(sinceMs: number, nowMs: number): boolean {
  return Number.isFinite(sinceMs) && nowMs - sinceMs >= PROVISIONING_DELAY_MS;
}
