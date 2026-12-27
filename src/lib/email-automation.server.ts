import { randomUUID } from "node:crypto";
import { pool } from "@/db/client.server";
import {
  AUTOMATION_KINDS,
  formatIdr,
  installReminderStage,
  renderEmail,
  unsubscribeUrl,
  type AutomationKind,
  type BroadcastSegment,
  type RenderedEmail,
} from "./email-automation";
import {
  EMAIL_TEMPLATES,
  emailHero,
  parseRecipientEmails,
  renderDraft,
  resolveCtaHref,
  type EmailDraft,
} from "./email-templates";

const APP_ORIGIN = (process.env["TRAVEL_PUBLIC_ORIGIN"] ?? "https://djiwatravel.com").replace(
  /\/$/,
  "",
);

/** Shared SQL: the contact email of a customer order (guest access, payment form, or member profile). */
const ORDER_EMAIL_JOINS = `
  left join public.guest_order_access access on access.order_id = o.id
  left join public.customer_order_payment_details payment on payment.order_id = o.id
  left join public.customer_profiles profile on profile.auth_user_id = o.customer_auth_subject`;
const ORDER_EMAIL = "lower(trim(coalesce(access.email, payment.email, profile.email)))";

// "Installed" is the customer's own confirmation; the provider never reports it.
const CONFIRMED_INSTALL = `exists (
  select 1 from public.esim_install_events e
   where e.event = 'customer_confirmed_installed'
     and (e.provisioning_order_id = po.id
          or e.profile_id in (select id from public.esim_profiles where provisioning_order_id = po.id)))`;
const READY_TO_INSTALL = `exists (
  select 1 from public.esim_profiles p
   where p.provisioning_order_id = po.id and p.superseded_at is null
     and p.profile_status = 'READY_TO_INSTALL')`;

export async function readAutomationSettings() {
  const result = await pool.query(
    "select kind, enabled, updated_by, updated_at from public.email_automation_settings",
  );
  const byKind = new Map(
    (result.rows as Array<Record<string, unknown>>).map((row) => [String(row["kind"]), row]),
  );
  return AUTOMATION_KINDS.map((kind) => {
    const row = byKind.get(kind);
    return {
      kind,
      enabled: row?.["enabled"] === true,
      updatedBy: row?.["updated_by"] ? String(row["updated_by"]) : null,
      updatedAt: row?.["updated_at"] ? new Date(String(row["updated_at"])).toISOString() : null,
    };
  });
}

async function isEnabled(kind: AutomationKind) {
  const result = await pool.query(
    "select enabled from public.email_automation_settings where kind = $1",
    [kind],
  );
  return result.rows[0]?.["enabled"] === true;
}

export async function isOptedOut(email: string) {
  const result = await pool.query("select 1 from public.email_optouts where email = $1", [
    email.trim().toLowerCase(),
  ]);
  return result.rows.length > 0;
}

/**
 * Queues one idempotent email. Optional (reminder/broadcast) mail carries an unsubscribe link,
 * respects opt-outs, and is skipped when no unsubscribe secret is configured (fail closed).
 */
export async function queueEmail(input: {
  kind: string;
  key: string;
  email: string;
  subject: string;
  orderId?: string | null;
  broadcastId?: string | null;
  optional: boolean;
  build: (unsubscribeHref: string | null) => RenderedEmail;
}) {
  const email = input.email.trim().toLowerCase();
  if (!email || !email.includes("@")) return false;
  let unsubscribeHref: string | null = null;
  if (input.optional) {
    if (await isOptedOut(email)) return false;
    unsubscribeHref = unsubscribeUrl(APP_ORIGIN, email);
    if (!unsubscribeHref) return false;
  }
  const mail = input.build(unsubscribeHref);
  const result = await pool.query(
    `insert into public.travel_email_outbox
       (idempotency_key, order_id, recipient_email, subject, html_body, text_body, kind, broadcast_id)
     values ($1, $2::uuid, $3, $4, $5, $6, $7, $8::uuid)
     on conflict (idempotency_key) do nothing
     returning id`,
    [
      input.key,
      input.orderId ?? null,
      email,
      input.subject.slice(0, 150),
      mail.html,
      mail.text,
      input.kind,
      input.broadcastId ?? null,
    ],
  );
  return result.rows.length > 0;
}

