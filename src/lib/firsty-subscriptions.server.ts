import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client.server";
import { requireAdmin } from "./admin-guard";
import { getAdminEmailHandler } from "./admin-guard.server";
import { recordAdminAction } from "./admin-audit.server";
import { FirstyApiError, firstyGet, firstyPost } from "./firsty";
import { parseFirstyOrderNo } from "./firsty-order";
import {
  allowedFirstyActions,
  mapFirstySubscription,
  parseFirstyRenewal,
  type FirstySubscriptionRow,
} from "./firsty-subscriptions";

const subPath = (profile: string, sub: string) =>
  `/profiles/${encodeURIComponent(profile)}/subscriptions/${encodeURIComponent(sub)}`;

/** Re-reads one subscription from Firsty and stores it. Events are only nudges, like the others. */
export async function syncFirstySubscription(
  profileReference: string,
  subscriptionReference: string,
): Promise<boolean> {
  const row = mapFirstySubscription(
    await firstyGet(subPath(profileReference, subscriptionReference)),
  );
  if (!row) return false;
  const res = await db.execute(sql`
    update public.firsty_subscriptions set
      status = ${row.status}, plan_reference = ${row.planReference}, started_at = ${row.startedAt}::timestamptz,
      next_renewal_at = ${row.nextRenewalAt}::timestamptz, period_starts_at = ${row.periodStartsAt}::timestamptz,
      period_ends_at = ${row.periodEndsAt}::timestamptz, terminated_at = ${row.terminatedAt}::timestamptz,
      scheduled_actions = ${JSON.stringify(row.scheduledActions)}::jsonb, last_event_at = now(), updated_at = now()
    where subscription_reference = ${row.subscriptionReference} returning id`);
  return res.rows.length > 0;
}

/** Subscriptions still moving (or not seen for a day): re-read them, for events Firsty stopped retrying. */
export async function reconcileFirstySubscriptions(
  limit = 40,
): Promise<{ checked: number; failed: number }> {
  const rows = await db.execute(sql`
    select profile_reference, subscription_reference from public.firsty_subscriptions
    where status <> 'terminated' and (last_event_at is null or last_event_at < now() - interval '6 hours'
       or (next_renewal_at is not null and next_renewal_at < now()))
    order by last_event_at nulls first limit ${limit}`);
  let failed = 0;
  for (const r of rows.rows as Array<{
    profile_reference: string;
    subscription_reference: string;
  }>) {
    await syncFirstySubscription(r.profile_reference, r.subscription_reference).catch(() => {
      failed += 1;
    });
  }
  return { checked: rows.rows.length, failed };
}

async function originOf(orderId: string) {
  const r = await db.execute(sql`select id, provider_order_no from public.esim_provisioning_orders
    where provider = 'firsty' and order_id = ${orderId}::uuid and provider_order_no is not null limit 1`);
  const row = r.rows[0] as { id: string; provider_order_no: string } | undefined;
  const refs = row ? parseFirstyOrderNo(row.provider_order_no) : null;
  if (!row || !refs) throw new Error("Order ini bukan eSIM Firsty atau belum punya eSIM.");
  return { provisioningId: row.id, ...refs };
}

const friendly = (error: unknown): never => {
  if (error instanceof FirstyApiError) {
    if (error.status === 409) throw new Error(`Firsty menolak: ${error.code ?? "konflik status"}`);
    if (error.isBalanceLow) throw new Error("Saldo Firsty kurang; top-up dulu di partner area.");
    if (error.status === 400)
      throw new Error(`Firsty menolak data: ${error.code ?? "bad_request"}`);
  }
  throw error;
};

/** The customer-visible record of a subscription: our row, joined to the offer's name and price. */
export async function readSubscriptionForOrder(orderId: string) {
  const r = await db
    .execute(
      sql`
    select s.subscription_reference, s.status, s.next_renewal_at, s.period_ends_at, s.scheduled_actions,
           p.name as plan_name, p.price_idr, p.renewal_unit, p.renewal_count
      from public.firsty_subscriptions s
      join public.esim_provisioning_orders o on o.id = s.provisioning_order_id
      left join public.firsty_subscription_plans p on p.plan_reference = s.plan_reference
     where o.order_id = ${orderId}::uuid and s.status <> 'terminated'
     order by s.created_at desc limit 1`,
    )
    .catch((e: unknown) => {
      if ((e as { code?: string })?.code === "42P01") return { rows: [] };
      throw e;
    });
  const row = r.rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;
  const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null);
  return {
    subscriptionReference: String(row["subscription_reference"]),
    status: String(row["status"]),
    nextRenewalAt: iso(row["next_renewal_at"]),
    periodEndsAt: iso(row["period_ends_at"]),
    planName: (row["plan_name"] as string | null) ?? null,
    priceIdr: (row["price_idr"] as number | null) ?? null,
  };
}

