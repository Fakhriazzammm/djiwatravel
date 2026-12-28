/**
 * Pure rules for the destination page's trip-length slider: which packages cover N days, which
 * duration tier is the closest fit, and where the slider stops. Kept free of React so the
 * behavior is pinned by tests rather than checked by eye.
 */

import { DAILY_PLAN_FUNDED_DAYS, DAILY_PLAN_GROUP_NOTE } from "./daily-plan-cap";
import { isDailyPlanName, type ViewPackage } from "./package-view";

export const MIN_DAYS = 1;
/** Upper bound for the slider when a destination sells year-long packages (Firsty: 365 days). */
export const SLIDER_MAX_DAYS = 365;
const MARKS = [1, 7, 14, 30, 60, 180, 365] as const;

export type QuotaFilter = "all" | "total" | "daily";

/** "Harian" = a per-day allowance (name carries /Day) rather than one total quota. */
export function isDailyQuota(pkg: Pick<ViewPackage, "name">): boolean {
  return isDailyPlanName(pkg.name);
}

export function matchesQuota(pkg: Pick<ViewPackage, "name">, quota: QuotaFilter): boolean {
  return quota === "all" || (quota === "daily") === isDailyQuota(pkg);
}

/** Longest validity among the packages, rounded up to the slider's range (never below a week). */
export function sliderMaxDays(
  packages: readonly (Pick<ViewPackage, "durationDays"> & { name?: string })[],
): number {
  const longest = packages.reduce(
    (max, pkg) =>
      Math.max(max, effectiveDays(pkg as Pick<ViewPackage, "durationDays" | "name">) || 0),
    0,
  );
  return Math.min(SLIDER_MAX_DAYS, Math.max(7, longest));
}

/** True when the slider would have to span year-long packages: marks stay readable, no 1-day steps. */
export function isLongRange(max: number): boolean {
  return max > 60;
}

/**
 * Position (0–100) of a day count on the slider. A linear 1..365 track bunches 1, 7, 14, 30 and 60
 * into the first sixth of the bar, so long ranges use a logarithmic scale: every mark keeps its own
 * space and the short trips stay reachable.
 */
export function sliderPosition(days: number, max: number): number {
  if (max <= 1) return 0;
  const clamped = Math.min(max, Math.max(1, days));
  if (!isLongRange(max)) return ((clamped - 1) / (max - 1)) * 100;
  return (Math.log(clamped) / Math.log(max)) * 100;
}

/** Inverse of `sliderPosition`: the day count under a 0–100 handle position. */
export function sliderDaysAt(position: number, max: number): number {
  if (max <= 1) return 1;
  const pct = Math.min(100, Math.max(0, position));
  if (!isLongRange(max)) return Math.round(1 + (pct / 100) * (max - 1));
  return Math.min(max, Math.max(1, Math.round(max ** (pct / 100))));
}

/** Quick-jump marks that fit the slider, always ending on the slider's maximum. */
export function sliderMarks(max: number): number[] {
  const marks = MARKS.filter((mark) => mark < max);
  return [...marks, max];
}

export function clampDays(days: number, max: number): number {
  if (!Number.isFinite(days)) return MIN_DAYS;
  return Math.min(max, Math.max(MIN_DAYS, Math.round(days)));
}

export type DayMatch<T> = {
  /** Validity of the closest tier that covers the chosen days, or null when nothing covers it. */
  tier: number | null;
  /** Packages in that tier, cheapest first. */
  fit: T[];
  /** Packages with a longer validity, shortest then cheapest first. */
  longer: T[];
};

/**
 * Days a package is actually good for, as the customer experiences it. A "per day" plan's own
 * validity is only its expiry window (up to a year); we fund and promise DAILY_PLAN_FUNDED_DAYS of
 * service, so that — not 1 day and not 365 — is the number the slider must sort it by.
 */
export function effectiveDays(pkg: Pick<ViewPackage, "durationDays" | "name">): number {
  return isDailyPlanName(pkg.name) ? DAILY_PLAN_FUNDED_DAYS : pkg.durationDays;
}

