import { createHmac } from "node:crypto";

const BASE = "https://api.djiwatentram.web.id/api/customer";
const ENDPOINT = `${BASE}/travel-domain-payment`;
const RESELLER_ENDPOINT = `${BASE}/travel-reseller-payment`;

export type DomainPayOutcome =
  | { kind: "ok"; transactionId: string }
  | { kind: "insufficient_balance" }
  | { kind: "blocked" }
  | { kind: "unauthorized" }
  | { kind: "unknown" };

async function call(
  body: Record<string, unknown>,
  cookie: string,
  endpoint: string = ENDPOINT,
): Promise<DomainPayOutcome> {
  const secret = process.env["DJIWA_TRAVEL_WALLET_PAYMENT_SECRET"]?.trim() ?? "";
  if (Buffer.byteLength(secret, "utf8") < 32) return { kind: "unknown" };
  const raw = JSON.stringify(body);
  const timestamp = String(Date.now());
  const signature = createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest("hex");
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        ...(cookie ? { cookie } : {}),
        "x-travel-timestamp": timestamp,
        "x-travel-signature": signature,
      },
      body: raw,
      signal: AbortSignal.timeout(15_000),
    });
    const j = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (res.status === 200 && j?.["success"] === true)
      return { kind: "ok", transactionId: String(j["transactionId"] ?? j["status"] ?? "") };
    if (res.status === 409 && j?.["error"] === "INSUFFICIENT_BALANCE")
      return { kind: "insufficient_balance" };
    if (res.status === 423) return { kind: "blocked" };
    if (res.status === 401 || res.status === 403) return { kind: "unauthorized" };
    return { kind: "unknown" };
  } catch {
    return { kind: "unknown" };
  }
}

/** Debit the signed-in reseller's wallet. Idempotent per domain order id. */
export const chargeDomainOrder = (domainOrderId: string, amount: number, cookie: string) =>
  call({ action: "charge", domainOrderId, amount }, cookie);

/** Return exactly the original debit. Signed server-to-server; idempotent. */
export const refundDomainOrder = (domainOrderId: string) =>
  call({ action: "refund", domainOrderId }, "");

/** Debit the reseller's deposit for a store sale. Server-signed: the buyer is a guest with no session. */
export const chargeResellerStoreOrder = (orderId: string, customerId: string, amount: number) =>
  call({ action: "charge", orderId, customerId, amount }, "", RESELLER_ENDPOINT);

export const refundResellerStoreOrder = (orderId: string) =>
  call({ action: "refund", orderId }, "", RESELLER_ENDPOINT);