// ---- Admin -----------------------------------------------------------------------------------

const planInput = z.object({
  name: z.string().trim().min(2).max(80),
  includedPlanReferences: z.array(z.string().trim().length(14)).min(1).max(5),
  renewalUnit: z.enum(["month", "day"]),
  renewalCount: z.number().int(),
  priceIdr: z.number().int().min(0).max(100_000_000),
});
export const createFirstySubscriptionPlanInput = (d: unknown) => planInput.parse(d);

export async function createFirstySubscriptionPlanHandler({ data }: { data: unknown }) {
  const input = planInput.parse(data);
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const renewal = parseFirstyRenewal(input.renewalUnit, input.renewalCount);
  let planRef: string | undefined;
  try {
    const res = await firstyPost<{ data?: { subscriptionPlanReference?: string } }>(
      "/subscription-plans",
      { name: input.name, includedPlanReferences: input.includedPlanReferences, renewal },
      `djiwa-subplan-${randomUUID()}`,
    );
    planRef = res.data?.subscriptionPlanReference;
  } catch (error) {
    friendly(error);
  }
  if (!planRef) throw new Error("firsty_subscription_plan_no_reference");
  await db.execute(sql`insert into public.firsty_subscription_plans
    (plan_reference, name, included_plan_references, renewal_unit, renewal_count, price_idr)
    values (${planRef}, ${input.name}, ${input.includedPlanReferences}::text[], ${renewal.unit}, ${renewal.count}, ${input.priceIdr})
    on conflict (plan_reference) do nothing`);
  await recordAdminAction({
    actor,
    action: "firsty.subscription_plan.create",
    entityType: "firsty_subscription_plan",
    entityId: planRef,
    reason: input.name,
    after: { renewal, price: input.priceIdr },
  }).catch(() => undefined);
  return { planReference: planRef };
}

export async function listFirstySubscriptionPlansHandler() {
  await requireAdmin();
  const r = await db
    .execute(
      sql`select plan_reference, name, renewal_unit, renewal_count, price_idr, active
    from public.firsty_subscription_plans order by created_at desc`,
    )
    .catch((e: unknown) => {
      if ((e as { code?: string })?.code === "42P01") return { rows: [] };
      throw e;
    });
  return r.rows as Array<{
    plan_reference: string;
    name: string;
    renewal_unit: string;
    renewal_count: number;
    price_idr: number;
    active: boolean;
  }>;
}

const orderInput = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("start"),
    orderId: z.string().uuid(),
    subscriptionPlanReference: z.string().trim().length(10),
  }),
  z.object({
    op: z.enum(["suspend", "resume", "terminate"]),
    orderId: z.string().uuid(),
    when: z.enum(["now", "period_end"]),
  }),
  z.object({
    op: z.literal("change_plan"),
    orderId: z.string().uuid(),
    when: z.enum(["now", "period_end"]),
    subscriptionPlanReference: z.string().trim().length(10),
  }),
]);
export const adminFirstySubscriptionInput = (d: unknown) => orderInput.parse(d);

export async function adminFirstySubscriptionHandler({ data }: { data: unknown }) {
  const input = orderInput.parse(data);
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const origin = await originOf(input.orderId);
  try {
    if (input.op === "start") {
      const plan = await db.execute(
        sql`select 1 from public.firsty_subscription_plans where plan_reference = ${input.subscriptionPlanReference} and active`,
      );
      if (plan.rows.length === 0) throw new Error("Paket langganan tidak ditemukan atau nonaktif.");
      const res = await firstyPost(
        `/profiles/${encodeURIComponent(origin.profileReference)}/subscriptions`,
        {
          subscriptionPlanReference: input.subscriptionPlanReference,
          esimReference: origin.esimReference,
        },
        `djiwa-sub-${input.orderId}-${input.subscriptionPlanReference}`,
      );
      const row = mapFirstySubscription(res) as FirstySubscriptionRow;
      if (!row) throw new Error("firsty_subscription_no_reference");
      await db.execute(sql`insert into public.firsty_subscriptions
        (subscription_reference, provisioning_order_id, profile_reference, esim_reference, plan_reference, status, last_event_at)
        values (${row.subscriptionReference}, ${origin.provisioningId}::uuid, ${row.profileReference}, ${row.esimReference}, ${row.planReference}, ${row.status}, now())
        on conflict (subscription_reference) do nothing`);
    } else {
      const sub =
        await db.execute(sql`select subscription_reference, status from public.firsty_subscriptions
        where provisioning_order_id = ${origin.provisioningId}::uuid and status <> 'terminated' limit 1`);
      const cur = sub.rows[0] as { subscription_reference: string; status: string } | undefined;
      if (!cur) throw new Error("Order ini belum punya langganan aktif.");
      if (!allowedFirstyActions(cur.status).includes(input.op))
        throw new Error(`Aksi ${input.op} tidak berlaku untuk status ${cur.status}.`);
      const body =
        input.op === "change_plan"
          ? {
              action: input.op,
              when: input.when,
              subscriptionPlanReference: input.subscriptionPlanReference,
            }
          : { action: input.op, when: cur.status === "pending" ? "now" : input.when };
      await firstyPost(
        `${subPath(origin.profileReference, cur.subscription_reference)}/actions`,
        body,
        `djiwa-subact-${randomUUID()}`,
      );
      await syncFirstySubscription(origin.profileReference, cur.subscription_reference).catch(
        () => undefined,
      );
    }
  } catch (error) {
    await recordAdminAction({
      actor,
      action: `firsty.subscription.${input.op}.failed`,
      entityType: "order",
      entityId: input.orderId,
      reason: error instanceof Error ? error.message.slice(0, 200) : "failed",
    }).catch(() => undefined);
    friendly(error);
  }
  await recordAdminAction({
    actor,
    action: `firsty.subscription.${input.op}`,
    entityType: "order",
    entityId: input.orderId,
    reason: "Langganan Firsty dari Admin",
    after: { op: input.op, when: "when" in input ? input.when : null },
  }).catch(() => undefined);
  return { orderId: input.orderId, op: input.op };
}