export function matchPackagesForDays<
  T extends Pick<ViewPackage, "durationDays" | "priceIdr"> & { name?: string },
>(packages: readonly T[], days: number): DayMatch<T> {
  const daysOf = (pkg: T) => effectiveDays(pkg as Pick<ViewPackage, "durationDays" | "name">);
  const covering = packages.filter((pkg) => daysOf(pkg) >= days);
  if (covering.length === 0) return { tier: null, fit: [], longer: [] };
  const tier = Math.min(...covering.map(daysOf));
  const byPrice = (a: T, b: T) => a.priceIdr - b.priceIdr;
  return {
    tier,
    fit: covering.filter((pkg) => daysOf(pkg) === tier).sort(byPrice),
    longer: covering
      .filter((pkg) => daysOf(pkg) > tier)
      .sort((a, b) => daysOf(a) - daysOf(b) || byPrice(a, b)),
  };
}

/** Rupiah per day the customer actually uses (chosen days), not per day of validity. */
export function pricePerChosenDay(pkg: Pick<ViewPackage, "priceIdr">, days: number): number {
  return pkg.priceIdr / Math.max(1, days);
}

/** Starting point: the Terlaris package's validity when known, otherwise a week; always in range. */
export function initialDays(sellerDays: number | undefined, max: number): number {
  return clampDays(sellerDays ?? 7, max);
}

/**
 * Days of full daily use a "per day" plan's price is built on: the provider bills the data actually
 * consumed, and the plan's validity (up to 365 days) is only its expiry window. Mirrors
 * `FIRSTY_RECURRING_ASSUMED_DAYS` in `firsty-catalog.ts` — a unit test keeps the two equal, because
 * this one is the number the customer-facing explanation talks about.
 */
export const DAILY_PLAN_PRICED_DAYS = DAILY_PLAN_FUNDED_DAYS;

/** The one honest explanation of a "per day" plan, reused wherever a daily-quota package is sold. */
export const DAILY_PLAN_NOTE = DAILY_PLAN_GROUP_NOTE;

/** The two ways a data allowance works, named for the customer (never "total" / "harian"). */
export const QUOTA_KINDS = {
  once: {
    label: "Kuota sekali habis",
    short: "Sekali habis",
    hint: "Satu kuota untuk seluruh masa pakai. Kalau habis, internet berhenti sampai kamu beli paket lagi.",
  },
  renewing: {
    label: "Langganan kuota harian",
    short: "Langganan harian",
    hint: 'Kuota diisi ulang otomatis tiap hari, tapi paket ini didanai untuk 7 hari masa pakai: setelah 7 hari sejak tersambung koneksi dihentikan otomatis, jadi bukan paket setahun. Untuk menginap lebih lama pakai paket kuota total. Varian "lanjut lambat" tetap bisa dipakai pelan setelah kuota harian habis.',
  },
} as const;

export type QuotaKind = keyof typeof QUOTA_KINDS;

export const quotaKindOf = (pkg: Pick<ViewPackage, "name">): QuotaKind =>
  isDailyQuota(pkg) ? "renewing" : "once";

/** Splits packages into one group per quota kind (empty groups dropped), keeping their order. */
export function groupByQuotaKind<T extends Pick<ViewPackage, "name">>(
  packages: readonly T[],
): Array<{ kind: QuotaKind; packages: T[] }> {
  return (["once", "renewing"] as const)
    .map((kind) => ({ kind, packages: packages.filter((pkg) => quotaKindOf(pkg) === kind) }))
    .filter((group) => group.packages.length > 0);
}

/** What happens once a renewing plan's daily allowance is used up; null for one-off plans. */
export function quotaBehavior(pkg: Pick<ViewPackage, "name">): string | null {
  if (!isDailyQuota(pkg)) return null;
  return /lanjut lambat/i.test(pkg.name) ? "Habis: lanjut lambat" : "Habis: berhenti s.d. besok";
}
