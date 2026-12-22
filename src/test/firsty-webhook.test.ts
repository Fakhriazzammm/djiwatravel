import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { firstyRetryDelayMs } from "@/lib/firsty";

const execute = vi.fn();
const refresh = vi.fn();
const syncPackages = vi.fn();
vi.mock("@/db/client.server", () => ({ db: { execute } }));
vi.mock("@/lib/esim-provisioning-refresh.server", () => ({
  refreshTravelOrderProvisioning: refresh,
}));
vi.mock("@/lib/firsty-packages.server", () => ({ syncFirstyPackages: syncPackages }));

const { receiveFirstyWebhook } = await import("@/lib/firsty-webhook.server");
const { verifyFirstySignature } = await import("@/lib/firsty-webhook");
const { whenDetachedIdle } = await import("@/lib/run-detached.server");

const SECRET = `whsec_${Buffer.from("test-signing-key-0123456789").toString("base64")}`;

function sign(id: string, timestamp: string, body: string, secret = SECRET) {
  const key = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  return `v1,${createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64")}`;
}

function delivery(
  body: Record<string, unknown>,
  options: { id?: string; ageSeconds?: number; secret?: string } = {},
) {
  const raw = JSON.stringify(body);
  const id = options.id ?? "msg_1";
  const timestamp = String(Math.floor(Date.now() / 1000) - (options.ageSeconds ?? 0));
  return new Request("https://example.test/api/webhooks/firsty", {
    method: "POST",
    headers: {
      "webhook-id": id,
      "webhook-timestamp": timestamp,
      "webhook-signature": sign(id, timestamp, raw, options.secret),
    },
    body: raw,
  });
}

/** A deferred whose `settled` flag lets a test prove the response preceded the work. */
function deferred<T>() {
  let settled = false;
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  promise.finally(() => {
    settled = true;
  });
  return {
    promise,
    resolve,
    reject,
    get settled() {
      return settled;
    },
  };
}

const installed = {
  type: "esim.installed",
  timestamp: "2026-12-21T10:00:00Z",
  data: { profileReference: "p1", esimReference: "e1", iccid: "8900000000000000001" },
};

const packageActivated = {
  type: "package.activated",
  timestamp: "2026-12-21T10:00:00Z",
  data: { profileReference: "p1", esimReference: "e1" },
};

/** Queue db answers in the order the handler asks: seen?, order lookup, then writes. */
function dbAnswers(opts: { seen?: boolean; orderId?: string | null }) {
  execute.mockReset();
  execute
    .mockResolvedValueOnce({ rows: opts.seen ? [{ "?column?": 1 }] : [] })
    .mockResolvedValueOnce({ rows: opts.orderId ? [{ order_id: opts.orderId }] : [] })
    .mockResolvedValue({ rows: [] });
}

beforeEach(async () => {
  await whenDetachedIdle();
  process.env["FIRSTY_WEBHOOK_SECRET"] = SECRET;
  refresh.mockReset();
  refresh.mockResolvedValue({ status: "READY", installable: true });
  syncPackages.mockReset();
  syncPackages.mockResolvedValue(0);
});