async function sweepReceipts() {
  if (!(await isEnabled("receipt"))) return 0;
  const rows = await pool.query(
    `select o.id, o.public_order_code, o.total_amount, o.customer_auth_subject, ${ORDER_EMAIL} as email,
            (select string_agg(coalesce(i.package_name_snapshot, i.provider_package_code) || ' ×' || i.quantity, ', ')
               from public.customer_order_items i where i.order_id = o.id) as items
       from public.customer_orders o ${ORDER_EMAIL_JOINS}
      where o.status in ('READY', 'INSTALLED') and o.paid_at > now() - interval '48 hours'
        and not exists (select 1 from public.travel_email_outbox x where x.idempotency_key = 'receipt:' || o.id)
      limit 50`,
  );
  let queued = 0;
  for (const row of rows.rows as Array<Record<string, unknown>>) {
    if (!row["email"]) continue;
    const orderId = String(row["id"]);
    const code = String(row["public_order_code"]);
    const href = `${APP_ORIGIN}${row["customer_auth_subject"] ? `/order/${orderId}` : "/order-status"}`;
    const ok = await queueEmail({
      kind: "receipt",
      key: `receipt:${orderId}`,
      email: String(row["email"]),
      subject: `Struk pesanan ${code} – Djiwa Travel`,
      orderId,
      optional: false,
      build: () =>
        renderEmail({
          hero: emailHero(APP_ORIGIN, "hero"),
          title: "Terima kasih, pembayaranmu sudah kami terima",
          paragraphs: [
            "Ini struk pesanan eSIM kamu. eSIM sudah siap dipasang dari halaman pesanan.",
          ],
          rows: [
            ["Kode pesanan", code],
            ["Produk", String(row["items"] ?? "eSIM")],
            ["Total", formatIdr(Number(row["total_amount"]))],
          ],
          cta: { label: "Buka pesanan", href },
        }),
    });
    if (ok) queued += 1;
  }
  return queued;
}

async function sweepInstallReminders() {
  if (!(await isEnabled("install_reminder"))) return 0;
  const rows = await pool.query(
    `select o.id, o.public_order_code, o.customer_auth_subject, ${ORDER_EMAIL} as email,
            floor(extract(epoch from now() - o.paid_at) / 86400)::int as age_days
       from public.customer_orders o
       join public.esim_provisioning_orders po on po.order_id = o.id ${ORDER_EMAIL_JOINS}
      where o.status = 'READY' and o.paid_at < now() - interval '1 day'
        and o.paid_at > now() - interval '10 days'
        and ${READY_TO_INSTALL} and not ${CONFIRMED_INSTALL}
      limit 100`,
  );
  let queued = 0;
  for (const row of rows.rows as Array<Record<string, unknown>>) {
    const stage = installReminderStage(Number(row["age_days"]));
    if (!stage || !row["email"]) continue;
    const orderId = String(row["id"]);
    const code = String(row["public_order_code"]);
    const href = `${APP_ORIGIN}${row["customer_auth_subject"] ? `/order/${orderId}` : "/order-status"}`;
    const ok = await queueEmail({
      kind: "install_reminder",
      key: `install:${stage}:${orderId}`,
      email: String(row["email"]),
      subject: "eSIM kamu belum dipasang",
      orderId,
      optional: true,
      build: (unsub) =>
        renderEmail({
          hero: emailHero(APP_ORIGIN, "ready"),
          title: "eSIM kamu sudah siap, tinggal dipasang",
          paragraphs: [
            stage === 1
              ? "Pasang eSIM sebelum berangkat supaya begitu mendarat langsung online. Butuh waktu sekitar 2 menit dengan WiFi."
              : "eSIM kamu masih menunggu dipasang. Pasang sekarang selagi ada WiFi, dan hubungi kami kalau ada kendala.",
            `Pesanan: ${code}`,
          ],
          cta: { label: "Pasang eSIM", href },
          unsubscribeHref: unsub,
        }),
    });
    if (ok) queued += 1;
  }
  return queued;
}

