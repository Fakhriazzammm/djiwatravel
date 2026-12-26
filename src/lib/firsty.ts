import { RESELLER_CONFIG } from "./reseller-config";

/**
 * Firsty provider client — server only.
 *
 * Firsty is a prepaid-balance reseller: we pay a fixed cost per eSIM, a monthly fee per eSIM in
 * service, and a price per GB in the country where the data is used. The per-GB rates and the
 * fixed costs come from the billing API, the plans from the catalogue API; there is no per-plan
 * price, so `firsty-catalog.ts` builds one from the plan's own data volume.
 *
 * Credentials, tokens and API bases live in the environment and never reach the browser. The
 * token is cached per base URL and reused until shortly before it expires.
 */

export const FIRSTY_TEST_BASE_URL = "https://connect.test.firsty.app/api/v3";
export const FIRSTY_LIVE_BASE_URL = "https://connect.firsty.app/api/v3";

export type FirstyEnvironment = "test" | "live";

export function firstyEnvironment(): FirstyEnvironment {
  return process.env["FIRSTY_ENVIRONMENT"]?.trim().toLowerCase() === "live" ? "live" : "test";
}

export function firstyBaseUrl(): string {
  const configured = process.env["FIRSTY_API_BASE_URL"]?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return firstyEnvironment() === "live" ? FIRSTY_LIVE_BASE_URL : FIRSTY_TEST_BASE_URL;
}

function firstyCredentials(): { clientId: string; clientSecret: string } {
  const clientId = process.env["FIRSTY_CLIENT_ID"]?.trim() ?? "";
  const clientSecret = process.env["FIRSTY_CLIENT_SECRET"]?.trim() ?? "";
  if (!clientId || !clientSecret) {
    throw new Error(
      "Kredensial Firsty belum lengkap: FIRSTY_CLIENT_ID / FIRSTY_CLIENT_SECRET harus diisi di server",
    );
  }
  return { clientId, clientSecret };
}

export type FirstyPlan = {
  planReference: string;
  name: string;
  type: string;
  allowance: {
    unit: string;
    count: number;
    speedKbps?: number;
    throttle?: { count: number; speedKbps: number };
  };
  validity: { unit: string; count: number };
  renewal: { unit: string; count: number } | null;
  alignment: string;
  coverage: { regionName: string; countryCodes: string[] };
  recurring: boolean;
};

export type FirstyFixedCost = {
  costTypeCode: string;
  eurCents: number;
  clientOverride?: boolean;
};

export type FirstyDataUsageRate = {
  countryCode: string;
  eurPerGb: string;
  clientOverride?: boolean;
};

export type FirstyPriceList = {
  /** EUR → IDR rate the cost was priced with, read live alongside the rate card. */
  eurToIdr: number;
  on: string;
  fixedCosts: FirstyFixedCost[];
  dataUsageRates: FirstyDataUsageRate[];
};

export type FirstyBalance = {
  /** Spendable balance in EUR, after reservations. */
  availableEur: number;
  reservedEur: number;
  updatedAt: string;
};

const TOKEN_EXPIRY_MARGIN_MS = 60_000;
const DEFAULT_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

// Firsty documents that a write can take up to a minute while it waits on the network
// (errors-and-retries), so a shorter write timeout would turn a success into an unknown outcome;
// writes get 65 s, reads 20 s and the token exchange 15 s. Both the fetch and the body read share
// one signal per attempt. RETRY_BUDGET_MS caps the whole call so one stuck request cannot hold the
// 5 minute provisioning lease in `mayar-provisioning.server.ts` (4 x 65 s + backoff <= ~11 s ~ 271 s).
export const WRITE_TIMEOUT_MS = 65_000;
export const READ_TIMEOUT_MS = 20_000;
export const TOKEN_TIMEOUT_MS = 15_000;
export const RETRY_BUDGET_MS = 280_000;

const tokenCache = new Map<string, { token: string; expiresAtMs: number }>();
const inflightTokens = new Map<string, Promise<string>>();

