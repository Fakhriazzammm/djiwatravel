export type QuotaReading = { allowanceMb: number | null; usedMb: number | null; status: string };

/** Packages whose allowance still counts toward what the traveller can use. */
const LIVE = new Set(["active", "throttled"]);

/**
 * The low-quota alert for one eSIM, or null. Usage is summed over its live packages, so a top-up
 * lifts the eSIM back above the threshold. The key includes the total allowance: one alert per
 * quota level, and a later top-up that runs low again alerts again.
 */
export function quotaAlert(
  provisioningId: string,
  readings: readonly QuotaReading[],
  thresholdPercent: number,
) {
  const live = readings.filter((r) => LIVE.has(r.status) && r.allowanceMb && r.allowanceMb > 0);
  const total = live.reduce((sum, r) => sum + (r.allowanceMb ?? 0), 0);
  const used = live.reduce((sum, r) => sum + Math.max(0, r.usedMb ?? 0), 0);
  if (total <= 0 || !live.some((r) => r.usedMb !== null)) return null;
  const remainingPercent = Math.max(0, Math.round(((total - used) / total) * 100));
  if (remainingPercent > thresholdPercent) return null;
  const remainingMb = Math.max(0, total - used);
  return {
    eventKey: `firsty-quota-low:${provisioningId}:${total}`,
    remainingPercent,
    remainingLabel:
      remainingMb >= 1024
        ? `${(remainingMb / 1024).toFixed(1)} GB`
        : `${Math.round(remainingMb)} MB`,
  };
}