const STATUS_COPY: Record<string, { title: string; body: string }> = {
  PAID: {
    title: "Pembayaran diterima",
    body: "Pembayaranmu sudah kami terima dan pesanan segera diproses.",
  },
  PURCHASED: {
    title: "Barang sudah dibeli",
    body: "Barang pesananmu sudah dibelikan oleh tim kami.",
  },
  SHIPPED: { title: "Pesanan dikirim", body: "Pesananmu sedang dalam perjalanan." },
  ARRIVED: {
    title: "Pesanan tiba",
    body: "Pesananmu sudah tiba. Cek detailnya untuk langkah berikutnya.",
  },
  DELIVERED: {
    title: "Pesanan diterima",
    body: "Pesananmu sudah diterima. Terima kasih sudah memakai Djiwa Travel!",
  },
};

async function sweepOrderStatus(kind: "shopping_status" | "shipping_status") {
  if (!(await isEnabled(kind))) return 0;
  const shopping = kind === "shopping_status";
  const table = shopping ? "shopping_orders" : "shipping_orders";
  const statuses = shopping
    ? ["PAID", "PURCHASED", "SHIPPED", "ARRIVED", "DELIVERED"]
    : ["PAID", "SHIPPED", "ARRIVED", "DELIVERED"];
  const rows = await pool.query(
    `select s.id, s.public_code, s.status, s.courier, s.tracking_number, s.customer_auth_subject, lower(trim(p.email)) as email
       from public.${table} s
       join public.customer_profiles p on p.auth_user_id = s.customer_auth_subject
      where s.status = any($1::text[]) and s.updated_at > now() - interval '3 days'
      limit 100`,
    [statuses],
  );
  let queued = 0;
  for (const row of rows.rows as Array<Record<string, unknown>>) {
    const status = String(row["status"]);
    const copy = STATUS_COPY[status];
    if (!copy) continue;
    const id = String(row["id"]);
    const code = String(row["public_code"]);
    const label = shopping ? "Titip Belanja" : "Kirim Barang";
    // In-app + push share the email's switch and once-per-status idempotency.
    if (row["customer_auth_subject"]) {
      const { createCustomerNotification } = await import("./push.server");
      await createCustomerNotification({
        subject: String(row["customer_auth_subject"]),
        type: "order_status",
        title: `${label}: ${copy.title}`,
        body: `${copy.body} Kode ${code}.`,
        href: shopping ? `/titip-belanja/pesanan/${id}` : `/kirim-barang/${id}`,
        eventKey: `${kind}:${status}:${id}`,
        source: "email-automation",
      }).catch(() => undefined);
    }
    if (!row["email"]) continue;
    const href = `${APP_ORIGIN}${shopping ? `/titip-belanja/pesanan/${id}` : `/kirim-barang/${id}`}`;
    const rowsOut: Array<[string, string]> = [["Kode pesanan", code]];
    if (status === "SHIPPED" && row["tracking_number"]) {
      rowsOut.push(
        ["Kurir", String(row["courier"] ?? "-")],
        ["Resi", String(row["tracking_number"])],
      );
    }
    const ok = await queueEmail({
      kind,
      key: `${kind}:${status}:${id}`,
      email: String(row["email"]),
      subject: `${label}: ${copy.title} (${code})`,
      optional: false,
      build: () =>
        renderEmail({
          hero: emailHero(APP_ORIGIN, kind === "shopping_status" ? "active" : "processing"),
          title: copy.title,
          paragraphs: [copy.body],
          rows: rowsOut,
          cta: { label: "Lihat pesanan", href },
        }),
    });
    if (ok) queued += 1;
  }
  return queued;
}

