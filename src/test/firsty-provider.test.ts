import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  eurToProviderUnits,
  fetchFirstyBalance,
  fetchFirstyPlans,
  fetchEurToIdr,
  fetchFirstyPriceList,
  FirstyApiError,
  firstyAccessToken,
  firstyGet,
  firstyPatch,
  firstyPost,
  providerUnitsToEur,
  READ_TIMEOUT_MS,
  resetFirstyCache,
  RETRY_BUDGET_MS,
  TOKEN_TIMEOUT_MS,
  WRITE_TIMEOUT_MS,
  type FirstyPlan,
  type FirstyPriceList,
} from "@/lib/firsty";
import {
  firstyPackageCode,
  firstyPlanCostEur,
  FIRSTY_RECURRING_ASSUMED_DAYS,
  FIRSTY_THROTTLE_WEIGHT,
  firstyPlanReference,
  firstyPlanDisplayName,
  firstyPlanToProviderPackage,
  isFirstyPackageCode,
} from "@/lib/firsty-catalog";
import { activeEsimProvider, providerForPackageCode } from "@/lib/esim-provider";
import { normalizeEsimAccessPackage } from "@/lib/esim-access-catalog";

function fixture<T>(name: string): T {
  return JSON.parse(readFileSync(join(process.cwd(), "src/test/fixtures", name), "utf8")) as T;
}

const PRICES = fixture<FirstyPriceList>("firsty-prices.json");
const PLANS = fixture<FirstyPlan[]>("firsty-plans.json");

const BY_REFERENCE = new Map(PLANS.map((plan) => [plan.planReference, plan]));
function plan(reference: string): FirstyPlan {
  const found = BY_REFERENCE.get(reference);
  if (!found) throw new Error(`fixture plan ${reference} is missing`);
  return found;
}

type Recorded = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | null;
  signal: AbortSignal | null;
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function stubFetch(handler: (url: string, init: RequestInit) => Response) {
  const calls: Recorded[] = [];
  const fn = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = input instanceof URL ? input.toString() : String(input);
    const headers = (init?.headers ?? {}) as Record<string, string>;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
      signal: init?.signal ?? null,
    });
    return handler(url, init ?? {});
  });
  globalThis.fetch = fn as unknown as typeof fetch;
  return {
    calls,
    tokenCalls: () => calls.filter((call) => call.url.includes("/auth/token")).length,
  };
}

