import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";
import { FirstyApiError, firstyDelete, firstyPost } from "./firsty";
import { billingPhase } from "./firsty-subscription-billing";
import {
  buildMayarInvoicePayload,
  configuredAppOrigin,
  fetchMayarTransaction,
  mayarConfig,
} from "./mayar-gateway";
import {
  buildTravelFinanceGatewayPayload,
  postTravelFinanceSettlement,
} from "./mayar-settlement.server";
import { createCustomerNotification } from "./push.server";
import { syncFirstySubscription } from "./firsty-subscriptions.server";

type SubRow = {
  subscription_reference: string;
  profile_reference: string;
  esim_reference: string;
  plan_reference: string;
  provisioning_order_id: string;
  next_renewal_at: string;
  price_idr: number;
  plan_name: string | null;
  order_id: string;
  public_order_code: string;
  customer_auth_subject: string | null;
  email: string | null;
  whatsapp: string | null;
  invoice_id: string | null;
};

const path = (profile: string, sub: string) =>
  `/profiles/${encodeURIComponent(profile)}/subscriptions/${encodeURIComponent(sub)}`;

/** Live subscriptions with a paid plan, plus the open invoice for their next renewal (if any). */
async function liveSubscriptions(): Promise<SubRow[]> {
  const r = await db.execute(sql`
    select s.subscription_reference, s.profile_reference, s.esim_reference, s.plan_reference,
           s.provisioning_order_id, s.next_renewal_at, coalesce(s.price_idr, p.price_idr) as price_idr, p.name as plan_name,
           o.id as order_id, o.public_order_code, o.customer_auth_subject,
           coalesce(cp.email, a.email) as email, coalesce(cp.whatsapp, a.whatsapp) as whatsapp,
           i.id as invoice_id
      from public.firsty_subscriptions s
      left join public.firsty_subscription_plans p on p.plan_reference = s.plan_reference
      join public.esim_provisioning_orders po on po.id = s.provisioning_order_id
      join public.customer_orders o on o.id = po.order_id
      left join public.guest_order_access a on a.order_id = o.id
      left join public.customer_profiles cp on cp.auth_user_id = o.customer_auth_subject
      left join public.firsty_subscription_invoices i
        on i.subscription_reference = s.subscription_reference and i.due_at = s.next_renewal_at
     where s.status in ('active', 'suspended') and s.next_renewal_at is not null and coalesce(s.price_idr, p.price_idr, 0) > 0`);
  return r.rows as SubRow[];
}

