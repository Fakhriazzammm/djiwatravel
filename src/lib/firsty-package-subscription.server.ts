import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";
import { fetchFirstyPlan, firstyPost } from "./firsty";
import { firstyPlanReference, isFirstyPackageCode } from "./firsty-catalog";
import { subscriptionCadence, type FirstyRenewal } from "./firsty-subscriptions";
import { getSubscribablePackages } from "./package-visibility.server";

/** Off by default: no new subscription offers. Existing subscriptions keep renewing. */
const SUBSCRIPTION_OFFERS_ENABLED = false;

/** Cadence for a package Admin opened for "Langganan", or null when it cannot be sold that way. */
export async function subscriptionOfferFor(packageCode: string): Promise<FirstyRenewal | null> {
  // Switched off: only Firsty's own catalogue plans are sold, not subscription bundles we create.
  if (!SUBSCRIPTION_OFFERS_ENABLED) return null;
  if (!isFirstyPackageCode(packageCode)) return null;
  if (!(await getSubscribablePackages()).has(packageCode)) return null;
  const plan = await fetchFirstyPlan(firstyPlanReference(packageCode)).catch(() => null);
  return plan ? subscriptionCadence(plan) : null;
}

/**
 * The Firsty subscription plan that renews this one package. Made on first use, then reused.
 * The idempotency key is stable per package and cadence, so a race or retry cannot make a second plan.
 */
export async function ensurePackageSubscriptionPlan(packageCode: string): Promise<string> {
  const cadence = await subscriptionOfferFor(packageCode);
  if (!cadence) throw new Error("Paket ini belum bisa dibeli sebagai langganan.");
  const existing = await db.execute(
    sql`select plan_reference from public.firsty_package_subscription_plans
         where package_code = ${packageCode} and renewal_unit = ${cadence.unit} and renewal_count = ${cadence.count}`,
  );
  const found = (existing.rows[0] as { plan_reference: string } | undefined)?.plan_reference;
  if (found) return found;
  const res = await firstyPost<{ data?: { subscriptionPlanReference?: string } }>(
    "/subscription-plans",
    {
      name: `Langganan ${packageCode}`.slice(0, 100),
      includedPlanReferences: [firstyPlanReference(packageCode)],
      renewal: cadence,
    },
    `djiwa-pkgsub-${packageCode}-${cadence.unit}${cadence.count}`.slice(0, 120),
  );
  const ref = res.data?.subscriptionPlanReference;
  if (!ref) throw new Error("Firsty tidak mengembalikan paket langganan.");
  await db.execute(sql`
    insert into public.firsty_package_subscription_plans (package_code, plan_reference, renewal_unit, renewal_count)
    values (${packageCode}, ${ref}, ${cadence.unit}, ${cadence.count})
    on conflict (package_code) do nothing`);
  return ref;
}