describe("Firsty client", () => {
  beforeEach(() => {
    resetFirstyCache();
    process.env["FIRSTY_CLIENT_ID"] = "976396";
    process.env["FIRSTY_CLIENT_SECRET"] = "test-secret";
    delete process.env["FIRSTY_API_BASE_URL"];
    delete process.env["FIRSTY_ENVIRONMENT"];
  });

  afterEach(() => {
    resetFirstyCache();
    delete process.env["FIRSTY_CLIENT_ID"];
    delete process.env["FIRSTY_CLIENT_SECRET"];
    vi.restoreAllMocks();
  });

  it("gets one token and reuses it across calls", async () => {
    const { tokenCalls } = stubFetch((url) => {
      if (url.includes("/auth/token")) {
        return json({ access_token: "token-1", expires_in: 86_400 });
      }
      return json({ data: { balance: 0, reserved: 0, updatedAt: "2026-12-21T06:38:00.297Z" } });
    });
    await fetchFirstyBalance();
    await fetchFirstyBalance();
    await fetchFirstyBalance();
    expect(tokenCalls()).toBe(1);
  });

  it("exchanges the token once when two calls start together", async () => {
    const { tokenCalls } = stubFetch((url) => {
      if (url.includes("/auth/token")) return json({ access_token: "token-1", expires_in: 86_400 });
      return json({ data: { balance: 0, reserved: 0, updatedAt: "" } });
    });
    await Promise.all([firstyAccessToken(), firstyAccessToken()]);
    expect(tokenCalls()).toBe(1);
  });

  it("retries the call once with a new token after a 401", async () => {
    let balanceCalls = 0;
    const { tokenCalls } = stubFetch((url) => {
      if (url.includes("/auth/token"))
        return json({ access_token: `token-${Date.now()}`, expires_in: 86_400 });
      balanceCalls += 1;
      if (balanceCalls === 1) return json({ error: "expired" }, 401);
      return json({ data: { balance: 500, reserved: 0, updatedAt: "" } });
    });
    const balance = await fetchFirstyBalance();
    expect(balance.availableEur).toBe(5);
    expect(tokenCalls()).toBe(2);
  });

  it("fails without a third token request when the retry is refused too", async () => {
    const { tokenCalls } = stubFetch((url) => {
      if (url.includes("/auth/token")) return json({ access_token: "token", expires_in: 86_400 });
      return json({ error: "forbidden" }, 401);
    });
    await expect(fetchFirstyBalance()).rejects.toThrow(/401/);
    expect(tokenCalls()).toBe(2);
  });

  it("reads every catalogue page and the rate card", async () => {
    const pages: Record<string, FirstyPlan[]> = {
      undefined: PLANS.slice(0, 2),
      "cursor-1": PLANS.slice(2),
    };
    stubFetch((url) => {
      if (url.includes("/auth/token")) return json({ access_token: "token", expires_in: 86_400 });
      if (url.includes("frankfurter")) return json({ rates: { IDR: PRICES.eurToIdr } });
      if (url.includes("/billing/prices")) return json({ data: PRICES });
      const cursor = new URL(url).searchParams.get("cursor");
      const key = cursor ?? "undefined";
      return json({
        data: pages[key] ?? [],
        pagination: {
          limit: 100,
          hasMore: key === "undefined",
          nextCursor: key === "undefined" ? "cursor-1" : null,
        },
      });
    });
    await expect(fetchFirstyPlans()).resolves.toHaveLength(PLANS.length);
    await expect(fetchFirstyPriceList()).resolves.toMatchObject({
      on: PRICES.on,
      eurToIdr: PRICES.eurToIdr,
    });
  });

  it("reads the EUR rate live, keeps the last good one on failure, and refuses with none", async () => {
    stubFetch(() => json({ rates: { IDR: 19_717.36 } }));
    await expect(fetchEurToIdr({ now: 0 })).resolves.toBe(19_717.36);
    stubFetch(() => json({}, 500));
    await expect(fetchEurToIdr({ now: 3_600_000 })).resolves.toBe(19_717.36);
    resetFirstyCache();
    await expect(fetchEurToIdr()).rejects.toThrow(/Kurs EUR\/IDR/);
  });

  it("does not count the balance Firsty holds for eSIMs in service as spendable", async () => {
    stubFetch((url) =>
      url.includes("/auth/token")
        ? json({ access_token: "token", expires_in: 86_400 })
        : json({ data: { balance: 425, reserved: 300, updatedAt: "" } }),
    );
    await expect(fetchFirstyBalance()).resolves.toMatchObject({
      availableEur: 1.25,
      reservedEur: 3,
    });
    stubFetch((url) =>
      url.includes("/auth/token")
        ? json({ access_token: "token", expires_in: 86_400 })
        : json({ data: { balance: 100, reserved: 300, updatedAt: "" } }),
    );
    resetFirstyCache();
    await expect(fetchFirstyBalance()).resolves.toMatchObject({ availableEur: 0 });
  });

  it("names a plan by region and quota instead of Firsty's internal code", () => {
    const named = {
      ...plan("XTWHUYRTEYWXRN"),
      name: "ASIA 10GB TS NR",
      coverage: { regionName: "Asia", countryCodes: ["SG", "JP"] },
    };
    expect(
      firstyPlanDisplayName(
        { ...named, allowance: { unit: "mb", count: 10_000 } },
        "XTWHUYRTEYWXRN",
      ),
    ).toBe("Asia 10 GB");
    const japan = {
      ...named,
      name: "JP 1GB TS NR",
      coverage: { regionName: "Japan", countryCodes: ["JP"] },
      allowance: { unit: "mb", count: 1000 },
    };
    expect(firstyPlanDisplayName(japan, "X")).toBe("Jepang 1 GB");
    expect(
      firstyPlanDisplayName(
        { ...named, coverage: { regionName: "", countryCodes: [] } },
        "XTWHUYRTEYWXRN",
      ),
    ).toBe("ASIA 10GB TS NR");
  });

  it("reports a missing credential instead of calling the API", async () => {
    delete process.env["FIRSTY_CLIENT_ID"];
    const { calls } = stubFetch(() => json({}));
    await expect(fetchFirstyBalance()).rejects.toThrow(/FIRSTY_CLIENT_ID/);
    expect(calls).toHaveLength(0);
  });
});

