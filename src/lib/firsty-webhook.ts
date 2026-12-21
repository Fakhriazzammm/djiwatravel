import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Firsty webhook verification (Standard Webhooks, HMAC-SHA256) and event normalization.
 * Pure: no I/O, so the signature rules can be tested without a server or database.
 */

export const FIRSTY_WEBHOOK_TOLERANCE_SECONDS = 300;

export type FirstySignatureInput = {
  rawBody: string;
  webhookId: string | null;
  webhookTimestamp: string | null;
  signatureHeader: string | null;
  secret: string;
  /** Epoch milliseconds; injectable for tests. */
  now?: number;
};

export function verifyFirstySignature(input: FirstySignatureInput): boolean {
  const { rawBody, webhookId, webhookTimestamp, signatureHeader, secret } = input;
  if (!webhookId || !webhookTimestamp || !signatureHeader || !secret) return false;
  // A malformed or stale timestamp is rejected first, which blunts replays.
  if (!/^\d{1,10}$/.test(webhookTimestamp)) return false;
  const nowSeconds = (input.now ?? Date.now()) / 1000;
  if (Math.abs(nowSeconds - Number(webhookTimestamp)) > FIRSTY_WEBHOOK_TOLERANCE_SECONDS) {
    return false;
  }
  const key = Buffer.from(secret.trim().replace(/^whsec_/, ""), "base64");
  if (key.length === 0) return false;
  const expected = Buffer.from(
    `v1,${createHmac("sha256", key).update(`${webhookId}.${webhookTimestamp}.${rawBody}`).digest("base64")}`,
  );
  // The header may carry several space-separated signatures (rotation window); any match passes.
  return signatureHeader.split(" ").some((candidate) => {
    const received = Buffer.from(candidate);
    return received.length === expected.length && timingSafeEqual(received, expected);
  });
}

export type FirstyWebhookEvent = {
  /** The `webhook-id` header: the delivery's stable id, the same on every retry. */
  id: string;
  type: string;
  timestamp: string | null;
  esimReference: string | null;
  iccid: string | null;
  /** Our own id (provider_transaction_id): externalTransactionId on package events, externalProfileId otherwise. */
  externalId: string | null;
  profileReference: string | null;
  subscriptionReference: string | null;
};

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value : null;

/**
 * Keeps only identifiers and the event type. Activation codes and other profile data are never
 * read from a payload: an event is a nudge, and the data is re-read from the Firsty API.
 */
export function normalizeFirstyEvent(body: unknown, webhookId: string): FirstyWebhookEvent | null {
  if (body === null || typeof body !== "object" || Array.isArray(body)) return null;
  const payload = body as Record<string, unknown>;
  const type = text(payload["type"]);
  if (!type) return null;
  const rawData = payload["data"];
  const data =
    rawData !== null && typeof rawData === "object" && !Array.isArray(rawData)
      ? (rawData as Record<string, unknown>)
      : {};
  return {
    id: webhookId,
    type,
    timestamp: text(payload["timestamp"]),
    esimReference: text(data["esimReference"]),
    iccid: text(data["iccid"]),
    externalId: text(data["externalTransactionId"]) ?? text(data["externalProfileId"]),
    profileReference: text(data["profileReference"]),
    subscriptionReference: text(data["subscriptionReference"]),
  };
}

/** Events that mean the eSIM can no longer be delivered or used. */
export function isFirstyFailureEvent(type: string): boolean {
  return type === "esim.faulted" || type === "esim.lifecycle.terminated";
}
