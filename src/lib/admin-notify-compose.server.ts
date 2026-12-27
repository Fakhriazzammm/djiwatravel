import { randomUUID } from "node:crypto";
import { z } from "zod";
import { pool } from "@/db/client.server";
import { requireAdmin } from "./admin-guard";
import { getAdminEmailHandler } from "./admin-guard.server";
import { recordAdminAction } from "./admin-audit.server";
import { parseRecipientEmails } from "./email-templates";
import { isPushConfigured } from "./push.server";
import { NOTIFY_AUDIENCES, notifyDraftSchema, type NotifyAudience } from "./admin-notify-compose";

const MAX_RECIPIENTS = 300;

const sendSchema = z.object({
  draft: notifyDraftSchema,
  audience: z.enum(NOTIFY_AUDIENCES),
  emails: z.array(z.string().max(200)).max(500),
  expectedCount: z.number().int().min(1).max(MAX_RECIPIENTS),
});
const testSchema = z.object({ draft: notifyDraftSchema });
export const adminNotifySendInput = (data: unknown) => sendSchema.parse(data);
export const adminNotifyTestInput = (data: unknown) => testSchema.parse(data);

/** Customer account ids (Better Auth user ids) for an audience. Guests without an account cannot receive in-app notifications. */
async function resolveSubjects(audience: NotifyAudience, emails: string[]): Promise<string[]> {
  if (audience === "push") {
    const r = await pool.query(
      `select distinct recipient_customer_auth_subject s from customer_push_subscriptions where active`,
    );
    return (r.rows as Array<{ s: string }>).map((x) => x.s);
  }
  if (audience === "members") {
    const r = await pool.query("select auth_user_id s from customer_profiles");
    return (r.rows as Array<{ s: string }>).map((x) => x.s);
  }
  let list = emails.map((e) => e.trim().toLowerCase());
  if (audience === "not_installed" || audience === "all_buyers") {
    const { segmentRecipients } = await import("./email-automation.server");
    list = await segmentRecipients(audience);
  }
  if (!list.length) return [];
  const r = await pool.query(
    "select auth_user_id s from customer_profiles where lower(email) = any($1::text[])",
    [list],
  );
  return (r.rows as Array<{ s: string }>).map((x) => x.s);
}

export async function readAdminNotifyComposeHandler() {
  await requireAdmin();
  const counts = await Promise.all(
    (NOTIFY_AUDIENCES.filter((a) => a !== "custom") as NotifyAudience[]).map(async (audience) => ({
      audience,
      count: (await resolveSubjects(audience, [])).length,
    })),
  );
  const history = await pool.query(
    `select split_part(e.event_key, ':', 2) batch, min(n.title) title, min(n.body) body,
            min(n.action_href) href, count(*)::int recipients,
            min(n.created_at) created_at, min(e.authoritative_source) source,
            coalesce(sum((select count(*) from notification_delivery_attempts d
                           where d.notification_id = n.id and d.status = 'SENT')), 0)::int pushed,
            count(s.read_at)::int read, count(s.clicked_at)::int clicked
       from notification_events e
       join customer_notifications n on n.event_id = e.id
       left join customer_notification_states s on s.notification_id = n.id
        and s.recipient_customer_auth_subject = n.recipient_customer_auth_subject
      where e.event_key like 'admin-msg:%'
      group by 1 order by min(n.created_at) desc limit 100`,
  );

  const { readPwaConfig } = await import("./pwa.server");
  const pwa = await readPwaConfig().catch(() => null);
  return {
    counts,
    pushConfigured: isPushConfigured(),
    pushEnabled: pwa?.config.pushEnabled ?? false,
    max: MAX_RECIPIENTS,
    history: history.rows.map((r) => ({
      batch: r.batch as string,
      title: r.title as string,
      recipients: r.recipients as number,
      pushed: r.pushed as number,
      read: r.read as number,
      clicked: r.clicked as number,
      body: String(r.body ?? ""),
      href: String(r.href ?? "/"),
      createdAt: new Date(r.created_at as string).toISOString(),
      by: String(r.source ?? "").replace(/^admin:/, ""),
    })),
  };
}

async function deliver(
  batch: string,
  subjects: string[],
  draft: z.infer<typeof notifyDraftSchema>,
  actor: string,
) {
  const { createCustomerNotification } = await import("./push.server");
  let created = 0;
  let pushed = 0;
  for (let i = 0; i < subjects.length; i += 10) {
    const results = await Promise.all(
      subjects.slice(i, i + 10).map((subject) =>
        createCustomerNotification({
          subject,
          type: "admin_message",
          title: draft.title,
          body: draft.body,
          href: draft.href,
          eventKey: `admin-msg:${batch}:${subject}`,
          source: `admin:${actor}`,
        }).catch(() => null),
      ),
    );
    for (const r of results) {
      if (r?.created) created += 1;
      pushed += r?.sent ?? 0;
    }
  }
  return { created, pushed };
}

export async function sendAdminNotifyTestHandler({ data }: { data: unknown }) {
  const input = adminNotifyTestInput(data);
  await requireAdmin();
  const actor = await getAdminEmailHandler();
  if (!actor) throw new Error("Email Admin tidak terbaca.");
  const subjects = await resolveSubjects("custom", [actor]);
  if (!subjects.length) {
    throw new Error(
      "Akun Admin ini belum punya akun pelanggan, jadi tidak ada kotak masuk untuk uji.",
    );
  }
  const result = await deliver(`test-${randomUUID()}`, subjects, input.draft, actor);
  return { ok: true as const, ...result };
}

export async function sendAdminNotifyHandler({ data }: { data: unknown }) {
  const input = adminNotifySendInput(data);
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const emails =
    input.audience === "custom" ? parseRecipientEmails(input.emails.join("\n")).emails : [];
  const subjects = [...new Set(await resolveSubjects(input.audience, emails))];
  if (subjects.length !== input.expectedCount) {
    throw new Error(
      `Jumlah penerima berubah menjadi ${subjects.length}. Periksa lagi sebelum kirim.`,
    );
  }
  if (!subjects.length) throw new Error("Tidak ada penerima dengan akun untuk audiens ini.");
  const batch = randomUUID();
  const result = await deliver(batch, subjects, input.draft, actor);
  await recordAdminAction({
    actor,
    action: "notification_broadcast_send",
    entityType: "notification_batch",
    entityId: batch,
    reason: `${input.audience}: ${input.draft.title}`,
    after: { recipients: subjects.length, created: result.created, pushed: result.pushed },
  });
  return { batch, recipients: subjects.length, ...result };
}
