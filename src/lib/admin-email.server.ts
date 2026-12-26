import { z } from "zod";
import { requireAdmin } from "./admin-guard";
import { getAdminEmailHandler } from "./admin-guard.server";
import { recordAdminAction } from "./admin-audit.server";
import { AUTOMATION_KINDS } from "./email-automation";
import { EMAIL_IMAGES, NO_IMAGE, type EmailDraft } from "./email-templates";

const toggleSchema = z.object({
  kind: z.enum(AUTOMATION_KINDS),
  enabled: z.boolean(),
});
const draftSchema = z.object({
  subject: z.string().trim().min(3).max(150),
  preheader: z.string().trim().max(150),
  title: z.string().trim().min(2).max(150),
  body: z.string().trim().min(5).max(5000),
  image: z.string().refine((v) => v === NO_IMAGE || EMAIL_IMAGES.some((i) => i.id === v)),
  ctaLabel: z.string().trim().max(40),
  ctaHref: z.string().trim().max(500),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
const audienceSchema = z.object({
  segment: z.enum(["not_installed", "all_buyers", "members", "custom"]),
  emails: z.array(z.string().max(200)).max(500),
});
const testSchema = z.object({ draft: draftSchema });
const sendSchema = z.object({
  name: z.string().trim().min(2).max(120),
  draft: draftSchema,
  expectedCount: z.number().int().min(1).max(5000),
  ...audienceSchema.shape,
});

export const adminEmailToggleInput = (data: unknown) => toggleSchema.parse(data);
export const adminEmailTestInput = (data: unknown) => testSchema.parse(data);
export const adminEmailBroadcastSendInput = (data: unknown) => sendSchema.parse(data);

export async function readAdminEmailHandler() {
  await requireAdmin();
  const { readEmailAdminOverview } = await import("./email-automation.server");
  return readEmailAdminOverview();
}

export async function toggleAdminEmailAutomationHandler({ data }: { data: unknown }) {
  const input = adminEmailToggleInput(data);
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const { setAutomationEnabled } = await import("./email-automation.server");
  const change = await setAutomationEnabled(input.kind, input.enabled, actor);
  await recordAdminAction({
    actor,
    action: "email_automation_toggle",
    entityType: "email_automation",
    entityId: input.kind,
    reason: input.enabled ? "diaktifkan" : "dimatikan",
    before: { enabled: change.before },
    after: { enabled: change.after },
  });
  return { ok: true as const };
}

export async function sendAdminEmailTestHandler({ data }: { data: unknown }) {
  const input = adminEmailTestInput(data);
  await requireAdmin();
  const actor = await getAdminEmailHandler();
  if (!actor) throw new Error("Email Admin tidak terbaca.");
  const { queueTestEmail } = await import("./email-automation.server");
  const queued = await queueTestEmail({ to: actor, draft: input.draft as EmailDraft });
  if (!queued)
    throw new Error(
      "Email uji tidak bisa dikirim (opt-out atau secret berhenti langganan belum ada).",
    );
  return { ok: true as const, to: actor };
}

export async function sendAdminEmailBroadcastHandler({ data }: { data: unknown }) {
  const input = adminEmailBroadcastSendInput(data);
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const { createBroadcast } = await import("./email-automation.server");
  const result = await createBroadcast({
    name: input.name,
    draft: input.draft as EmailDraft,
    segment: input.segment,
    emails: input.emails,
    expectedCount: input.expectedCount,
    actor,
  });
  await recordAdminAction({
    actor,
    action: "email_broadcast_send",
    entityType: "email_broadcast",
    entityId: result.id,
    reason: `${input.name} → ${input.segment}`,
    after: { recipients: result.recipients, subject: input.draft.subject },
  });
  return result;
}

export async function sendAdminInstallReminderHandler({ data }: { data: unknown }) {
  const { orderId } = z.object({ orderId: z.string().uuid() }).parse(data);
  await requireAdmin();
  const actor = (await getAdminEmailHandler()) ?? "admin";
  const { queueAdminInstallReminder } = await import("./email-automation.server");
  const result = await queueAdminInstallReminder(orderId);
  if (!result.ok) {
    throw new Error(
      result.reason === "not_eligible"
        ? "eSIM ini sudah dipasang atau belum siap, pengingat tidak perlu dikirim."
        : result.reason === "no_email"
          ? "Pelanggan tidak punya email."
          : "Pengingat tidak terkirim (sudah dikirim hari ini, atau pelanggan berhenti langganan).",
    );
  }
  await recordAdminAction({
    actor,
    action: "email_install_reminder",
    entityType: "customer_order",
    entityId: orderId,
    reason: "pengingat pasang eSIM",
  });
  return { ok: true as const };
}