describe("Firsty webhook", () => {
  it("accepts a validly signed event and records it", async () => {
    dbAnswers({ orderId: null });
    const response = await receiveFirstyWebhook(delivery(installed));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, accepted: true });
    await whenDetachedIdle();
    const insert = execute.mock.calls.at(-1)?.[0];
    expect(JSON.stringify(insert)).toContain("provider_webhook_events");
  });

  it("rejects a wrong signature with 401", async () => {
    dbAnswers({});
    const other = `whsec_${Buffer.from("another-key").toString("base64")}`;
    const response = await receiveFirstyWebhook(delivery(installed, { secret: other }));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "invalid_signature" });
    expect(execute).not.toHaveBeenCalled();
  });

  it("rejects a stale timestamp with 401", async () => {
    dbAnswers({});
    const response = await receiveFirstyWebhook(delivery(installed, { ageSeconds: 600 }));
    expect(response.status).toBe(401);
  });

  it("answers 200 duplicate for a repeated webhook-id without touching the order", async () => {
    dbAnswers({ seen: true, orderId: "order-1" });
    const response = await receiveFirstyWebhook(delivery(installed));
    expect(await response.json()).toEqual({ ok: true, duplicate: true });
    await whenDetachedIdle();
    expect(refresh).not.toHaveBeenCalled();
    expect(syncPackages).not.toHaveBeenCalled();
  });

  it("re-reads the order from Firsty when the ICCID matches", async () => {
    dbAnswers({ orderId: "order-1" });
    const response = await receiveFirstyWebhook(delivery(installed));
    expect(response.status).toBe(200);
    await whenDetachedIdle();
    expect(refresh).toHaveBeenCalledWith("order-1", { force: true });
  });

  it("records an unknown ICCID as a no-op", async () => {
    dbAnswers({ orderId: null });
    const response = await receiveFirstyWebhook(delivery(installed));
    expect(response.status).toBe(200);
    await whenDetachedIdle();
    expect(refresh).not.toHaveBeenCalled();
    const insert = execute.mock.calls.at(-1)?.[0];
    expect(JSON.stringify(insert)).toContain("firsty");
  });

  it("fails the order only for faulted or terminated events", async () => {
    dbAnswers({ orderId: "order-1" });
    const response = await receiveFirstyWebhook(
      delivery({ ...installed, type: "esim.faulted" }),
    );
    expect(response.status).toBe(200);
    await whenDetachedIdle();
    expect(refresh).not.toHaveBeenCalled();
    expect(execute.mock.calls.length).toBeGreaterThanOrEqual(5);
  });

  it("answers 200 before a slow package sync finishes", async () => {
    const gate = deferred<number>();
    syncPackages.mockReturnValueOnce(gate.promise);
    dbAnswers({ orderId: "order-1" });

    const response = await receiveFirstyWebhook(delivery(packageActivated));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, accepted: true });
    // The response is ready while the package sync it triggered is still pending.
    expect(syncPackages).toHaveBeenCalledWith("order-1", "webhook");
    expect(gate.settled).toBe(false);
    expect(refresh).not.toHaveBeenCalled();

    gate.resolve(3);
    await whenDetachedIdle();
    expect(gate.settled).toBe(true);
    expect(refresh).toHaveBeenCalledWith("order-1", { force: true });
  });

  it("answers 503 for DJIWA- without a stored order and runs no background work", async () => {
    dbAnswers({ orderId: null });
    const response = await receiveFirstyWebhook(
      delivery(
        { type: "esim.installed", data: { externalTransactionId: "DJIWA-4242" } },
        { id: "msg_djiwa" },
      ),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "order_not_stored_yet" });
    // Only the dedupe probe and the order lookup ran; nothing was recorded or scheduled.
    expect(execute).toHaveBeenCalledTimes(2);
    await whenDetachedIdle();
    expect(refresh).not.toHaveBeenCalled();
    expect(syncPackages).not.toHaveBeenCalled();
  });

  it("logs a background failure, records no event and rejects nothing unhandled", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    syncPackages.mockRejectedValueOnce(new Error("packages exploded"));
    dbAnswers({ orderId: "order-1" });

    const response = await receiveFirstyWebhook(delivery(packageActivated));
    expect(response.status).toBe(200);
    await whenDetachedIdle();

    expect(errorSpy).toHaveBeenCalledWith(
      "[firsty] background failed",
      expect.objectContaining({ label: "firsty-webhook:package.activated" }),
    );
    expect(refresh).not.toHaveBeenCalled();
    // Seen probe + order lookup only: the event log insert was skipped.
    expect(execute).toHaveBeenCalledTimes(2);
    errorSpy.mockRestore();
  });

  it("answers 503 when processing fails so Firsty retries", async () => {
    execute.mockReset();
    execute.mockRejectedValue(new Error("db down"));
    const response = await receiveFirstyWebhook(delivery(installed));
    expect(response.status).toBe(503);
  });

  it("answers 503 without a secret, 400 for non-JSON, 413 for a large body", async () => {
    delete process.env["FIRSTY_WEBHOOK_SECRET"];
    expect((await receiveFirstyWebhook(delivery(installed))).status).toBe(503);
    process.env["FIRSTY_WEBHOOK_SECRET"] = SECRET;
    const id = "msg_2";
    const timestamp = String(Math.floor(Date.now() / 1000));
    const bad = "not json";
    const request = new Request("https://example.test/x", {
      method: "POST",
      headers: {
        "webhook-id": id,
        "webhook-timestamp": timestamp,
        "webhook-signature": sign(id, timestamp, bad),
      },
      body: bad,
    });
    expect((await receiveFirstyWebhook(request)).status).toBe(400);
    const huge = new Request("https://example.test/x", { method: "POST", body: "x".repeat(70_000) });
    expect((await receiveFirstyWebhook(huge)).status).toBe(413);
  });

  it("serves a probe on GET", async () => {
    const response = await receiveFirstyWebhook(new Request("https://example.test/x"));
    expect(await response.json()).toEqual({ ok: true, endpoint: "firsty-webhook" });
  });

  it("accepts a rotated signature list and rejects a malformed timestamp", () => {
    const body = "{}";
    const timestamp = String(Math.floor(Date.now() / 1000));
    const good = sign("m", timestamp, body);
    expect(
      verifyFirstySignature({
        rawBody: body,
        webhookId: "m",
        webhookTimestamp: timestamp,
        signatureHeader: `v1,AAAA ${good}`,
        secret: SECRET,
      }),
    ).toBe(true);
    expect(
      verifyFirstySignature({
        rawBody: body,
        webhookId: "m",
        webhookTimestamp: "12abc",
        signatureHeader: good,
        secret: SECRET,
      }),
    ).toBe(false);
  });
});

describe("firsty retry delay", () => {
  it("honours Retry-After seconds, capped at 30", () => {
    expect(firstyRetryDelayMs(0, "3")).toBe(3000);
    expect(firstyRetryDelayMs(0, "120")).toBe(30000);
  });
  it("backs off exponentially with jitter without Retry-After", () => {
    expect(firstyRetryDelayMs(0, null, () => 1)).toBe(500);
    expect(firstyRetryDelayMs(2, null, () => 0)).toBe(1000);
    expect(firstyRetryDelayMs(9, null, () => 1)).toBe(8000);
  });
});
