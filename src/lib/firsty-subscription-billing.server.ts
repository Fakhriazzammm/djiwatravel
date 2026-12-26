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
import { parseFirstyOrderNo } from "./firsty-order";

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
           s.provisioning_order_id, s.next_renewal_at, p.price_idr, p.name as plan_name,
           o.id as order_id, o.public_order_code, o.customer_auth_subject,
           coalesce(cp.email, a.email) as email, coalesce(cp.whatsapp, a.whatsapp) as whatsapp,
           i.id as invoice_id
      from public.firsty_subscriptions s
      join public.firsty_subscription_plans p on p.plan_reference = s.plan_reference
      join public.esim_provisioning_orders po on po.id = s.provisioning_order_id
      join public.customer_orders o on o.id = po.order_id
      left join public.guest_order_access a on a.order_id = o.id
      left join public.customer_profiles cp on cp.auth_user_id = o.customer_auth_subject
      left join public.firsty_subscription_invoices i
        on i.subscription_reference = s.subscription_reference and i.due_at = s.next_renewal_at
     where s.status in ('active', 'suspended') and s.next_renewal_at is not null and p.price_idr > 0`);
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
  kind: string;
  provider_order_no: string | null;
};

async function openInvoices(): Promise<OpenInvoice[]> {
  const r = await db.execute(sql`
    select i.*, po.provider_order_no, o.id as order_id, o.public_order_code, s.profile_reference, s.esim_reference, s.status as sub_status
      from public.firsty_subscription_invoices i
      join public.esim_provisioning_orders po on po.id = i.provisioning_order_id
      join public.customer_orders o on o.id = po.order_id
      left join public.firsty_subscriptions s on s.subscription_reference = i.subscription_reference
     where i.status = 'PENDING' or (i.status = 'PAID' and (not i.finance_posted or (i.kind = 'start' and not i.restarted)))`);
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
    if (inv.kind !== "start") await keepSubscription(inv);
  }
  if (inv.status === "PAID" && inv.kind === "start" && !inv.restarted) {
    // Paid but Firsty refused: keep retrying each sweep, and never block posting the money to finance.
    await startPaidSubscription(inv).catch((error) =>
      console.error("[subscription] mulai langganan setelah bayar gagal, dicoba lagi", {
        invoice: inv.id,
        reason: error instanceof Error ? error.message.slice(0, 160) : "unknown",
      }),
    );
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
          (subscription_reference, provisioning_order_id, profile_reference, esim_reference, plan_reference, status, last_event_at)
        values (${ref}, ${inv.provisioning_order_id}::uuid, ${profile}, ${inv.esim_reference}, ${inv.plan_reference}, ${res.data?.status ?? "pending"}, now())
        on conflict (subscription_reference) do nothing`);
    }
    await db.execute(
      sql`update public.firsty_subscription_invoices set restarted = true where id = ${inv.id}::uuid`,
    );
  }
  await syncFirstySubscription(profile, inv.subscription_reference).catch(() => undefined);
}

/** Paid first period: start the Firsty subscription on the customer's eSIM. Retried each sweep until it sticks. */
async function startPaidSubscription(inv: OpenInvoice): Promise<void> {
  const refs = inv.provider_order_no ? parseFirstyOrderNo(inv.provider_order_no) : null;
  if (!refs) return;
  const res = await firstyPost<{ data?: { subscriptionReference?: string; status?: string } }>(
    `/profiles/${encodeURIComponent(refs.profileReference)}/subscriptions`,
    { subscriptionPlanReference: inv.plan_reference, esimReference: refs.esimReference },
    `djiwa-substart-${inv.id}`,
  );
  const ref = res.data?.subscriptionReference;
  if (!ref) throw new Error("firsty_subscription_no_reference");
  await db.execute(sql`
    insert into public.firsty_subscriptions
      (subscription_reference, provisioning_order_id, profile_reference, esim_reference, plan_reference, status, last_event_at)
    values (${ref}, ${inv.provisioning_order_id}::uuid, ${refs.profileReference}, ${refs.esimReference}, ${inv.plan_reference}, ${res.data?.status ?? "pending"}, now())
    on conflict (subscription_reference) do nothing`);
  await db.execute(
    sql`update public.firsty_subscription_invoices set restarted = true, subscription_reference = ${ref} where id = ${inv.id}::uuid`,
  );
  await syncFirstySubscription(refs.profileReference, ref).catch(() => undefined);
}