/** One Mayar invoice for a subscription period; the customer pays on Mayar's page. */
async function createMayarInvoice(input: {
  orderId: string;
  amountIdr: number;
  email: string;
  whatsapp: string | null;
  description: string;
}): Promise<{ invoiceId: string; transactionId: string; paymentUrl: string }> {
  const { apiKey, baseUrl } = mayarConfig();
  const response = await fetch(`${baseUrl}/invoices/create`, {
    method: "POST",
    headers: { authorization: "Bearer " + apiKey, "content-type": "application/json" },
    body: JSON.stringify(
      buildMayarInvoicePayload({
        orderId: input.orderId,
        amountIdr: input.amountIdr,
        customerName: input.email.split("@")[0] || "Customer",
        customerEmail: input.email,
        customerMobile: input.whatsapp || "6200000000000",
        description: input.description,
        redirectUrl: `${configuredAppOrigin()}/my-esim/${input.orderId}`,
      }),
    ),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json().catch(() => ({}))) as { data?: Record<string, unknown> };
  const data = body.data ?? {};
  const paymentUrl = String(data["link"] ?? data["paymentUrl"] ?? "");
  if (!response.ok || !paymentUrl) throw new Error(`mayar_invoice_${response.status}`);
  return {
    invoiceId: String(data["id"] ?? ""),
    transactionId: String(data["transactionId"] ?? ""),
    paymentUrl,
  };
}

async function createInvoice(sub: SubRow): Promise<void> {
  if (!sub.email) {
    console.warn("[subscription] tagihan dilewati: pelanggan tanpa email", {
      subscription: sub.subscription_reference,
    });
    return;
  }
  const dueAt = new Date(sub.next_renewal_at);
  const claim = await db.execute(sql`
    insert into public.firsty_subscription_invoices
      (subscription_reference, provisioning_order_id, plan_reference, due_at, amount_idr)
    values (${sub.subscription_reference}, ${sub.provisioning_order_id}::uuid, ${sub.plan_reference},
            ${dueAt.toISOString()}::timestamptz, ${sub.price_idr})
    on conflict (subscription_reference, due_at) do nothing returning id`);
  const row = claim.rows[0] as { id: string } | undefined;
  if (!row) return;
  try {
    // Stop an unpaid subscription at the period end so Firsty never renews it on our balance.
    const scheduled = await firstyPost<{
      data?: { scheduledActions?: Array<Record<string, unknown>> };
    }>(
      `${path(sub.profile_reference, sub.subscription_reference)}/actions`,
      { action: "terminate", when: "period_end" },
      `djiwa-subbill-${row.id}`,
    );
    const actionRef = (scheduled.data?.scheduledActions ?? []).find(
      (a) => a["action"] === "terminate",
    )?.["actionReference"];
    const description = `Djiwa ${sub.plan_name ?? "Langganan data"} ${sub.public_order_code} ${dueAt.toISOString().slice(0, 10)}`;
    const data = await createMayarInvoice({
      orderId: sub.order_id,
      amountIdr: sub.price_idr,
      email: sub.email,
      whatsapp: sub.whatsapp,
      description,
    });
    await db.execute(sql`
      update public.firsty_subscription_invoices set
        invoice_id = ${data.invoiceId}, transaction_id = ${data.transactionId},
        payment_url = ${data.paymentUrl}, terminate_action_reference = ${typeof actionRef === "string" ? actionRef : null}
      where id = ${row.id}::uuid`);
    if (sub.customer_auth_subject) {
      await createCustomerNotification({
        subject: sub.customer_auth_subject,
        type: "subscription_invoice",
        title: "Tagihan perpanjangan langganan data",
        body: `${sub.plan_name ?? "Langganan data"} jatuh tempo ${dueAt.toLocaleDateString("id-ID")}. Bayar agar tidak berhenti.`,
        href: `/my-esim/${sub.order_id}`,
        eventKey: `subinvoice:${row.id}`,
        source: "subscription",
      }).catch(() => undefined);
    }
  } catch (error) {
    // Leave no half-made invoice: the next sweep retries from a clean slate.
    await db.execute(
      sql`delete from public.firsty_subscription_invoices where id = ${row.id}::uuid and invoice_id is null`,
    );
    console.error("[subscription] pembuatan tagihan gagal", {
      subscription: sub.subscription_reference,
      reason: error instanceof Error ? error.message.slice(0, 160) : "unknown",
    });
  }
}

type OpenInvoice = {
  id: string;
  subscription_reference: string;
  provisioning_order_id: string;
  plan_reference: string;
  due_at: string;
  amount_idr: number;
  transaction_id: string | null;
  invoice_id: string | null;
  terminate_action_reference: string | null;
  restarted: boolean;
  finance_posted: boolean;
  status: string;
  order_id: string;
  public_order_code: string;
  profile_reference: string | null;
  esim_reference: string | null;
  sub_status: string | null;
};

async function openInvoices(): Promise<OpenInvoice[]> {
  const r = await db.execute(sql`
    select i.*, o.id as order_id, o.public_order_code, s.profile_reference, s.esim_reference, s.status as sub_status
      from public.firsty_subscription_invoices i
      join public.esim_provisioning_orders po on po.id = i.provisioning_order_id
      join public.customer_orders o on o.id = po.order_id
      left join public.firsty_subscriptions s on s.subscription_reference = i.subscription_reference
     where i.status = 'PENDING' or (i.status = 'PAID' and not i.finance_posted)`);
  return r.rows as OpenInvoice[];
}

async function settle(inv: OpenInvoice): Promise<void> {
  const nowMs = Date.now();
  if (inv.status === "PENDING") {
    const phase = billingPhase({ dueAtMs: Date.parse(inv.due_at), nowMs, hasInvoice: true });
    let paid = false;
    let paidAtMs = nowMs;
    if (inv.transaction_id) {
      const txn = await fetchMayarTransaction(inv.transaction_id).catch(() => null);
      if (txn && String(txn.status ?? "").toLowerCase() === "paid") {
        paid = true;
        const stamp = Date.parse(String(txn.updatedAt ?? txn.createdAt ?? ""));
        if (Number.isFinite(stamp)) paidAtMs = stamp;
      }
    }
    if (!paid) {
      if (phase === "void")
        await db.execute(
          sql`update public.firsty_subscription_invoices set status = 'VOID' where id = ${inv.id}::uuid and status = 'PENDING'`,
        );
      return;
    }
    const upd = await db.execute(sql`
      update public.firsty_subscription_invoices set status = 'PAID', paid_at = ${new Date(paidAtMs).toISOString()}::timestamptz
       where id = ${inv.id}::uuid and status = 'PENDING' returning id`);
    if (upd.rows.length === 0) return;
    inv.status = "PAID";
    await keepSubscription(inv);
  }
  if (inv.status === "PAID" && !inv.finance_posted) {
    try {
      await postTravelFinanceSettlement(
        buildTravelFinanceGatewayPayload({
          orderId: inv.order_id,
          orderNumber: `${inv.public_order_code}-LGN-${inv.due_at.slice(0, 10)}`,
          amount: inv.amount_idr,
          paidAt: Date.now(),
          ...(inv.invoice_id ? { invoiceId: inv.invoice_id } : {}),
          ...(inv.transaction_id ? { transactionId: inv.transaction_id } : {}),
          referenceId: `sub-invoice:${inv.id}`,
        }),
      );
      await db.execute(
        sql`update public.firsty_subscription_invoices set finance_posted = true where id = ${inv.id}::uuid`,
      );
    } catch (error) {
      console.error("[subscription] posting keuangan gagal, dicoba lagi", {
        invoice: inv.id,
        reason: error instanceof Error ? error.message.slice(0, 160) : "unknown",
      });
    }
  }
}

/** Paid: cancel the scheduled stop, or start a fresh subscription if Firsty already ended it. */
async function keepSubscription(inv: OpenInvoice): Promise<void> {
  if (!inv.profile_reference || !inv.esim_reference) return;
  const profile = inv.profile_reference;
  if (inv.sub_status && inv.sub_status !== "terminated" && inv.terminate_action_reference) {
    try {
      await firstyDelete(
        `${path(profile, inv.subscription_reference)}/scheduled-actions/${encodeURIComponent(inv.terminate_action_reference)}`,
        `djiwa-subpaid-${inv.id}`,
      );
    } catch (error) {
      // 409 = already executed: fall through to a fresh start below.
      if (!(error instanceof FirstyApiError && error.status === 409)) throw error;
      inv.sub_status = "terminated";
    }
  }
  if (inv.sub_status === "terminated" && !inv.restarted) {
    const res = await firstyPost<{ data?: { subscriptionReference?: string; status?: string } }>(
      `/profiles/${encodeURIComponent(profile)}/subscriptions`,
      { subscriptionPlanReference: inv.plan_reference, esimReference: inv.esim_reference },
      `djiwa-subrestart-${inv.id}`,
    );
    const ref = res.data?.subscriptionReference;
    if (ref) {
      await db.execute(sql`
        insert into public.firsty_subscriptions
          (subscription_reference, provisioning_order_id, profile_reference, esim_reference, plan_reference, status, price_idr, last_event_at)
        values (${ref}, ${inv.provisioning_order_id}::uuid, ${profile}, ${inv.esim_reference}, ${inv.plan_reference}, ${res.data?.status ?? "pending"}, ${inv.amount_idr}, now())
        on conflict (subscription_reference) do nothing`);
    }
    await db.execute(
      sql`update public.firsty_subscription_invoices set restarted = true where id = ${inv.id}::uuid`,
    );
  }
  await syncFirstySubscription(profile, inv.subscription_reference).catch(() => undefined);
}

/** One pass: bill renewals due soon, then settle what customers paid. Safe to repeat every minute. */
export async function sweepSubscriptionBilling(): Promise<{ invoiced: number; open: number }> {
  let invoiced = 0;
  for (const sub of await liveSubscriptions()) {
    const phase = billingPhase({
      dueAtMs: Date.parse(sub.next_renewal_at),
      nowMs: Date.now(),
      hasInvoice: sub.invoice_id !== null,
    });
    if (phase === "invoice") {
      await createInvoice(sub);
      invoiced += 1;
    }
  }
  const open = await openInvoices();
  for (const inv of open) {
    await settle(inv).catch((error) =>
      console.error("[subscription] settle gagal", {
        invoice: inv.id,
        reason: error instanceof Error ? error.message.slice(0, 160) : "unknown",
      }),
    );
  }
  return { invoiced, open: open.length };
}
