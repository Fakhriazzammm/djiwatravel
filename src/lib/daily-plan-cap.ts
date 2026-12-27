import { BYTES_PER_GB } from "./data-allowance";

/**
 * Rules for "per day" (renewing) plans — the packages whose name carries `/Day`, `per hari` or
 * `harian`, e.g. "Jepang 1 GB per hari".
 *
 * Why this module exists: the provider bills the data actually consumed and the plan refills its
 * allowance every day, so the plan's own validity (up to 365 days) bounds nothing. Left open, one
 * customer who keeps using the eSIM every day for a year costs roughly EUR 259 of data (365 × 1 GB ×
 * EUR 0.71) against a sale of ~Rp186.000 — a loss of millions of rupiah per customer. So every such
 * package we sell is funded for a fixed number of service days, and the sweep in
 * `firsty-daily-cap.server.ts` stops the eSIM when those days are used up.
 *
 * `DAILY_PLAN_FUNDED_DAYS` is the ONE number behind three things that must never drift apart:
 *
 * 1. the price (the cost model in `firsty-catalog.ts` multiplies the daily allowance by the same
 *    number of days, so the funded days we promised are exactly the days we charged for — that is
 *    what makes "we never sell below cost" true rather than aspirational);
 * 2. the copy the customer reads (how long the plan is good for);
 * 3. the enforcement sweep (when we stop the eSIM).
 *
 * `destination-days.ts` (customer copy) and `firsty-catalog.ts` (the cost model) both pin themselves
 * to this constant with tests, so changing the economics without changing the promise fails CI.
 */
export const DAILY_PLAN_FUNDED_DAYS = 7;

/**
 * Enforcement switch (on unless `DJIWA_DAILY_CAP_ENFORCE` is 0/false/off/no). The sweep in
 * `firsty-daily-cap.server.ts` is what makes the funded-days promise real: with it disabled we would
 * charge for 7 days and keep paying for a year, so the storefront must stop selling daily plans.
 * `sellability.server.ts` enforces that; this function is the single place the switch is read.
 */
export function dailyPlanCapEnforced(env: Record<string, string | undefined>): boolean {
  const raw = (env["DJIWA_DAILY_CAP_ENFORCE"] ?? "1").trim().toLowerCase();
  return !["0", "false", "off", "no"].includes(raw);
}

/** True for a package whose allowance refills daily (the provider's `recurring` plans). */
export function isDailyPlanName(name: string): boolean {
  return /\/\s*day|per\s*day|per\s*hari|harian|daily/i.test(name);
}

/** Total data the customer is funded for: the daily allowance × the funded days. */
export function dailyPlanFundedBytes(volumeBytes: number): number {
  if (!Number.isFinite(volumeBytes) || volumeBytes <= 0) return 0;
  return Math.round(volumeBytes) * DAILY_PLAN_FUNDED_DAYS;
}

/** "1 GB" style label for the daily allowance, in the customer's own units (never "0.977 GB"). */
export function dailyPlanDailyGbLabel(volumeBytes: number): string {
  const gb = volumeBytes / BYTES_PER_GB;
  if (!Number.isFinite(gb) || gb <= 0) return "—";
  // The provider stores GiB while the product is sold as GB ("1 GB per hari" = 0.977 GiB), so a
  // value that is within 5% of a whole number is the whole number the customer bought.
  const whole = Math.round(gb);
  const shown =
    whole > 0 && Math.abs(gb - whole) <= 0.05 * whole ? whole : Math.round(gb * 10) / 10;
  return `${shown.toLocaleString("id-ID", { maximumFractionDigits: 1 })} GB`;
}

/** "6,8 GB" style label for the funded total, in the Indonesian decimal comma. */
export function dailyPlanFundedGbLabel(volumeBytes: number): string {
  const gb = dailyPlanFundedBytes(volumeBytes) / BYTES_PER_GB;
  if (gb <= 0) return "—";
  const rounded = Math.round(gb * 10) / 10;
  return `${rounded.toLocaleString("id-ID", { maximumFractionDigits: 1 })} GB`;
}

/**
 * When we stop the service: the funded days after the plan activated. Null while we have no
 * activation reading — never guess a date we would cut a paying customer off on.
 */
export function dailyPlanServiceEndsAt(activatedAtMs: number | null): number | null {
  if (activatedAtMs === null || !Number.isFinite(activatedAtMs) || activatedAtMs <= 0) return null;
  return activatedAtMs + DAILY_PLAN_FUNDED_DAYS * 86_400_000;
}

/** Has this daily plan used up the funded days? Only a real activation reading can answer yes. */
export function dailyPlanServiceEnded(activatedAtMs: number | null, nowMs: number): boolean {
  const endsAt = dailyPlanServiceEndsAt(activatedAtMs);
  return endsAt !== null && nowMs >= endsAt;
}

/**
 * What the customer is buying and when it stops — one sentence reused by the checkout, the package
 * page and the post-purchase note, so no surface can promise a year of daily data again.
 */
export function dailyPlanOfferNote(volumeBytes: number): string {
  return `Kuota diisi ulang tiap hari sampai ${dailyPlanFundedGbLabel(volumeBytes)} total terpakai. Paket ini didanai untuk ${DAILY_PLAN_FUNDED_DAYS} hari masa pakai (bukan setahun): setelah ${DAILY_PLAN_FUNDED_DAYS} hari sejak tersambung, koneksi dihentikan otomatis. Untuk perjalanan lebih lama pilih paket kuota total.`;
}

/**
 * Group-level explanation for a list of daily packages (no per-package numbers): reused where the
 * group header is shown instead of one package card.
 */
export const DAILY_PLAN_GROUP_NOTE = `Kuota diisi ulang tiap hari. Paket harian didanai untuk ${DAILY_PLAN_FUNDED_DAYS} hari masa pakai (bukan setahun): setelah ${DAILY_PLAN_FUNDED_DAYS} hari sejak tersambung, koneksi dihentikan otomatis. Untuk perjalanan lebih lama, paket kuota total lebih hemat.`;

/** Short label for cards and lists: what the plan is and how long we fund it. */
export function dailyPlanShortLabel(volumeBytes: number): string {
  return `Kuota harian ${dailyPlanDailyGbLabel(volumeBytes)}/hari · ${DAILY_PLAN_FUNDED_DAYS} hari · total ${dailyPlanFundedGbLabel(volumeBytes)}`;
}
