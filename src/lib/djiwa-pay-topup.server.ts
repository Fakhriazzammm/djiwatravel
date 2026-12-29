import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { CanonicalCustomerIdentity } from "./customer-identity.fn";
import { DJIWA_TRAVEL_SOURCE_APP } from "./wallet-scope";

const topupInputSchema = z.object({
  amount: z.number().finite(),
  idempotencyKey: z.string().trim().min(16).max(128),
});

const canonicalResponseSchema = z.object({
  success: z.boolean().optional(),
  topup_id: z.string().min(1),
  invoice_id: z.string().min(1),
  invoice_url: z.string().url(),
  status: z.literal("pending"),
});

export type DjiwaPayTopup = z.infer<typeof canonicalResponseSchema>;

/** The browser amount is never sent until this server-side check succeeds. */
export function validateTopupAmount(amount: number) {
  if (!Number.isSafeInteger(amount) || amount < 1000) {
    throw new Error("Nominal top up minimal Rp1.000 dan harus berupa rupiah bulat");
  }
  return amount;
}

export function parseCanonicalTopupResponse(raw: unknown): DjiwaPayTopup {
  // The canonical service wraps the payload as { success, result: {...} }; accept both shapes.
  const body =
    raw &&
    typeof raw === "object" &&
    "result" in raw &&
    raw.result &&
    typeof raw.result === "object"
      ? raw.result
      : raw;
  const parsed = canonicalResponseSchema.safeParse(body);
  if (!parsed.success) throw new Error("Respons invoice Djiwa Pay tidak valid");
  return parsed.data;
}

function canonicalWalletUrl() {
  const value = process.env["DJIWA_PAY_CUSTOMER_WALLET_URL"]?.trim();
  if (!value) throw new Error("Top up Djiwa Pay belum dikonfigurasi untuk Djiwa Travel");
  const url = new URL(value);
  if (url.protocol !== "https:") throw new Error("Endpoint Djiwa Pay harus menggunakan HTTPS");
  return url.toString();
}

function publicOrigin() {
  const origin = process.env["DJIWA_TRAVEL_PUBLIC_ORIGIN"]?.trim() || "https://djiwatravel.com";
  const url = new URL(origin);
  if (url.protocol !== "https:") throw new Error("Origin Djiwa Travel harus menggunakan HTTPS");
  return url.origin;
}

export class CanonicalIdentityConfigurationError extends Error {
  constructor() {
    super("Top up Djiwa Pay belum memiliki pemetaan identitas customer yang terverifikasi");
    this.name = "CanonicalIdentityConfigurationError";
  }
}

export async function resolveVerifiedCanonicalCustomerSourceId(
  user: { email: string },
  cookie?: string | null,
) {
  return (await resolveVerifiedCanonicalCustomerIdentity(user, cookie)).sourceId;
}

export async function resolveVerifiedCanonicalCustomerIdentity(
  user: { email: string },
  cookie?: string | null,
): Promise<CanonicalCustomerIdentity> {
  try {
    // Call the server resolver directly: this runs inside an HTTP route handler, where a nested
    // server-function RPC has no request context and always failed.
    const { resolveCanonicalCustomerIdentity } = await import("./customer-identity.server");
    return await resolveCanonicalCustomerIdentity(user.email, cookie ?? "");
  } catch {
    throw new CanonicalIdentityConfigurationError();
  }
}

export function canonicalTopupPayload(input: {
  amount: number;
  idempotencyKey: string;
  canonicalCustomerIdentity: CanonicalCustomerIdentity;
}) {
  return {
    action: "topup",
    amount: validateTopupAmount(input.amount),
    idempotencyKey: input.idempotencyKey,
    // The canonical source id was resolved and ownership-validated server-side.
    sourceId: input.canonicalCustomerIdentity.sourceId,
    email: input.canonicalCustomerIdentity.email,
    // Server-resolved provenance so the canonical service can attribute this
    // top-up to Djiwa Travel; never taken from the browser.
    sourceApp: DJIWA_TRAVEL_SOURCE_APP,
    origin: publicOrigin(),
  } as const;
}

async function createDjiwaPayTopupForAuthenticatedUser(
  user: { email: string },
  cookie: string | null,
  rawInput: unknown,
) {
  const data = topupInputSchema.parse(rawInput);
  const canonicalCustomerIdentity = await resolveVerifiedCanonicalCustomerIdentity(user, cookie);
  const payload = canonicalTopupPayload({
    amount: data.amount,
    idempotencyKey: data.idempotencyKey,
    canonicalCustomerIdentity,
  });

  const response = await fetch(canonicalWalletUrl(), {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify(payload),
  });
  const raw = await response.json().catch(() => null);
  if (!response.ok) {
    // Pay answers either {error: "text"} or {error: {code, message}}.
    const err = raw && typeof raw === "object" && "error" in raw ? raw.error : null;
    const message =
      typeof err === "string"
        ? err
        : err && typeof err === "object" && "message" in err && typeof err.message === "string"
          ? err.message
          : "Top up belum dapat dibuat. Coba lagi.";
    throw new Error(message);
  }
  return parseCanonicalTopupResponse(raw);
}

async function createDjiwaPayTopupForCookie(cookie: string | null, rawInput: unknown) {
  // Authenticate before parsing browser input or contacting any wallet service.
  const { authenticateCustomerCookie } = await import("./customer-session.server");
  const user = await authenticateCustomerCookie(cookie ?? "");
  return createDjiwaPayTopupForAuthenticatedUser(user, cookie, rawInput);
}

/** Plain request implementation for manually declared HTTP route handlers. */
export async function createDjiwaPayTopupForRequest(request: Request) {
  const cookie = request.headers.get("cookie");
  // Keep authentication ahead of body parsing and all wallet-side effects.
  const { authenticateCustomerCookie } = await import("./customer-session.server");
  const user = await authenticateCustomerCookie(cookie ?? "");
  return createDjiwaPayTopupForAuthenticatedUser(user, cookie, await request.json());
}

export const createDjiwaPayTopup = createServerFn({ method: "POST" })
  .validator(topupInputSchema)
  .handler(async ({ data }) => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    return createDjiwaPayTopupForCookie(getRequestHeader("cookie") ?? null, data);
  });

export const djiwaPayTopupContract = {
  auth: "Better Auth session is required; sourceId and email are never accepted from the browser",
  canonicalIdentity:
    "A verified per-user server-side mapping is required; Better Auth user.id is never used as sourceId",
  canonicalIdentityContract:
    "DJIWA_PAY_CUSTOMER_SOURCE_ID names a resolved mapping contract only, never a shared env value or browser input",
  canonicalEndpoint: "DJIWA_PAY_CUSTOMER_WALLET_URL (HTTPS only), server-side only",
  canonicalAction: "POST { action: topup, sourceId, email, amount, idempotencyKey, origin }",
  settlement: "pending until the canonical Mayar webhook settles customer_wallet_topups",
} as const;