/** Called from the quota alert after the in-app notification is created (same once-per-threshold key). */
export async function queueLowQuotaEmail(input: {
  orderId: string;
  subject: string;
  eventKey: string;
  title: string;
  body: string;
}) {
  if (!(await isEnabled("low_quota"))) return false;
  const found = await pool.query(
    "select lower(trim(email)) as email from public.customer_profiles where auth_user_id = $1 limit 1",
    [input.subject],
  );
  const email = found.rows[0]?.["email"];
  if (typeof email !== "string" || !email) return false;
  return queueEmail({
    kind: "low_quota",
    key: `quota:${input.eventKey}`,
    email,
    subject: input.title,
    orderId: input.orderId,
    optional: true,
    build: (unsub) =>
      renderEmail({
        hero: emailHero(APP_ORIGIN, "low"),
        title: input.title,
        paragraphs: [input.body],
        cta: { label: "Tambah kuota", href: `${APP_ORIGIN}/my-esim/${input.orderId}?topup=1` },
        unsubscribeHref: unsub,
      }),
  });
}

/** One pass of every time-based automation. Safe to run on each timer tick: all keys are idempotent. */
export async function sweepEmailAutomations() {
  const run = async (fn: () => Promise<number>) => fn().catch(() => 0);
  return {
    receipts: await run(sweepReceipts),
    installReminders: await run(sweepInstallReminders),
    shopping: await run(() => sweepOrderStatus("shopping_status")),
    shipping: await run(() => sweepOrderStatus("shipping_status")),
  };
}

export async function setAutomationEnabled(kind: AutomationKind, enabled: boolean, actor: string) {
  const before = await isEnabled(kind);
  await pool.query(
    `insert into public.email_automation_settings (kind, enabled, updated_by, updated_at)
     values ($1, $2, $3, now())
     on conflict (kind) do update set enabled = $2, updated_by = $3, updated_at = now()`,
    [kind, enabled, actor],
  );
  return { before, after: enabled };
}

/** Distinct, opted-in recipient emails for a segment. */
export async function segmentRecipients(segment: BroadcastSegment): Promise<string[]> {
  const sql: Record<BroadcastSegment, string> = {
    not_installed: `select distinct ${ORDER_EMAIL} as email
      from public.customer_orders o
      join public.esim_provisioning_orders po on po.order_id = o.id ${ORDER_EMAIL_JOINS}
     where o.status = 'READY' and ${READY_TO_INSTALL} and not ${CONFIRMED_INSTALL}`,
    all_buyers: `select distinct ${ORDER_EMAIL} as email
      from public.customer_orders o ${ORDER_EMAIL_JOINS}
     where o.status in ('READY', 'INSTALLED')`,
    members: "select distinct lower(trim(email)) as email from public.customer_profiles",
  };
  const result = await pool.query(
    `select email from (${sql[segment]}) r
      where email is not null and email like '%@%'
        and not exists (select 1 from public.email_optouts z where z.email = r.email)
      order by email limit 5000`,
  );
  return (result.rows as Array<{ email: string }>).map((r) => r.email);
}

export type BroadcastAudience = BroadcastSegment | "custom";

