import { createHash } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";
import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";
import { refreshTravelOrderProvisioning } from "@/lib/esim-provisioning-refresh.server";
import { verifyTripoWebhook } from "@/lib/triposim";

const MAX_BODY_BYTES = 64 * 1024;
const SIGNATURE_HEADERS = ["x-triposim-signature", "x-triposim-signature-previous"];

function json(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/** The Djiwa order a TripoSIM event belongs to, found through the provider order id or the ICCID. */
async function findOrderId(data: Record<string, unknown>): Promise<string | null> {
  const orderNo = typeof data["order_id"] === "string" ? data["order_id"] : null;
  const iccid = typeof data["iccid"] === "string" ? data["iccid"] : null;
  if (!orderNo && !iccid) return null;
  const rows = await db.execute(sql`
    select p.order_id from public.esim_provisioning_orders p
    where p.provider = 'triposim' and (
      (${orderNo}::text is not null and p.provider_order_no = ${orderNo})
      or (${iccid}::text is not null and exists (
        select 1 from public.esim_profiles e where e.provisioning_order_id = p.id and e.iccid = ${iccid}))
    ) limit 1`);
  const row = rows.rows[0] as { order_id?: string } | undefined;
  return row?.order_id ?? null;
}

async function receive(request: Request) {
  const secret = process.env["TRIPOSIM_WEBHOOK_SECRET"]?.trim();
  if (!secret) return json({ error: "webhook_unconfigured" }, 503);
  if (request.method !== "POST") return json({ ok: true, endpoint: "triposim-webhook" });

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody) > MAX_BODY_BYTES) return json({ error: "payload_too_large" }, 413);
  const valid = verifyTripoWebhook({
    rawBody,
    timestamp: request.headers.get("x-triposim-timestamp"),
    signatures: SIGNATURE_HEADERS.map((name) => request.headers.get(name)),
    secret,
  });
  if (!valid) return json({ error: "invalid_signature" }, 401);

  let event: Record<string, unknown>;
  try {
    event = record(JSON.parse(rawBody));
  } catch {
    return json({ error: "invalid_payload" }, 400);
  }
  const eventId = typeof event["id"] === "string" ? event["id"] : null;
  const type = typeof event["type"] === "string" ? event["type"] : null;
  if (!eventId || !type) return json({ error: "invalid_event" }, 400);
  if (event["mode"] === "sandbox") return json({ ok: true, ignored: "sandbox" });
  const data = record(event["data"]);

  try {
    const seen = await db.execute(
      sql`select 1 from public.provider_webhook_events where provider = 'triposim' and notify_id = ${eventId} and notify_type = ${type} limit 1`,
    );
    if (seen.rows.length > 0) return json({ ok: true, duplicate: true });

    const orderId = await findOrderId(data);
    if (orderId) {
      if (type === "order.failed") {
        await db.execute(
          sql`update public.esim_provisioning_orders set status = 'FAILED', provider_status = 'FAILED', last_provisioning_error = 'triposim_order_failed', updated_at = now() where order_id = ${orderId}::uuid and provider = 'triposim'`,
        );
        await db.execute(
          sql`update public.customer_orders set status = 'PROVISIONING_FAILED', updated_at = now() where id = ${orderId}::uuid and status = 'PROVISIONING'`,
        );
      } else {
        // The event is only a nudge: the profile and usage are re-read from TripoSIM so a forged or
        // reordered event can never write data of its own.
        await refreshTravelOrderProvisioning(orderId, { force: true });
      }
    }

    // Keep ids and types only; QR codes and activation data never go into the event log.
    const stored = { id: eventId, type, createdAt: event["created_at"] ?? null, orderNo: data["order_id"] ?? null };
    const fingerprint = createHash("sha256").update(`triposim:${eventId}:${type}`).digest("hex");
    await db.execute(sql`insert into public.provider_webhook_events(
        provider, notify_id, notify_type, event_fingerprint, payload, processed_at, synced_at
      ) values ('triposim', ${eventId}, ${type}, ${fingerprint}, ${JSON.stringify(stored)}::jsonb, now(), now())
      on conflict do nothing`);
  } catch (error) {
    console.error("[triposim] webhook processing failed", {
      type,
      message: error instanceof Error ? error.message.slice(0, 200) : "unknown",
    });
    // A 5xx makes TripoSIM retry on its schedule instead of dropping the event.
    return json({ error: "webhook_processing_failed" }, 503);
  }
  return json({ ok: true, accepted: true });
}

export const Route = createFileRoute("/api/webhooks/triposim")({
  server: {
    handlers: {
      GET: ({ request }) => receive(request),
      POST: ({ request }) => receive(request),
    },
  },
});