export async function readAdminSubscriptionHandler({ data }: { data: unknown }) {
  await requireAdmin();
  const { orderId } = z.object({ orderId: z.string().uuid() }).parse(data);
  return {
    subscription: await readSubscriptionForOrder(orderId),
    plans: await listFirstySubscriptionPlansHandler(),
  };
}

/** Package plans a subscription plan may include: data, relative alignment (Firsty's rule). */
export async function listSubscribablePlansHandler() {
  await requireAdmin();
  const { fetchFirstyPlans } = await import("./firsty");
  const { firstyPlanDisplayName } = await import("./firsty-catalog");
  const plans = await fetchFirstyPlans();
  return plans
    .filter((p) => p.type === "data" && p.alignment === "relative" && !p.recurring)
    .map((p) => ({
      planReference: p.planReference,
      label: `${firstyPlanDisplayName(p, p.planReference)} · ${p.validity.count} ${p.validity.unit}`,
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
    .slice(0, 400);
}

/** Shop switch: an inactive plan is no longer offered to customers; running subscriptions are untouched. */
export async function setSubscriptionPlanActiveHandler({ data }: { data: unknown }) {
  const input = z
    .object({ planReference: z.string().trim().length(10), active: z.boolean() })
    .parse(data);
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const r =
    await db.execute(sql`update public.firsty_subscription_plans set active = ${input.active}
    where plan_reference = ${input.planReference} returning plan_reference`);
  if (r.rows.length === 0) throw new Error("Paket langganan tidak ditemukan.");
  await recordAdminAction({
    actor,
    action: "firsty.subscription_plan.toggle",
    entityType: "firsty_subscription_plan",
    entityId: input.planReference,
    reason: input.active ? "tampil di toko" : "disembunyikan dari toko",
  }).catch(() => undefined);
  return { planReference: input.planReference, active: input.active };
}

/** Admin overview: every subscription with its order and the payment state of the latest invoice. */
export async function listAdminSubscriptionsHandler() {
  await requireAdmin();
  const r = await db
    .execute(
      sql`
    select s.subscription_reference, s.status, s.next_renewal_at, p.name as plan_name, p.price_idr,
           o.id as order_id, o.public_order_code,
           (select i.status from public.firsty_subscription_invoices i
             where i.provisioning_order_id = s.provisioning_order_id order by i.created_at desc limit 1) as invoice_status
      from public.firsty_subscriptions s
      join public.esim_provisioning_orders po on po.id = s.provisioning_order_id
      join public.customer_orders o on o.id = po.order_id
      left join public.firsty_subscription_plans p on p.plan_reference = s.plan_reference
     order by s.created_at desc limit 50`,
    )
    .catch((e: unknown) => {
      if ((e as { code?: string })?.code === "42P01") return { rows: [] };
      throw e;
    });
  return (r.rows as Array<Record<string, unknown>>).map((x) => ({
    subscriptionReference: String(x["subscription_reference"]),
    status: String(x["status"]),
    nextRenewalAt: x["next_renewal_at"]
      ? new Date(x["next_renewal_at"] as string).toISOString()
      : null,
    planName: (x["plan_name"] as string | null) ?? "—",
    priceIdr: Number(x["price_idr"] ?? 0),
    orderId: String(x["order_id"]),
    orderCode: String(x["public_order_code"]),
    invoiceStatus: (x["invoice_status"] as string | null) ?? null,
  }));
}
