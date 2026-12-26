/** Pure parts of Firsty Subscriptions: input rules and the mapping of an API read into a row. */

export type FirstySubscriptionRow = {
  subscriptionReference: string;
  profileReference: string;
  esimReference: string;
  planReference: string;
  status: string;
  startedAt: string | null;
  nextRenewalAt: string | null;
  periodStartsAt: string | null;
  periodEndsAt: string | null;
  terminatedAt: string | null;
  scheduledActions: unknown[];
};

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v : null);

export function mapFirstySubscription(body: unknown): FirstySubscriptionRow | null {
  const data = (body as { data?: Record<string, unknown> } | null)?.data;
  if (!data) return null;
  const subscriptionReference = str(data["subscriptionReference"]);
  const profileReference = str(data["profileReference"]);
  const esimReference = str(data["esimReference"]);
  const planReference = str(data["subscriptionPlanReference"]);
  if (!subscriptionReference || !profileReference || !esimReference || !planReference) return null;
  const period = (data["currentPeriod"] ?? null) as { startsAt?: unknown; endsAt?: unknown } | null;
  return {
    subscriptionReference,
    profileReference,
    esimReference,
    planReference,
    status: (str(data["status"]) ?? "pending").toLowerCase(),
    startedAt: str(data["startedAt"]),
    nextRenewalAt: str(data["nextRenewalAt"]),
    periodStartsAt: str(period?.startsAt),
    periodEndsAt: str(period?.endsAt),
    terminatedAt: str(data["terminatedAt"]),
    scheduledActions: Array.isArray(data["scheduledActions"])
      ? (data["scheduledActions"] as unknown[])
      : [],
  };
}

export const isFirstySubscriptionEvent = (type: string): boolean =>
  type.startsWith("subscription.");

export type FirstyRenewal = { unit: "month"; count: 1 } | { unit: "day"; count: number };

/** Firsty renews monthly, or every 4 to 30 days. Anything else is rejected before the API call. */
export function parseFirstyRenewal(unit: unknown, count: unknown): FirstyRenewal {
  const n = Number(count);
  if (unit === "month" && n === 1) return { unit: "month", count: 1 };
  if (unit === "day" && Number.isInteger(n) && n >= 4 && n <= 30) return { unit: "day", count: n };
  throw new Error("Perpanjangan harus 1 bulan, atau 4 sampai 30 hari.");
}

export type FirstySubscriptionAction =
  | { action: "suspend" | "resume" | "terminate"; when: "now" | "period_end" }
  | { action: "change_plan"; when: "now" | "period_end"; subscriptionPlanReference: string };

/** Subscription statuses: a pending one only accepts `terminate` now. */
export function allowedFirstyActions(
  status: string,
): Array<"suspend" | "resume" | "terminate" | "change_plan"> {
  if (status === "pending") return ["terminate"];
  if (status === "active") return ["suspend", "terminate", "change_plan"];
  if (status === "suspended") return ["resume", "terminate"];
  return [];
}

/**
 * The renewal cadence a package can be sold on as a subscription, or null when it cannot.
 * Firsty only accepts a data plan with relative alignment whose validity covers the renewal period.
 * The period follows the package itself: a 7-day package renews every 7 days, a 1-month one monthly.
 */
export function subscriptionCadence(plan: {
  type: string;
  alignment: string;
  recurring: boolean;
  validity: { unit: string; count: number };
}): FirstyRenewal | null {
  if (plan.type !== "data" || plan.alignment !== "relative" || plan.recurring) return null;
  const count = Number(plan.validity?.count);
  if (!Number.isInteger(count) || count < 1) return null;
  const unit = String(plan.validity?.unit ?? "").toLowerCase();
  if (unit.startsWith("month")) return count === 1 ? { unit: "month", count: 1 } : null;
  if (!unit.startsWith("day")) return null;
  if (count >= 4 && count <= 30) return { unit: "day", count };
  return null;
}

export const renewalLabel = (r: FirstyRenewal): string =>
  r.unit === "month" ? "bulan" : `${r.count} hari`;
