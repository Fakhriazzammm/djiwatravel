import { DAILY_PLAN_FUNDED_DAYS } from "./daily-plan-cap";
import { effectiveDays, isDailyQuota } from "./destination-days";
import { packageIsUnlimited } from "./package-copy";
import type { ViewPackage } from "./package-view";

/**
 * Coverage layers of a destination page: the country itself, a few countries together
 * (Jepang + Korea), a region (Asia, Eropa) and the whole world. The provider catalogue mixes all
 * four under one country, so the page splits them into tabs instead of one 90-row list.
 */
export type ScopeId = "own" | "multi" | "regional" | "global";

export const SCOPE_LABEL: Record<ScopeId, string> = {
  own: "Negara ini",
  multi: "Multi-negara",
  regional: "Regional",
  global: "Global",
};

const SCOPE_ORDER: ScopeId[] = ["own", "multi", "regional", "global"];
const MULTI_MAX = 6;
const GLOBAL_MIN = 100;

export function scopeOf(pkg: Pick<ViewPackage, "locationCodes">): ScopeId {
  const n = new Set(pkg.locationCodes).size;
  if (n <= 1) return "own";
  if (n <= MULTI_MAX) return "multi";
  return n >= GLOBAL_MIN ? "global" : "regional";
}

export type ScopeTab = { id: ScopeId; label: string; count: number };

/** Tabs that actually have packages, in a fixed order; a single scope needs no tabs. */
export function scopeTabs(packages: readonly Pick<ViewPackage, "locationCodes">[]): ScopeTab[] {
  const counts = new Map<ScopeId, number>();
  for (const pkg of packages) counts.set(scopeOf(pkg), (counts.get(scopeOf(pkg)) ?? 0) + 1);
  const tabs = SCOPE_ORDER.filter((id) => counts.has(id)).map((id) => ({
    id,
    label: SCOPE_LABEL[id],
    count: counts.get(id) ?? 0,
  }));
  return tabs.length > 1 ? tabs : [];
}

/** `all`, a number of days, or `daily` (plans whose quota renews every day). */
export type DaysFilter = "all" | "daily" | number;

export type DaysChip = { id: DaysFilter; label: string };

export function daysLabel(days: number): string {
  if (days >= 365) return "1 tahun";
  return `${days} hari`;
}

/** Filters built from what the list holds, so no chip ever leads to an empty list. */
export function daysChips(
  packages: readonly Pick<ViewPackage, "durationDays" | "name">[],
): DaysChip[] {
  const days = [
    ...new Set(packages.filter((p) => !isDailyQuota(p)).map((p) => p.durationDays)),
  ].sort((a, b) => a - b);
  const chips: DaysChip[] = [{ id: "all", label: "Semua" }];
  if (days.length > 1 || (days.length === 1 && packages.some(isDailyQuota))) {
    for (const d of days) chips.push({ id: d, label: daysLabel(d) });
  }
  if (packages.some(isDailyQuota)) chips.push({ id: "daily", label: "Per hari" });
  return chips.length > 1 ? chips : [];
}

export function matchesDays(pkg: Pick<ViewPackage, "durationDays" | "name">, filter: DaysFilter) {
  if (filter === "all") return true;
  if (filter === "daily") return isDailyQuota(pkg);
  return !isDailyQuota(pkg) && pkg.durationDays === filter;
}

/** What the quota is enough for, in words a traveller understands rather than a size class. */
export type UsageLevel = "Chat & peta" | "Medsos & video" | "Streaming & hotspot" | "Tanpa batas";

export const LIGHT_GB_PER_DAY = 0.15;
export const MEDIUM_GB_PER_DAY = 0.5;

/** How heavy a day of use the package supports: quota divided by the days it must last. */
export function usageLevel(
  pkg: Pick<ViewPackage, "volumeBytes" | "unlimited" | "durationDays" | "name">,
): UsageLevel {
  if (packageIsUnlimited(pkg)) return "Tanpa batas";
  const gb = pkg.volumeBytes / 1024 ** 3;
  // A daily plan's quota is already per day; every other plan spreads over its validity.
  const perDay = isDailyQuota(pkg) ? gb : gb / Math.max(1, effectiveDays(pkg));
  if (perDay <= LIGHT_GB_PER_DAY) return "Chat & peta";
  return perDay <= MEDIUM_GB_PER_DAY ? "Medsos & video" : "Streaming & hotspot";
}

/** Price per day of validity; daily plans are priced for the days they fund, never per quota day. */
export function pricePerValidityDay(pkg: Pick<ViewPackage, "priceIdr" | "durationDays" | "name">) {
  const days = isDailyQuota(pkg) ? DAILY_PLAN_FUNDED_DAYS : pkg.durationDays;
  return days > 0 ? Math.round(pkg.priceIdr / days / 100) * 100 : null;
}
