import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * TripoSIM Partner API client (server only; credentials come from the environment and never reach
 * the browser). Prices are USD cents; callers convert to the app's 1/10,000 USD "provider units"
 * with `TRIPO_UNITS_PER_CENT` so pricing, snapshots and balance checks stay provider-neutral.
 */
const BASE_URL = "https://api.triposim.com/v1";
export const TRIPO_UNITS_PER_CENT = 100;
const TOKEN_REFRESH_MARGIN_MS = 60_000;

export type TripoPackage = {
  id: string;
  name?: string;
  description?: string;
  destination?: string;
  country_code?: string;
  region?: string;
  type?: "local" | "regional" | "global";
  data_mb?: number | null;
  validity_days?: number;
  has_5g?: boolean;
  supports_topup?: boolean;
  supports_hotspot?: boolean | null;
  fup_daily_mb?: number | null;
  fup_throttle_kbps?: number | null;
  carrier_name?: string | null;
  countries_covered?: Array<string | { country_code?: string; code?: string }>;
  currency?: string;
  price?: number;
  retail_price?: number;
  is_unlimited?: boolean;
  [key: string]: unknown;
};

export type TripoEsim = {
  iccid?: string;
  qrcode?: string;
  qrcode_url?: string;
  install_url?: string;
  smdp_address?: string | null;
  activation_code?: string | null;
  status?: string;
  data_total_mb?: number | null;
  data_used_mb?: number | null;
  data_remaining_mb?: number | null;
  activated_at?: string | null;
  expires_at?: string | null;
  [key: string]: unknown;
};

export type TripoOrder = {
  id?: string;
  status?: string;
  external_reference?: string;
  esims?: TripoEsim[];
  wallet_balance_after?: number;
  [key: string]: unknown;
};

export class TripoError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly httpStatus: number,
    readonly retryable: boolean,
  ) {
    super(`triposim_${code.toLowerCase()}:${message}`);
    this.name = "TripoError";
  }
}

export function tripoConfigured() {
  return Boolean(process.env["TRIPOSIM_CLIENT_ID"] && process.env["TRIPOSIM_CLIENT_SECRET"]);
}

let cachedToken: { value: string; expiresAt: number } | null = null;
let tokenInflight: Promise<string> | null = null;

async function readJson(response: Response) {
  const text = await response.text();
  try {
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return { success: false, error: { code: "INVALID_RESPONSE", message: text.slice(0, 200) } };
  }
}

function toTripoError(payload: Record<string, unknown>, status: number) {
  const error = (payload["error"] ?? {}) as { code?: string; message?: string; retryable?: boolean };
  return new TripoError(
    error.code ?? `HTTP_${status}`,
    error.message ?? "TripoSIM request failed",
    status,
    error.retryable === true || status >= 500 || status === 429,
  );
}

async function fetchToken(): Promise<string> {
  const clientId = process.env["TRIPOSIM_CLIENT_ID"];
  const clientSecret = process.env["TRIPOSIM_CLIENT_SECRET"];
  if (!clientId || !clientSecret) throw new Error("TripoSIM belum dikonfigurasi di server");
  const response = await fetch(`${BASE_URL}/auth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      grant_type: "client_credentials",
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const payload = await readJson(response);
  const data = (payload["data"] ?? payload) as { access_token?: string; expires_in?: number };
  if (!response.ok || !data.access_token) throw toTripoError(payload, response.status);
  cachedToken = {
    value: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 900) * 1000 - TOKEN_REFRESH_MARGIN_MS,
  };
  return data.access_token;
}

async function accessToken(forceRefresh = false) {
  if (!forceRefresh && cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.value;
  tokenInflight ??= fetchToken().finally(() => {
    tokenInflight = null;
  });
  return tokenInflight;
}

type RequestOptions = {
  method?: "GET" | "POST" | "DELETE" | "PATCH";
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  idempotencyKey?: string;
  timeoutMs?: number;
};

export async function tripoRequest<T = Record<string, unknown>>(
  path: string,
  options: RequestOptions = {},
): Promise<{ data: T; meta: Record<string, unknown> }> {
  const url = new URL(`${BASE_URL}${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const token = await accessToken(attempt > 0);
    const response = await fetch(url, {
      method: options.method ?? "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(options.idempotencyKey ? { "Idempotency-Key": options.idempotencyKey } : {}),
      },
      ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 20_000),
    });
    const payload = await readJson(response);
    if (response.status === 401 && attempt === 0) {
      cachedToken = null;
      continue;
    }
    if (!response.ok || payload["success"] === false) throw toTripoError(payload, response.status);
    return {
      data: (payload["data"] ?? {}) as T,
      meta: (payload["meta"] ?? {}) as Record<string, unknown>,
    };
  }
  throw new TripoError("UNAUTHORIZED", "TripoSIM token ditolak", 401, false);
}

/** Packages for one country (ISO-2), region or type; later pages load in parallel after page one. */
export async function fetchTripoPackages(
  query: { country?: string; region?: string; type?: string } = {},
): Promise<TripoPackage[]> {
  const readPage = async (page: number) => {
    const { data, meta } = await tripoRequest<TripoPackage[] | { packages?: TripoPackage[] }>(
      "/packages",
      { query: { ...query, page, limit: 1000 }, timeoutMs: 30_000 },
    );
    return {
      list: Array.isArray(data) ? data : (data.packages ?? []),
      totalPages: Number(meta["total_pages"] ?? 1),
    };
  };
  const first = await readPage(1);
  const lastPage = Math.min(first.totalPages, 40);
  const rest = await Promise.all(
    Array.from({ length: Math.max(lastPage - 1, 0) }, (_, index) => readPage(index + 2)),
  );
  return [...first.list, ...rest.flatMap((page) => page.list)];
}

