import { randomUUID } from "node:crypto";
import { requireAdmin } from "./admin-guard";
import { firstyGet, firstyPatch } from "./firsty";
import {
  firstyWebhookStatus,
  wantedFirstyEventTypes,
  type FirstyWebhookEndpoint,
  type FirstyWebhookStatus,
} from "./firsty-webhook-config";

async function read() {
  const [types, endpoints] = await Promise.all([
    firstyGet<{ data?: Array<{ eventType: string }> }>("/catalog/webhook-event-types"),
    firstyGet<{ data?: FirstyWebhookEndpoint[] }>("/management/webhooks"),
  ]);
  const wanted = wantedFirstyEventTypes((types.data ?? []).map((t) => t.eventType));
  const list = endpoints.data ?? [];
  return { wanted, list, status: firstyWebhookStatus(list, wanted) };
}

export async function readFirstyWebhookStatusHandler(): Promise<FirstyWebhookStatus> {
  await requireAdmin();
  return (await read()).status;
}

/**
 * Subscribes our endpoint to every event the handler reads and re-activates it. Only touches an
 * endpoint that already points at our URL: creating one returns a signing secret exactly once,
 * which has to go into FIRSTY_WEBHOOK_SECRET by the operator, never through this screen.
 */
export async function syncFirstyWebhookHandler(): Promise<FirstyWebhookStatus> {
  await requireAdmin();
  const { wanted, list, status } = await read();
  if (status.state !== "gap") return status;
  const ours = list.find((e) => e.webhookEndpointReference === status.reference)!;
  // A fresh key per invocation: a fixed key would replay the first response when a later sync
  // sends a different `eventTypes` body and Firsty would answer `422 idempotency_key_reused`.
  await firstyPatch(
    `/management/webhooks/${encodeURIComponent(status.reference)}`,
    {
      eventTypes: [...new Set([...ours.eventTypes, ...wanted])],
      active: true,
    },
    `djiwa-mgmt-webhook-${status.reference}-${randomUUID()}`,
  );
  return (await read()).status;
}