/**
 * A customer starts a data subscription on an eSIM they own: one Mayar invoice for the first period.
 * The subscription itself starts only after payment (see startPaidSubscription).
 */
export async function requestSubscriptionStart(input: {
  orderId: string;
  customerAuthSubject: string;
  planReference: string;
}): Promise<{ paymentUrl: string }> {
  const found = await db.execute(sql`
    select po.id as provisioning_id, po.provider_order_no, o.public_order_code,
           coalesce(cp.email, a.email) as email, coalesce(cp.whatsapp, a.whatsapp) as whatsapp,
           p.plan_reference, p.name, p.price_idr, p.active
      from public.customer_orders o
      join public.esim_provisioning_orders po on po.order_id = o.id and po.provider = 'firsty' and po.provider_order_no is not null
      left join public.guest_order_access a on a.order_id = o.id
      left join public.customer_profiles cp on cp.auth_user_id = o.customer_auth_subject
      join public.firsty_subscription_plans p on p.plan_reference = ${input.planReference}
     where o.id = ${input.orderId}::uuid and o.customer_auth_subject = ${input.customerAuthSubject}
     limit 1`);
  const row = found.rows[0] as
    | {
        provisioning_id: string;
        provider_order_no: string;
        public_order_code: string;
        email: string | null;
        whatsapp: string | null;
        plan_reference: string;
        name: string;
        price_idr: number;
        active: boolean;
      }
    | undefined;
  if (!row || !row.active) throw new Error("Paket langganan tidak tersedia.");
  const refs = parseFirstyOrderNo(row.provider_order_no);
  if (!refs) throw new Error("eSIM ini belum bisa berlangganan.");
  if (!row.email) throw new Error("Lengkapi email di profil dulu agar tagihan bisa dikirim.");
  if (row.price_idr <= 0) throw new Error("Paket ini belum punya harga.");
  const live = await db.execute(sql`
    select 1 from public.firsty_subscriptions where profile_reference = ${refs.profileReference} and status <> 'terminated' limit 1`);
  if (live.rows.length > 0) throw new Error("eSIM ini sudah berlangganan.");
  const open = await db.execute(sql`
    select payment_url from public.firsty_subscription_invoices
     where provisioning_order_id = ${row.provisioning_id}::uuid and kind = 'start' and status = 'PENDING' and payment_url is not null limit 1`);
  const existing = (open.rows[0] as { payment_url: string } | undefined)?.payment_url;
  if (existing) return { paymentUrl: existing };
  const dueAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
  const claim = await db.execute(sql`
    insert into public.firsty_subscription_invoices
      (subscription_reference, provisioning_order_id, plan_reference, due_at, amount_idr, kind)
    values (${`start:${row.provisioning_id}`}, ${row.provisioning_id}::uuid, ${row.plan_reference},
            ${dueAt.toISOString()}::timestamptz, ${row.price_idr}, 'start')
    on conflict do nothing returning id`);
  const claimed = claim.rows[0] as { id: string } | undefined;
  if (!claimed) throw new Error("Tagihan sedang dibuat, coba lagi sebentar.");
  try {
    const data = await createMayarInvoice({
      orderId: input.orderId,
      amountIdr: row.price_idr,
      email: row.email,
      whatsapp: row.whatsapp,
      description: `Djiwa ${row.name} ${row.public_order_code} periode pertama`,
    });
    await db.execute(sql`
      update public.firsty_subscription_invoices set invoice_id = ${data.invoiceId},
        transaction_id = ${data.transactionId}, payment_url = ${data.paymentUrl}
       where id = ${claimed.id}::uuid`);
    return { paymentUrl: data.paymentUrl };
  } catch (error) {
    await db.execute(
      sql`delete from public.firsty_subscription_invoices where id = ${claimed.id}::uuid and invoice_id is null`,
    );
    console.error("[subscription] tagihan awal gagal", {
      reason: error instanceof Error ? error.message.slice(0, 160) : "unknown",
    });
    throw new Error("Gagal membuat tagihan. Coba lagi.");
  }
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