async function requestToken(baseUrl: string): Promise<string> {
  const { clientId, clientSecret } = firstyCredentials();
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: clientId,
    client_secret: clientSecret,
  });
  const response = await fetch(`${baseUrl}/auth/token`, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
    signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Firsty token ${response.status}: ${text.slice(0, 200)}`);
  }
  const parsed = JSON.parse(text) as { access_token?: unknown; expires_in?: unknown };
  const token = typeof parsed.access_token === "string" ? parsed.access_token : "";
  if (!token) throw new Error("Firsty token tidak berisi access_token");
  const expiresInSec = Number(parsed.expires_in);
  const ttlMs =
    Number.isFinite(expiresInSec) && expiresInSec > 0 ? expiresInSec * 1000 : DEFAULT_TOKEN_TTL_MS;
  tokenCache.set(baseUrl, {
    token,
    expiresAtMs: Date.now() + Math.max(ttlMs - TOKEN_EXPIRY_MARGIN_MS, 1_000),
  });
  return token;
}

/** One cached bearer token per base URL; concurrent callers wait for the same exchange. */
export async function firstyAccessToken(baseUrl = firstyBaseUrl()): Promise<string> {
  const cached = tokenCache.get(baseUrl);
  if (cached && cached.expiresAtMs > Date.now()) return cached.token;
  const pending = inflightTokens.get(baseUrl);
  if (pending) return pending;
  const request = requestToken(baseUrl).finally(() => inflightTokens.delete(baseUrl));
  inflightTokens.set(baseUrl, request);
  return request;
}

/** An API error with the status and the `code` Firsty documents (errors-and-retries). */
export class FirstyApiError extends Error {
  constructor(
    readonly method: string,
    readonly path: string,
    readonly status: number,
    readonly code: string | null,
    body: string,
  ) {
    super(`Firsty ${method} ${path} ${status}: ${body.slice(0, 200)}`);
    this.name = "FirstyApiError";
  }
  /** 402: the Firsty balance is below the minimum; retrying fails until someone tops up. */
  get isBalanceLow(): boolean {
    return this.status === 402;
  }
  /**
   * A 5xx or a transport failure that threw before any answer arrived: the request may or may
   * not have been stored, so a write has to be repeated with the same idempotency key.
   */
  get isUnknownOutcome(): boolean {
    return this.status === 0 || this.status >= 500;
  }
}

const MAX_ATTEMPTS = 4;

/** Seconds from Retry-After, else exponential backoff with jitter (429, and 423 for the same key). */
export function firstyRetryDelayMs(
  attempt: number,
  retryAfter: string | null,
  random = Math.random,
): number {
  const seconds = Number(retryAfter);
  if (retryAfter !== null && Number.isFinite(seconds) && seconds >= 0)
    return Math.min(seconds, 30) * 1000;
  return Math.min(500 * 2 ** attempt, 8000) * (0.5 + random() / 2);
}

/**
 * A retry is scheduled only while the whole call still fits the budget: the time already spent,
 * the next attempt's own timeout and the backoff delay must stay under RETRY_BUDGET_MS. Going over
 * turns the call into an unknown-outcome error instead of overrunning the 5 minute provisioning
 * lease in `mayar-provisioning.server.ts`.
 */
function retryBudgetExhausted(startMs: number, timeoutMs: number, delayMs: number): boolean {
  return Date.now() - startMs + timeoutMs + delayMs > RETRY_BUDGET_MS;
}

/** A repeat-safe transport failure/timeout: status 0 so callers reconcile, `isUnknownOutcome` true. */
function firstyUnknownOutcome(method: string, path: string, detail: string): FirstyApiError {
  return new FirstyApiError(method, path, 0, "unknown_outcome", detail);
}

async function firstyRequest<T>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  init: {
    query?: Record<string, string | number | undefined>;
    body?: unknown;
    idempotencyKey?: string;
  },
): Promise<T> {
  // An unknown-outcome write is repeated with the same key (errors-and-retries, "Repeating a
  // write"). A non-GET without a key can never be repeated safely, so it is a programming error
  // and is rejected before any network call.
  if (method !== "GET" && !init.idempotencyKey) {
    throw new Error(
      `Firsty ${method} ${path} needs an idempotency key: never retry a keyless write`,
    );
  }
  const baseUrl = firstyBaseUrl();
  const url = new URL(`${baseUrl}${path}`);
  for (const [key, value] of Object.entries(init.query ?? {})) {
    if (value === undefined) continue;
    const text = `${value}`.trim();
    if (text !== "") url.searchParams.set(key, text);
  }
  const timeoutMs = method === "GET" ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS;
  const startMs = Date.now();
  let refreshed = false;
  for (let attempt = 0; ; attempt += 1) {
    const token = await firstyAccessToken(baseUrl);
    const headers: Record<string, string> = {
      accept: "application/json",
      authorization: `Bearer ${token}`,
    };
    if (method !== "GET") {
      headers["content-type"] = "application/json";
      if (init.idempotencyKey) headers["x-idempotency-key"] = init.idempotencyKey;
    }
    let response: Response;
    let text: string;
    try {
      response = await fetch(url, {
        method,
        headers,
        signal: AbortSignal.timeout(timeoutMs),
        ...(method !== "GET" ? { body: JSON.stringify(init.body) } : {}),
      });
      // 401: fetch a new token once. If that fails too the credentials are wrong.
      if (response.status === 401 && !refreshed) {
        refreshed = true;
        tokenCache.delete(baseUrl);
        continue;
      }
      // 429 is answered before a keyed request is stored and 423 means the same keyed request is
      // still running; 5xx may or may not have stored the request. All three, and a transport
      // failure or timeout caught below, are safe to repeat with the same key. Only writes carry
      // a key, so the 423 branch can never fire for a GET; a read still retries a 5xx.
      const retryable =
        response.status === 429 ||
        (response.status === 423 && method !== "GET") ||
        response.status >= 500;
      if (retryable && attempt < MAX_ATTEMPTS - 1) {
        const delay = firstyRetryDelayMs(attempt, response.headers.get("retry-after"));
        if (retryBudgetExhausted(startMs, timeoutMs, delay)) {
          throw firstyUnknownOutcome(
            method,
            path,
            "Firsty retry budget exhausted before the next attempt",
          );
        }
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      // Read the body inside the same try so a stalled body is aborted by the timeout too.
      text = await response.text();
    } catch (error) {
      // The connection failed before an answer arrived, or the timeout/abort cut the request or
      // its body short (fetch TypeError, AbortError, TimeoutError, or the budget marker above).
      // The outcome is unknown: repeat with the same key while attempts remain, then report it as
      // status 0 so callers can reconcile.
      if (error instanceof FirstyApiError) throw error;
      if (attempt < MAX_ATTEMPTS - 1) {
        const delay = firstyRetryDelayMs(attempt, null);
        if (!retryBudgetExhausted(startMs, timeoutMs, delay)) {
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
      }
      throw firstyUnknownOutcome(
        method,
        path,
        error instanceof Error ? error.message : String(error),
      );
    }
    if (!response.ok) {
      let code: string | null = null;
      try {
        const parsed = JSON.parse(text) as { code?: unknown };
        code = typeof parsed.code === "string" ? parsed.code : null;
      } catch {
        // not a problem body
      }
      throw new FirstyApiError(method, path, response.status, code, text);
    }
    return JSON.parse(text) as T;
  }
}

export function firstyGet<T>(
  path: string,
  query: Record<string, string | number | undefined> = {},
): Promise<T> {
  return firstyRequest<T>("GET", path, { query });
}

/**
 * PATCH with a mandatory `x-idempotency-key`. Firsty caches a keyed request for 48 hours: the same
 * key with the same body returns the cached answer, the same key with a different body is refused
 * `422 idempotency_key_reused`, and a repeat while the first request is still running is `423` and
 * safe to retry with the same key. Callers use a fresh key per invocation (see
 * `admin-firsty-esim.server.ts`) so an independent repeat of a lifecycle action is not collapsed
 * into the first request's cached answer.
 */
export function firstyPatch<T>(path: string, body: unknown, idempotencyKey: string): Promise<T> {
  return firstyRequest<T>("PATCH", path, { body, idempotencyKey });
}

/** POST with a mandatory idempotency key: a retried order returns the first answer instead of a second eSIM. */
export function firstyPost<T>(path: string, body: unknown, idempotencyKey: string): Promise<T> {
  return firstyRequest<T>("POST", path, { body, idempotencyKey });
}

/** DELETE with a mandatory idempotency key (cancelling a scheduled subscription action). */
export function firstyDelete<T>(path: string, idempotencyKey: string): Promise<T> {
  return firstyRequest<T>("DELETE", path, { idempotencyKey });
}

const CATALOG_TTL_MS = 30 * 60 * 1000;
const PRICE_LIST_TTL_MS = 30 * 60 * 1000;

type Cached<T> = { at: number; value: T };
let planCache: Cached<FirstyPlan[]> | null = null;
let priceListCache: Cached<FirstyPriceList> | null = null;

function fresh<T>(cache: Cached<T> | null, ttlMs: number, now: number): T | null {
  return cache && now - cache.at < ttlMs ? cache.value : null;
}

/**
 * Every plan in the catalogue, read once and reused. The catalogue changes on Firsty's schedule,
 * not ours, and its `countryCode` filter is not trustworthy for regional plans, so the whole feed
 * is kept and filtered locally.
 */
export async function fetchFirstyPlans(options: { now?: number } = {}): Promise<FirstyPlan[]> {
  const now = options.now ?? Date.now();
  const cached = fresh(planCache, CATALOG_TTL_MS, now);
  if (cached) return cached;
  const plans: FirstyPlan[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 100; page += 1) {
    const body = await firstyGet<{
      data?: FirstyPlan[];
      pagination?: { hasMore?: boolean; nextCursor?: string | null };
    }>("/catalog/packages", { limit: 100, cursor });
    const batch = Array.isArray(body.data) ? body.data : [];
    plans.push(...batch.filter(isFirstyPlan));
    const next = body.pagination?.nextCursor ?? null;
    if (!body.pagination?.hasMore || !next || next === cursor) break;
    cursor = next;
  }
  planCache = { at: now, value: plans };
  return plans;
}

export function firstyPlansForCountry(plans: FirstyPlan[], countryCode?: string): FirstyPlan[] {
  const code = countryCode?.trim().toUpperCase();
  if (!code) return plans;
  return plans.filter((plan) =>
    plan.coverage.countryCodes.some((covered) => covered.toUpperCase() === code),
  );
}

const FX_URL = "https://api.frankfurter.dev/v1/latest?base=EUR&symbols=IDR";
const FX_TTL_MS = 30 * 60 * 1000;
let fxCache: Cached<number> | null = null;

/** Live EUR → IDR (ECB reference rate). A stale rate beats none, but with no rate at all we refuse to price. */
export async function fetchEurToIdr(options: { now?: number } = {}): Promise<number> {
  const now = options.now ?? Date.now();
  const cached = fresh(fxCache, FX_TTL_MS, now);
  if (cached) return cached;
  try {
    const response = await fetch(FX_URL, { signal: AbortSignal.timeout(8_000) });
    const body = (await response.json()) as { rates?: { IDR?: unknown } };
    const rate = Number(body.rates?.IDR);
    if (!response.ok || !Number.isFinite(rate) || rate <= 0) throw new Error("kurs tidak valid");
    fxCache = { at: now, value: rate };
    return rate;
  } catch (error) {
    if (fxCache) return fxCache.value;
    throw new Error(
      `Kurs EUR/IDR tidak terbaca: ${error instanceof Error ? error.message : "gagal"}`,
    );
  }
}

export async function fetchFirstyPriceList(
  options: { now?: number } = {},
): Promise<FirstyPriceList> {
  const now = options.now ?? Date.now();
  const cached = fresh(priceListCache, PRICE_LIST_TTL_MS, now);
  if (cached) return cached;
  const [body, eurToIdr] = await Promise.all([
    firstyGet<{ data?: Partial<FirstyPriceList> }>("/billing/prices"),
    fetchEurToIdr({ now }),
  ]);
  const value: FirstyPriceList = {
    eurToIdr,
    on: typeof body.data?.on === "string" ? body.data.on : "",
    fixedCosts: Array.isArray(body.data?.fixedCosts) ? body.data.fixedCosts : [],
    dataUsageRates: Array.isArray(body.data?.dataUsageRates) ? body.data.dataUsageRates : [],
  };
  priceListCache = { at: now, value };
  return value;
}

export async function fetchFirstyPlan(
  planReference: string,
  options: { now?: number } = {},
): Promise<FirstyPlan | null> {
  const reference = planReference.trim();
  if (!reference) return null;
  const plans = await fetchFirstyPlans(options);
  return plans.find((plan) => plan.planReference.trim() === reference) ?? null;
}

export async function fetchFirstyBalance(): Promise<FirstyBalance> {
  const body = await firstyGet<{
    data?: { balance?: unknown; reserved?: unknown; updatedAt?: unknown };
  }>("/billing", { limit: 1 });
  const balanceCents = Number(body.data?.balance);
  const reservedCents = Number(body.data?.reserved);
  if (!Number.isFinite(balanceCents) || balanceCents < 0) {
    throw new Error("Saldo Firsty tidak terbaca");
  }
  const heldCents = Number.isFinite(reservedCents) && reservedCents > 0 ? reservedCents : 0;
  // Firsty holds part of the balance for every real eSIM in service (`reserved` is inside
  // `balance`), so only the remainder can pay for a new order.
  return {
    availableEur: Math.max(0, balanceCents - heldCents) / 100,
    reservedEur: heldCents / 100,
    updatedAt: typeof body.data?.updatedAt === "string" ? body.data.updatedAt : "",
  };
}

function isFirstyPlan(value: unknown): value is FirstyPlan {
  if (typeof value !== "object" || value === null) return false;
  const plan = value as Partial<FirstyPlan>;
  return (
    typeof plan.planReference === "string" &&
    plan.planReference.trim() !== "" &&
    typeof plan.name === "string" &&
    typeof plan.allowance?.count === "number" &&
    plan.coverage !== undefined &&
    Array.isArray(plan.coverage.countryCodes)
  );
}

/** EUR → the app's provider units (1/10,000 USD) so one money pipeline prices every provider. */
export function eurToProviderUnits(eur: number, eurToIdr: number): number {
  if (!Number.isFinite(eur) || eur < 0) throw new Error("Biaya Firsty tidak valid");
  if (!Number.isFinite(eurToIdr) || eurToIdr <= 0) throw new Error("Kurs EUR/IDR tidak valid");
  return Math.round((eur * eurToIdr * 10_000) / RESELLER_CONFIG.usdToIdr);
}

export function providerUnitsToEur(units: number, eurToIdr: number): number {
  if (!Number.isFinite(units) || units < 0) throw new Error("Satuan harga tidak valid");
  if (!Number.isFinite(eurToIdr) || eurToIdr <= 0) throw new Error("Kurs EUR/IDR tidak valid");
  return (units * RESELLER_CONFIG.usdToIdr) / (10_000 * eurToIdr);
}

/** Test-only: forget cached tokens, plans and rates. */
export function resetFirstyCache(): void {
  tokenCache.clear();
  inflightTokens.clear();
  planCache = null;
  priceListCache = null;
  fxCache = null;
}