describe("Firsty writes", () => {
  beforeEach(() => {
    resetFirstyCache();
    process.env["FIRSTY_CLIENT_ID"] = "976396";
    process.env["FIRSTY_CLIENT_SECRET"] = "test-secret";
    delete process.env["FIRSTY_API_BASE_URL"];
    delete process.env["FIRSTY_ENVIRONMENT"];
  });

  afterEach(() => {
    resetFirstyCache();
    delete process.env["FIRSTY_CLIENT_ID"];
    delete process.env["FIRSTY_CLIENT_SECRET"];
  });

  it("sends the mandatory idempotency key on PATCH", async () => {
    const { calls } = stubFetch((url) =>
      url.includes("/auth/token")
        ? json({ access_token: "token", expires_in: 86_400 })
        : json({ data: { lifecycleStatus: "suspended" } }),
    );
    await firstyPatch(
      "/profiles/P/esims/E/lifecycle",
      { operation: "suspend" },
      "djiwa-lifecycle-order-suspend-key-1",
    );
    const patch = calls.find((call) => call.method === "PATCH")!;
    expect(patch).toBeDefined();
    expect(patch.headers["x-idempotency-key"]).toBe("djiwa-lifecycle-order-suspend-key-1");
    expect(patch.headers["content-type"]).toBe("application/json");
    expect(JSON.parse(patch.body ?? "{}")).toEqual({ operation: "suspend" });
  });

  it("retries 423 with the same key and returns the 200 answer", async () => {
    vi.useFakeTimers();
    try {
      let lifecycleCalls = 0;
      const { calls } = stubFetch((url) => {
        if (url.includes("/auth/token")) return json({ access_token: "token", expires_in: 86_400 });
        lifecycleCalls += 1;
        if (lifecycleCalls === 1) return json({ code: "request_in_progress" }, 423);
        return json({ data: { lifecycleStatus: "active" } });
      });
      const promise = firstyPatch(
        "/profiles/P/esims/E/lifecycle",
        { operation: "reactivate" },
        "djiwa-lifecycle-order-reactivate-key-2",
      );
      await vi.advanceTimersByTimeAsync(60_000);
      await expect(promise).resolves.toMatchObject({ data: { lifecycleStatus: "active" } });
      const patches = calls.filter((call) => call.method === "PATCH");
      expect(patches).toHaveLength(2);
      expect(patches[0]!.headers["x-idempotency-key"]).toBe(
        "djiwa-lifecycle-order-reactivate-key-2",
      );
      expect(patches[1]!.headers["x-idempotency-key"]).toBe(
        "djiwa-lifecycle-order-reactivate-key-2",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("gives each lifecycle action its own per-invocation key", async () => {
    const { calls } = stubFetch((url) =>
      url.includes("/auth/token")
        ? json({ access_token: "token", expires_in: 86_400 })
        : json({ data: { lifecycleStatus: "ok" } }),
    );
    const orderId = "8a0b3d52-6f3e-4c55-9a52-0a6b5b2f1c11";
    await firstyPatch(
      "/profiles/P/esims/E/lifecycle",
      { operation: "suspend" },
      `djiwa-lifecycle-${orderId}-suspend-${randomUUID()}`,
    );
    await firstyPatch(
      "/profiles/P/esims/E/lifecycle",
      { operation: "reactivate" },
      `djiwa-lifecycle-${orderId}-reactivate-${randomUUID()}`,
    );
    const keys = calls
      .filter((call) => call.method === "PATCH")
      .map((call) => call.headers["x-idempotency-key"]);
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
    expect(keys[0]?.startsWith(`djiwa-lifecycle-${orderId}-suspend-`)).toBe(true);
    expect(keys[1]?.startsWith(`djiwa-lifecycle-${orderId}-reactivate-`)).toBe(true);
  });

  it("retries a POST after 5xx with the same idempotency key", async () => {
    vi.useFakeTimers();
    try {
      let posts = 0;
      const { calls } = stubFetch((url) => {
        if (url.includes("/auth/token")) return json({ access_token: "token", expires_in: 86_400 });
        posts += 1;
        if (posts === 1) return json({ code: "service_unavailable" }, 503);
        return json({ data: { orderId: "order-1" } });
      });
      const promise = firstyPost("/profiles/P/esims", { plan: "X" }, "djiwa-order-key-1");
      await vi.advanceTimersByTimeAsync(10_000);
      await expect(promise).resolves.toMatchObject({ data: { orderId: "order-1" } });
      const postCalls = calls.filter(
        (call) => call.method === "POST" && !call.url.includes("/auth/token"),
      );
      expect(postCalls).toHaveLength(2);
      expect(postCalls[0]!.headers["x-idempotency-key"]).toBe("djiwa-order-key-1");
      expect(postCalls[1]!.headers["x-idempotency-key"]).toBe("djiwa-order-key-1");
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops after four attempts when every answer is 5xx", async () => {
    vi.useFakeTimers();
    try {
      const { calls } = stubFetch((url) =>
        url.includes("/auth/token")
          ? json({ access_token: "token", expires_in: 86_400 })
          : json({ code: "service_unavailable" }, 503),
      );
      const settled = firstyPost("/profiles/P/esims", { plan: "X" }, "djiwa-order-key-2").then(
        () => null,
        (error: unknown) => error,
      );
      await vi.advanceTimersByTimeAsync(30_000);
      const error = await settled;
      expect(error).toBeInstanceOf(FirstyApiError);
      expect((error as FirstyApiError).status).toBe(503);
      expect((error as FirstyApiError).isUnknownOutcome).toBe(true);
      expect(
        calls.filter((call) => call.method === "POST" && !call.url.includes("/auth/token")),
      ).toHaveLength(4);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([400, 402, 403, 404, 409, 422])("does not retry a %i answer", async (status) => {
    const { calls } = stubFetch((url) =>
      url.includes("/auth/token")
        ? json({ access_token: "token", expires_in: 86_400 })
        : json({ code: "client_error" }, status),
    );
    const error = await firstyPost(
      "/profiles/P/esims",
      { plan: "X" },
      `djiwa-order-key-${status}`,
    ).catch((reason: unknown) => reason);
    expect(error).toBeInstanceOf(FirstyApiError);
    expect((error as FirstyApiError).status).toBe(status);
    if (status === 402) expect((error as FirstyApiError).isBalanceLow).toBe(true);
    expect(
      calls.filter((call) => call.method === "POST" && !call.url.includes("/auth/token")),
    ).toHaveLength(1);
  });

  it("retries a transport failure with the same key", async () => {
    vi.useFakeTimers();
    try {
      let posts = 0;
      const { calls } = stubFetch((url) => {
        if (url.includes("/auth/token")) return json({ access_token: "token", expires_in: 86_400 });
        posts += 1;
        if (posts === 1) throw new TypeError("fetch failed");
        return json({ data: { orderId: "order-2" } });
      });
      const promise = firstyPost("/profiles/P/esims", { plan: "X" }, "djiwa-order-key-3");
      await vi.advanceTimersByTimeAsync(10_000);
      await expect(promise).resolves.toMatchObject({ data: { orderId: "order-2" } });
      const postCalls = calls.filter(
        (call) => call.method === "POST" && !call.url.includes("/auth/token"),
      );
      expect(postCalls).toHaveLength(2);
      expect(postCalls[1]!.headers["x-idempotency-key"]).toBe("djiwa-order-key-3");
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports a persistent transport failure as status 0 unknown_outcome", async () => {
    vi.useFakeTimers();
    try {
      const { calls } = stubFetch((url) => {
        if (url.includes("/auth/token")) return json({ access_token: "token", expires_in: 86_400 });
        throw new TypeError("fetch failed");
      });
      const settled = firstyPost("/profiles/P/esims", { plan: "X" }, "djiwa-order-key-4").then(
        () => null,
        (error: unknown) => error,
      );
      await vi.advanceTimersByTimeAsync(30_000);
      const error = await settled;
      expect(error).toBeInstanceOf(FirstyApiError);
      expect((error as FirstyApiError).status).toBe(0);
      expect((error as FirstyApiError).code).toBe("unknown_outcome");
      expect((error as FirstyApiError).isUnknownOutcome).toBe(true);
      expect(
        calls.filter((call) => call.method === "POST" && !call.url.includes("/auth/token")),
      ).toHaveLength(4);
    } finally {
      vi.useRealTimers();
    }
  });

  it("rejects a write without an idempotency key before any fetch", async () => {
    const { calls } = stubFetch(() => json({}));
    await expect(
      firstyPatch("/profiles/P/esims/E/lifecycle", { operation: "suspend" }, ""),
    ).rejects.toThrow(/idempotency key/i);
    expect(calls).toHaveLength(0);
  });

  it("retries a GET after 5xx with backoff", async () => {
    vi.useFakeTimers();
    try {
      let gets = 0;
      const { calls } = stubFetch((url) => {
        if (url.includes("/auth/token")) return json({ access_token: "token", expires_in: 86_400 });
        gets += 1;
        if (gets === 1) return json({ code: "service_unavailable" }, 503);
        return json({ data: { balance: 0, reserved: 0, updatedAt: "" } });
      });
      const promise = firstyGet("/billing", { limit: 1 });
      await vi.advanceTimersByTimeAsync(10_000);
      await expect(promise).resolves.toMatchObject({ data: { balance: 0 } });
      const getCalls = calls.filter((call) => call.method === "GET");
      expect(getCalls).toHaveLength(2);
      expect(getCalls[0]!.url).toContain("/billing");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Firsty request timeouts", () => {
  beforeEach(() => {
    resetFirstyCache();
    process.env["FIRSTY_CLIENT_ID"] = "976396";
    process.env["FIRSTY_CLIENT_SECRET"] = "test-secret";
    delete process.env["FIRSTY_API_BASE_URL"];
    delete process.env["FIRSTY_ENVIRONMENT"];
  });

  afterEach(() => {
    resetFirstyCache();
    delete process.env["FIRSTY_CLIENT_ID"];
    delete process.env["FIRSTY_CLIENT_SECRET"];
    vi.restoreAllMocks();
  });

  it("gives every Firsty fetch an AbortSignal, with a shorter read than write timeout", async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");
    const { calls } = stubFetch((url) =>
      url.includes("/auth/token")
        ? json({ access_token: "token", expires_in: 86_400 })
        : json({ data: { balance: 0, reserved: 0, updatedAt: "" } }),
    );
    await firstyGet("/billing", { limit: 1 });
    await firstyPost("/profiles/P/esims", { plan: "X" }, "djiwa-timeout-write-key");
    expect(calls).toHaveLength(3);
    expect(calls.every((call) => call.signal instanceof AbortSignal)).toBe(true);
    expect(timeoutSpy).toHaveBeenCalledWith(TOKEN_TIMEOUT_MS);
    expect(timeoutSpy).toHaveBeenCalledWith(READ_TIMEOUT_MS);
    expect(timeoutSpy).toHaveBeenCalledWith(WRITE_TIMEOUT_MS);
    expect(READ_TIMEOUT_MS).toBeLessThan(WRITE_TIMEOUT_MS);
  });

  it("retries a POST timeout with the same key and then succeeds", async () => {
    vi.useFakeTimers();
    try {
      let posts = 0;
      const { calls } = stubFetch((url) => {
        if (url.includes("/auth/token")) return json({ access_token: "token", expires_in: 86_400 });
        posts += 1;
        if (posts === 1) throw new DOMException("timeout", "TimeoutError");
        return json({ data: { orderId: "order-timeout-1" } });
      });
      const promise = firstyPost("/profiles/P/esims", { plan: "X" }, "djiwa-timeout-key-1");
      await vi.advanceTimersByTimeAsync(10_000);
      await expect(promise).resolves.toMatchObject({ data: { orderId: "order-timeout-1" } });
      const postCalls = calls.filter(
        (call) => call.method === "POST" && !call.url.includes("/auth/token"),
      );
      expect(postCalls).toHaveLength(2);
      expect(postCalls[0]!.headers["x-idempotency-key"]).toBe("djiwa-timeout-key-1");
      expect(postCalls[1]!.headers["x-idempotency-key"]).toBe("djiwa-timeout-key-1");
      expect(postCalls.every((call) => call.signal instanceof AbortSignal)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("reports a persistent timeout as status 0 unknown_outcome", async () => {
    vi.useFakeTimers();
    try {
      const { calls } = stubFetch((url) => {
        if (url.includes("/auth/token")) return json({ access_token: "token", expires_in: 86_400 });
        throw new DOMException("timeout", "TimeoutError");
      });
      const settled = firstyPost("/profiles/P/esims", { plan: "X" }, "djiwa-timeout-key-2").then(
        () => null,
        (error: unknown) => error,
      );
      await vi.advanceTimersByTimeAsync(30_000);
      const error = await settled;
      expect(error).toBeInstanceOf(FirstyApiError);
      expect((error as FirstyApiError).status).toBe(0);
      expect((error as FirstyApiError).code).toBe("unknown_outcome");
      expect((error as FirstyApiError).isUnknownOutcome).toBe(true);
      expect(
        calls.filter((call) => call.method === "POST" && !call.url.includes("/auth/token")),
      ).toHaveLength(4);
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops scheduling a retry once the budget would overrun 280 s", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(0);
      let posts = 0;
      const { calls } = stubFetch((url) => {
        if (url.includes("/auth/token")) return json({ access_token: "token", expires_in: 86_400 });
        posts += 1;
        // Jump the clock inside the first attempt so the retry would finish past the budget.
        vi.setSystemTime(RETRY_BUDGET_MS + 1);
        return json({ code: "service_unavailable" }, 503);
      });
      const settled = firstyPost(
        "/profiles/P/esims",
        { plan: "X" },
        "djiwa-timeout-budget-key",
      ).then(
        () => null,
        (error: unknown) => error,
      );
      await vi.advanceTimersByTimeAsync(0);
      const error = await settled;
      expect(error).toBeInstanceOf(FirstyApiError);
      expect((error as FirstyApiError).status).toBe(0);
      expect((error as FirstyApiError).code).toBe("unknown_outcome");
      expect((error as FirstyApiError).isUnknownOutcome).toBe(true);
      expect(posts).toBe(1);
      expect(
        calls.filter((call) => call.method === "POST" && !call.url.includes("/auth/token")),
      ).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Firsty plan pricing", () => {
  it("costs a single-country plan at that country's rate plus the order fee", () => {
    const cost = firstyPlanCostEur(plan("XTWHUYRTEYWXRN"), PRICES);
    expect(cost).not.toBeNull();
    expect(cost?.basis).toBe("country");
    expect(cost?.gb).toBeCloseTo(5000 / 1024, 6);
    expect(cost?.eurPerGb).toBe(0.86);
    expect(cost?.orderFeeEur).toBe(0.75);
    expect(cost?.activeFeeEur).toBe(0.66);
    expect(cost?.eur).toBeCloseTo(
      (5000 / 1024) * 0.86 + 0.75 + 0.66 * (cost?.activeFeeMonths ?? 0),
      6,
    );
  });

  it("estimates a regional plan from the mean of its covered countries", () => {
    const cost = firstyPlanCostEur(plan("0FAXCJ4S2FC9AN"), PRICES);
    // The fixture rate card only knows ID, JP, MY and SG out of the 13 Asian countries.
    expect(cost?.basis).toBe("coverage-mean");
    expect(cost?.coveredCountries).toBe(13);
    expect(cost?.ratedCountries).toBe(4);
    expect(cost?.eurPerGb).toBeCloseTo((0.63 + 0.71 + 0.49 + 0.86) / 4, 6);
  });

  it("lists a renewing plan, priced on a capped number of days of full use", () => {
    const renewing = plan("JDCDM069H6I5VR");
    const cost = firstyPlanCostEur(renewing, PRICES);
    expect(cost).not.toBeNull();
    const perPeriodGb =
      cost!.gb + FIRSTY_THROTTLE_WEIGHT * ((renewing.allowance.throttle?.count ?? 0) / 1024);
    expect(cost!.eur).toBeCloseTo(
      perPeriodGb * FIRSTY_RECURRING_ASSUMED_DAYS * cost!.eurPerGb +
        cost!.orderFeeEur +
        cost!.activeFeeEur * cost!.activeFeeMonths,
      6,
    );
    expect(firstyPlanToProviderPackage(renewing, PRICES)?.name).toMatch(/per hari/);
  });

  it("maps a plan into the app's catalogue shape", () => {
    const pkg = firstyPlanToProviderPackage(plan("XTWHUYRTEYWXRN"), PRICES);
    expect(pkg?.provider).toBe("firsty");
    expect(pkg?.packageCode).toBe("firsty:XTWHUYRTEYWXRN");
    expect(pkg?.slug).toBe("firsty-xtwhuyrteywxrn");
    expect(pkg?.location).toBe("SG");
    expect(pkg?.locationCode).toBe("SG");
    expect(pkg?.duration).toBe(365);
    expect(pkg?.volume).toBe(5000 * 1024 ** 2);
    expect(pkg?.price).toBe(
      eurToProviderUnits((5000 / 1024) * 0.86 + 0.75 + 0.66, PRICES.eurToIdr),
    );
    expect(pkg?.unlimited).toBe(false);
    expect(pkg?.firsty.cost.basis).toBe("country");
  });

  it("keeps the euro conversion reversible", () => {
    expect(providerUnitsToEur(eurToProviderUnits(12.34, 19000), 19000)).toBeCloseTo(12.34, 3);
  });
});

describe("Firsty provider routing and markup", () => {
  afterEach(() => {
    delete process.env["ESIM_PROVIDER"];
  });

  it("recognises a Firsty package code without touching the other providers", () => {
    expect(isFirstyPackageCode("firsty:SG050GB030DGLN")).toBe(true);
    expect(firstyPackageCode("SG050GB030DGLN")).toBe("firsty:SG050GB030DGLN");
    expect(firstyPlanReference("firsty:SG050GB030DGLN")).toBe("SG050GB030DGLN");
    expect(providerForPackageCode("firsty:SG050GB030DGLN")).toBe("firsty");
    expect(providerForPackageCode("iak:some-product")).toBe("iak");
    expect(providerForPackageCode("PKG_ID_1GB_7D")).toBe("esimaccess");
  });

  it("sells only through Firsty, and keeps routing earlier orders to their own provider", () => {
    expect(activeEsimProvider()).toBe("firsty");
    process.env["ESIM_PROVIDER"] = "iak";
    expect(activeEsimProvider()).toBe("firsty");
    expect(providerForPackageCode("firsty:SG050GB030DGLN")).toBe("firsty");
    expect(providerForPackageCode("iak:jpn_10gb30d")).toBe("iak");
    expect(providerForPackageCode("JC080")).toBe("esimaccess");
  });

  it("prices a Firsty plan with the existing markup rules", () => {
    const providerPkg = firstyPlanToProviderPackage(plan("XTWHUYRTEYWXRN"), PRICES);
    expect(providerPkg).not.toBeNull();
    const normalized = normalizeEsimAccessPackage(providerPkg as never);
    expect(normalized.provider).toBe("firsty");
    expect(normalized.pricingSource).toBe("default");
    // 4.94921875 EUR at the fixture's 19,000 IDR/EUR -> 94,036 IDR cost; +25% markup -> round up to 118,000 IDR.
    expect(normalized.sellingPrice.providerCostIdr).toBe(106_575);
    expect(normalized.sellingPrice.sellingPriceIdr).toBe(134_000);
  });
});