export async function fetchTripoPackage(id: string): Promise<TripoPackage | null> {
  try {
    const { data } = await tripoRequest<TripoPackage | { package?: TripoPackage }>(
      `/packages/${encodeURIComponent(id)}`,
    );
    const pkg = (data as { package?: TripoPackage }).package ?? (data as TripoPackage);
    return pkg?.id ? pkg : null;
  } catch (error) {
    if (error instanceof TripoError && (error.code === "PACKAGE_NOT_FOUND" || error.httpStatus === 404))
      return null;
    throw error;
  }
}

export async function fetchTripoBalance() {
  const { data } = await tripoRequest<{ balance_cents?: number; currency?: string }>(
    "/account/balance",
  );
  if (typeof data.balance_cents !== "number" || !Number.isFinite(data.balance_cents))
    throw new Error("Saldo TripoSIM tidak terbaca");
  return { balanceCents: data.balance_cents, currency: data.currency ?? "USD" };
}

/** Hosted card checkout that credits the prepaid wallet; the amount is in US cents. */
export async function createTripoWalletTopup(amountCents: number) {
  const { data } = await tripoRequest<{
    checkout_url?: string;
    expires_at?: string;
    reference_id?: string;
    amount_cents?: number;
  }>("/account/topups", { method: "POST", body: { amount_cents: amountCents } });
  if (!data.checkout_url) throw new Error("TripoSIM tidak mengembalikan tautan pembayaran");
  return data;
}

/** A deterministic UUID so a retried provisioning call replays the same Tripo order. */
export function tripoIdempotencyKey(seed: string) {
  const hex = createHash("sha256").update(`djiwa:${seed}`).digest("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `${(8 + (parseInt(hex[16] ?? "0", 16) % 4)).toString(16)}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join("-");
}

export type TripoOrderInput = {
  packageId: string;
  quantity: number;
  externalReference: string;
  maxUnitPriceCents?: number;
};

/**
 * Places one Tripo order. The wallet is debited and the eSIMs are issued synchronously. A repeat
 * call is safe: the idempotency key replays the first answer for 24 h, and the unique external
 * reference makes Tripo refuse a duplicate afterwards, in which case the existing order is read.
 */
export async function placeTripoOrder(input: TripoOrderInput): Promise<TripoOrder> {
  try {
    const { data } = await tripoRequest<TripoOrder | { order?: TripoOrder }>("/orders", {
      method: "POST",
      idempotencyKey: tripoIdempotencyKey(input.externalReference),
      timeoutMs: 45_000,
      body: {
        package_id: input.packageId,
        quantity: input.quantity,
        external_reference: input.externalReference,
        external_reference_unique: true,
        ...(input.maxUnitPriceCents ? { max_unit_price_cents: input.maxUnitPriceCents } : {}),
      },
    });
    // POST /orders wraps the order as `{ order: {...} }`, like GET /orders/{id}.
    return (data as { order?: TripoOrder }).order ?? (data as TripoOrder);
  } catch (error) {
    if (error instanceof TripoError && error.code === "DUPLICATE_EXTERNAL_REFERENCE") {
      const existing = await findTripoOrderByReference(input.externalReference);
      if (existing) return existing;
    }
    throw error;
  }
}

export async function findTripoOrderByReference(reference: string): Promise<TripoOrder | null> {
  const { data } = await tripoRequest<TripoOrder[] | { orders?: TripoOrder[] }>("/orders", {
    query: { external_reference: reference, limit: 5 },
  });
  const list = Array.isArray(data) ? data : (data.orders ?? []);
  const match = list.find((order) => order.external_reference === reference) ?? list[0];
  return match?.id ? fetchTripoOrder(match.id) : null;
}

export async function fetchTripoOrder(orderId: string): Promise<TripoOrder> {
  const { data } = await tripoRequest<TripoOrder | { order?: TripoOrder }>(
    `/orders/${encodeURIComponent(orderId)}`,
  );
  return (data as { order?: TripoOrder }).order ?? (data as TripoOrder);
}

/** Verifies `X-TripoSIM-Signature`: HMAC-SHA256(secret, `${timestamp}.${rawBody}`) in hex. */
export function verifyTripoWebhook(input: {
  rawBody: string;
  timestamp: string | null;
  signatures: Array<string | null>;
  secret: string;
  nowMs?: number;
  toleranceSeconds?: number;
}) {
  const timestamp = Number(input.timestamp);
  if (!Number.isFinite(timestamp)) return false;
  const skew = Math.abs((input.nowMs ?? Date.now()) / 1000 - timestamp);
  if (skew > (input.toleranceSeconds ?? 300)) return false;
  const expected = createHmac("sha256", input.secret)
    .update(`${input.timestamp}.${input.rawBody}`)
    .digest("hex");
  const expectedBuffer = Buffer.from(expected);
  return input.signatures.some((candidate) => {
    if (!candidate) return false;
    const candidateBuffer = Buffer.from(candidate);
    return (
      candidateBuffer.length === expectedBuffer.length &&
      timingSafeEqual(candidateBuffer, expectedBuffer)
    );
  });
}
