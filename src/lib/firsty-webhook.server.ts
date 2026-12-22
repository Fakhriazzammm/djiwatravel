import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/db/client.server";
import { isFirstySubscriptionEvent } from "@/lib/firsty-subscriptions";
import { syncFirstySubscription } from "@/lib/firsty-subscriptions.server";
import { isFirstyPackageEvent, isMissingTableError } from "@/lib/firsty-packages";
import { syncFirstyPackages } from "@/lib/firsty-packages.server";
import { refreshTravelOrderProvisioning } from "@/lib/esim-provisioning-refresh.server";
import { runDetached } from "@/lib/run-detached.server";
import {
  isFirstyFailureEvent,
  type FirstyWebhookEvent,
  normalizeFirstyEvent,
  verifyFirstySignature,
} from "@/lib/firsty-webhook";

const MAX_BODY_BYTES = 64 * 1024;

function json(body: Record<string, unknown>, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * The Djiwa order a Firsty event belongs to. provider_order_no is `profileReference:esimReference`,
 * so the eSIM reference is its second part; our own external id and the ICCID are fallbacks.
 */
async function findOrderId(event: Pick<FirstyWebhookEvent, "iccid" | "esimReference" | "externalId">) {
  const { iccid, esimReference, externalId } = event;
  if (!iccid && !esimReference && !externalId) return null;
  const rows = await db.execute(sql`
    select p.order_id from public.esim_provisioning_orders p
    where p.provider = 'firsty' and (
      (${esimReference}::text is not null and split_part(p.provider_order_no, ':', 2) = ${esimReference})
      or (${externalId}::text is not null and p.provider_transaction_id = ${externalId})
      or (${iccid}::text is not null and exists (
        select 1 from public.esim_profiles e where e.provisioning_order_id = p.id and e.iccid = ${iccid}))
    ) limit 1`);
  const row = rows.rows[0] as { order_id?: string } | undefined;
  return row?.order_id ?? null;
}

/**
 * The slow part of a delivery, run after the `2xx` is sent. Any throw skips the event-log insert, so a
 * failed unit of work is never recorded as done; with no Firsty retry after a `2xx`, the reconcile timer
 * is the recovery path. The two status writes keep a delivered order READY and never run for other events.
 */
async function processEvent(event: FirstyWebhookEvent, orderId: string | null): Promise<void> {
  if (isFirstySubscriptionEvent(event.type)) {
    // Nudge only: re-read the subscription. Unknown ones (not started from Admin) are ignored.
    if (event.profileReference && event.subscriptionReference) {
      await syncFirstySubscription(event.profileReference, event.subscriptionReference).catch(
        (error: unknown) => {
          if (!isMissingTableError(error)) throw error;
        },
      );
    }
  }

  if (orderId) {
    if (isFirstyFailureEvent(event.type)) {
      // Only an order still being delivered fails; a delivered eSIM that later ends normally
      // must keep its READY order.
      await db.execute(
        sql`update public.esim_provisioning_orders set status = 'FAILED', provider_status = 'FAILED', last_provisioning_error = ${`firsty_${event.type}`}, updated_at = now() where order_id = ${orderId}::uuid and provider = 'firsty' and status <> 'READY'`,
      );
      await db.execute(
        sql`update public.customer_orders set status = 'PROVISIONING_FAILED', updated_at = now() where id = ${orderId}::uuid and status = 'PROVISIONING'`,
      );
    } else {
      // The event is only a nudge: profile and usage are re-read from Firsty, so a forged or
      // reordered event can never write data of its own.
      if (isFirstyPackageEvent(event.type)) {
        // Without migration 095 there is nowhere to store packages: skip, the order refresh still runs.
        await syncFirstyPackages(orderId, "webhook").catch((error: unknown) => {
          if (!isMissingTableError(error)) throw error;
        });
      }
      await refreshTravelOrderProvisioning(orderId, { force: true });
    }
  }

  // Keep ids and types only; activation data never goes into the event log.
  const stored = {
    id: event.id,
    type: event.type,
    createdAt: event.timestamp,
    esimReference: event.esimReference,
    matched: orderId !== null,
  };
  const fingerprint = createHash("sha256").update(`firsty:${event.id}:${event.type}`).digest("hex");
  await db.execute(sql`insert into public.provider_webhook_events(
      provider, notify_id, notify_type, event_fingerprint, payload, processed_at, synced_at
    ) values ('firsty', ${event.id}, ${event.type}, ${fingerprint}, ${JSON.stringify(stored)}::jsonb, now(), now())
    on conflict do nothing`);
}

export async function receiveFirstyWebhook(request: Request): Promise<Response> {
  if (request.method !== "POST") return json({ ok: true, endpoint: "firsty-webhook" });
  const secret = process.env["FIRSTY_WEBHOOK_SECRET"]?.trim();
  if (!secret) return json({ error: "webhook_unconfigured" }, 503);

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody) > MAX_BODY_BYTES) return json({ error: "payload_too_large" }, 413);
  const webhookId = request.headers.get("webhook-id");
  const valid = verifyFirstySignature({
    rawBody,
    webhookId,
    webhookTimestamp: request.headers.get("webhook-timestamp"),
    signatureHeader: request.headers.get("webhook-signature"),
    secret,
  });
  if (!valid || !webhookId) return json({ error: "invalid_signature" }, 401);

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return json({ error: "invalid_payload" }, 400);
  }
  const event = normalizeFirstyEvent(parsed, webhookId);
  if (!event) return json({ error: "invalid_event" }, 400);

  try {
    const seen = await db.execute(
      sql`select 1 from public.provider_webhook_events where provider = 'firsty' and notify_id = ${event.id} and notify_type = ${event.type} limit 1`,
    );
    if (seen.rows.length > 0) return json({ ok: true, duplicate: true });

    const orderId = await findOrderId(event);
    // Our own id but no order yet: the event beat the order response. Answer 503 without recording
    // it or doing background work, so Firsty retries after the order is stored.
    if (!orderId && event.externalId?.startsWith("DJIWA-")) {
      return json({ error: "order_not_stored_yet" }, 503);
    }

    // Answer the 2xx first; the slow reads and writes run detached. Doc: webhooks, "Troubleshooting deliveries".
    runDetached(`firsty-webhook:${event.type}`, () => processEvent(event, orderId));
  } catch (error) {
    console.error("[firsty] webhook processing failed", {
      type: event.type,
      message: error instanceof Error ? error.message.slice(0, 200) : "unknown",
    });
    // A 5xx makes Firsty retry on its schedule instead of dropping the event.
    return json({ error: "webhook_processing_failed" }, 503);
  }
  return json({ ok: true, accepted: true });
}