export async function createBroadcast(input: {
  name: string;
  draft: EmailDraft;
  segment: BroadcastAudience;
  emails: string[];
  expectedCount: number;
  actor: string;
}) {
  if (!unsubscribeUrl(APP_ORIGIN, "check@example.com")) {
    throw new Error("TRAVEL_UNSUBSCRIBE_SECRET belum dikonfigurasi, broadcast ditahan.");
  }
  if (input.draft.ctaLabel.trim() && !resolveCtaHref(APP_ORIGIN, input.draft.ctaHref)) {
    throw new Error("Tautan tombol harus diawali / atau https://.");
  }
  let recipients: string[];
  if (input.segment === "custom") {
    const parsed = parseRecipientEmails(input.emails.join("\n")).emails;
    if (parsed.length !== input.expectedCount) {
      throw new Error(
        `Jumlah penerima berubah menjadi ${parsed.length}. Periksa lagi sebelum kirim.`,
      );
    }
    const optedOut = await pool.query(
      "select email from public.email_optouts where email = any($1::text[])",
      [parsed],
    );
    const skip = new Set((optedOut.rows as Array<{ email: string }>).map((r) => r.email));
    recipients = parsed.filter((e) => !skip.has(e));
  } else {
    recipients = await segmentRecipients(input.segment);
    // The Admin confirmed a specific audience size; if it moved, make them look again.
    if (recipients.length !== input.expectedCount) {
      throw new Error(
        `Jumlah penerima berubah menjadi ${recipients.length}. Periksa lagi sebelum kirim.`,
      );
    }
  }
  if (!recipients.length)
    throw new Error("Tidak ada penerima yang bisa dikirimi (semua berhenti langganan).");
  const id = randomUUID();
  await pool.query(
    `insert into public.email_broadcasts (id, name, subject, body_text, segment, recipient_count, created_by, draft)
     values ($1::uuid, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
    [
      id,
      input.name,
      input.draft.subject,
      input.draft.body,
      input.segment,
      recipients.length,
      input.actor,
      JSON.stringify(input.draft),
    ],
  );
  let queued = 0;
  for (const email of recipients) {
    const ok = await queueEmail({
      kind: "broadcast",
      key: `broadcast:${id}:${email}`,
      email,
      subject: input.draft.subject,
      broadcastId: id,
      optional: true,
      build: (unsub) => renderDraft(input.draft, APP_ORIGIN, unsub),
    });
    if (ok) queued += 1;
  }
  return { id, recipients: recipients.length, queued };
}

export async function queueTestEmail(input: { to: string; draft: EmailDraft }) {
  if (input.draft.ctaLabel.trim() && !resolveCtaHref(APP_ORIGIN, input.draft.ctaHref)) {
    throw new Error("Tautan tombol harus diawali / atau https://.");
  }
  return queueEmail({
    kind: "test",
    key: `test:${randomUUID()}`,
    email: input.to,
    subject: `[Uji] ${input.draft.subject}`,
    optional: true,
    build: (unsub) => renderDraft(input.draft, APP_ORIGIN, unsub),
  });
}

export async function addOptOut(email: string) {
  await pool.query(
    "insert into public.email_optouts (email) values ($1) on conflict (email) do nothing",
    [email.trim().toLowerCase()],
  );
}

export async function readEmailAdminOverview() {
  const [settings, stats, recent, broadcasts, optouts, blocked, memberCount] = await Promise.all([
    readAutomationSettings(),
    pool.query(
      `select kind, status, count(*)::int as n from public.travel_email_outbox
        where created_at > now() - interval '30 days' group by 1, 2`,
    ),
    pool.query(
      `select id, kind, recipient_email, subject, status, attempt_count, last_error, created_at, sent_at
         from public.travel_email_outbox order by created_at desc limit 25`,
    ),
    pool.query(
      `select id, name, subject, segment, recipient_count, created_by, created_at, draft,
              (select count(*)::int from public.travel_email_outbox o where o.broadcast_id = b.id and o.status = 'sent') as sent,
              (select count(*)::int from public.travel_email_outbox o where o.broadcast_id = b.id and o.status = 'failed') as failed,
              (select count(distinct e.outbox_id)::int from public.travel_email_events e
                 join public.travel_email_outbox o on o.id = e.outbox_id
                where o.broadcast_id = b.id and e.event_type = 'email.opened') as opened,
              (select count(distinct e.outbox_id)::int from public.travel_email_events e
                 join public.travel_email_outbox o on o.id = e.outbox_id
                where o.broadcast_id = b.id and e.event_type = 'email.clicked') as clicked
         from public.email_broadcasts b order by created_at desc limit 100`,
    ),
    pool.query("select count(*)::int as n from public.email_optouts"),
    pool.query(
      `select email, reason, at from (
         select email, 'Berhenti langganan' as reason, created_at as at from public.email_optouts
         union all
         select lower(recipient), case event_type when 'email.complained' then 'Dilaporkan spam'
                                                  when 'email.bounced' then 'Pantulan'
                                                  else 'Ditolak' end, max(occurred_at)
           from public.travel_email_events
          where event_type in ('email.bounced', 'email.complained', 'email.rejected') and recipient is not null
          group by 1, 2
       ) b order by at desc nulls last limit 300`,
    ),
    pool.query("select count(*)::int as n from public.customer_profiles"),
  ]);
  const segments = await Promise.all(
    (["not_installed", "all_buyers", "members"] as const).map(async (segment) => ({
      segment,
      count: (await segmentRecipients(segment)).length,
    })),
  );
  const iso = (v: unknown) => (v ? new Date(String(v)).toISOString() : null);
  return {
    configured: Boolean(
      (process.env["HELIPOD_EMAIL_API_KEY"] || process.env["HELIPOD_API_KEY"]) &&
      process.env["HELIPOD_EMAIL_FROM"],
    ),
    unsubscribeConfigured: Boolean(unsubscribeUrl("https://x", "a@b.c")),
    settings,
    segments,
    optOutCount: Number(optouts.rows[0]?.["n"] ?? 0),
    memberCount: Number(memberCount.rows[0]?.["n"] ?? 0),
    blocked: (blocked.rows as Array<Record<string, unknown>>).map((r) => ({
      email: String(r["email"]),
      reason: String(r["reason"]),
      at: iso(r["at"]),
    })),
    stats: (stats.rows as Array<{ kind: string; status: string; n: number }>).map((r) => ({
      kind: r.kind,
      status: r.status,
      n: r.n,
    })),
    recent: (recent.rows as Array<Record<string, unknown>>).map((r) => ({
      id: String(r["id"]),
      kind: String(r["kind"]),
      to: String(r["recipient_email"]),
      subject: String(r["subject"]),
      status: String(r["status"]),
      attempts: Number(r["attempt_count"]),
      error: r["last_error"] ? String(r["last_error"]) : null,
      createdAt: iso(r["created_at"]) ?? "",
      sentAt: iso(r["sent_at"]),
    })),
    broadcasts: (broadcasts.rows as Array<Record<string, unknown>>).map((r) => ({
      id: String(r["id"]),
      name: String(r["name"]),
      subject: String(r["subject"]),
      segment: String(r["segment"]),
      recipients: Number(r["recipient_count"]),
      sent: Number(r["sent"]),
      failed: Number(r["failed"]),
      opened: Number(r["opened"] ?? 0),
      clicked: Number(r["clicked"] ?? 0),
      draft: (r["draft"] ?? null) as import("./email-templates").EmailDraft | null,
      createdBy: String(r["created_by"]),
      createdAt: iso(r["created_at"]) ?? "",
    })),
  };
}

export type InstallReminderResult =
  { ok: true } | { ok: false; reason: "not_eligible" | "no_email" | "not_sent" };

/**
 * Admin-triggered "pasang eSIM" reminder for one order. Only for a READY eSIM the customer has not
 * confirmed installing; honours opt-outs and sends at most one per order per day.
 */
export async function queueAdminInstallReminder(orderId: string): Promise<InstallReminderResult> {
  const result = await pool.query(
    `select ${ORDER_EMAIL} as email
       from public.customer_orders o
       join public.esim_provisioning_orders po on po.order_id = o.id ${ORDER_EMAIL_JOINS}
      where o.id = $1::uuid and o.status = 'READY' and ${READY_TO_INSTALL} and not ${CONFIRMED_INSTALL}
      limit 1`,
    [orderId],
  );
  const row = result.rows[0] as { email: string | null } | undefined;
  if (!row) return { ok: false, reason: "not_eligible" };
  if (!row.email) return { ok: false, reason: "no_email" };
  const template = EMAIL_TEMPLATES.find((item) => item.id === "pasang-esim");
  if (!template) return { ok: false, reason: "not_sent" };
  const day = new Date().toISOString().slice(0, 10);
  const queued = await queueEmail({
    kind: "install_reminder_manual",
    key: `admin-install-reminder:${orderId}:${day}`,
    email: row.email,
    subject: template.draft.subject,
    orderId,
    optional: true,
    build: (unsub) => renderDraft(template.draft, APP_ORIGIN, unsub),
  });
  return queued ? { ok: true } : { ok: false, reason: "not_sent" };
}
