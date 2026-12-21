import { CANONICAL_HOST } from "./canonical-host";

/** The one URL Firsty must deliver to (src/routes/api.webhooks.firsty.ts). */
export const FIRSTY_WEBHOOK_URL = `https://${CANONICAL_HOST}/api/webhooks/firsty`;

export type FirstyWebhookEndpoint = {
  webhookEndpointReference: string;
  url: string;
  eventTypes: string[];
  active?: boolean;
};

/** The handler reads eSIM lifecycle and package events; every other event type is ignored noise. */
export function wantedFirstyEventTypes(all: readonly string[]): string[] {
  return all.filter((type) => type.startsWith("esim.") || type.startsWith("package."));
}

export type FirstyWebhookStatus =
  | { state: "missing" }
  | {
      state: "ok" | "gap";
      reference: string;
      active: boolean;
      missing: string[];
    };

/** Compares the endpoint pointing at our URL with the events we want. Pure, so it is testable. */
export function firstyWebhookStatus(
  endpoints: readonly FirstyWebhookEndpoint[],
  wanted: readonly string[],
  url = FIRSTY_WEBHOOK_URL,
): FirstyWebhookStatus {
  const ours = endpoints.find((e) => e.url.replace(/\/+$/, "") === url);
  if (!ours) return { state: "missing" };
  const have = new Set(ours.eventTypes);
  const missing = wanted.filter((type) => !have.has(type));
  const active = ours.active !== false;
  return {
    state: missing.length === 0 && active ? "ok" : "gap",
    reference: ours.webhookEndpointReference,
    active,
    missing,
  };
}
