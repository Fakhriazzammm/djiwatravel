import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetFirstyCache } from "@/lib/firsty";
import {
  fetchFirstyEsim,
  firstyEsimToProfileRecord,
  firstyOrderNo,
  parseFirstyOrderNo,
  placeFirstyOrder,
} from "@/lib/firsty-order";

const ESIM = {
  profileReference: "9763960000000001",
  esimReference: "976396000000000001",
  iccid: "8999901880393878833",
  activationCode: "LPA:1$smdp.example$ABC123",
  status: "released",
  lifecycleStatus: "active",
};
const PACKAGES = {
  data: {
    packages: [
      {
        packageReference: "SG050GB030DGLN_X",
        status: "active",
        activatedAt: "2026-12-21T02:55:35.560Z",
        expiresAt: "2027-01-20T02:55:35.560Z",
        usage: { total: 51200, used: 1024, remaining: 50176, unit: "mb" },
      },
    ],
  },
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

let calls: Array<{ url: string; init: RequestInit }>;
function stub(handler: (url: string, init: RequestInit) => Response) {
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL, init: RequestInit = {}) => {
      const url = String(input);
      calls.push({ url, init });
      if (url.includes("/auth/token")) return json({ access_token: "token", expires_in: 86_400 });
      return handler(url, init);
    }),
  );
}

describe("Firsty order", () => {
  beforeEach(() => {
    resetFirstyCache();
    process.env["FIRSTY_CLIENT_ID"] = "id";
    process.env["FIRSTY_CLIENT_SECRET"] = "secret";
    process.env["FIRSTY_ENVIRONMENT"] = "test";
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env["FIRSTY_ENVIRONMENT"];
  });

  it("orders the eSIM and package in one call, idempotent on the Djiwa transaction id", async () => {
    stub(() => json({ data: ESIM }, 201));
    const esim = await placeFirstyOrder({ transactionId: "DJIWA-1", packageCode: "firsty:SG050GB030DGLN" });
    expect(esim.esimReference).toBe(ESIM.esimReference);
    const order = calls.find((call) => call.url.endsWith("/esims"))!;
    const headers = order.init.headers as Record<string, string>;
    expect(headers["x-idempotency-key"]).toBe("DJIWA-1");
    expect(JSON.parse(String(order.init.body))).toEqual({
      esimVariant: "sandbox",
      externalProfileId: "DJIWA-1",
      packages: [{ planReference: "SG050GB030DGLN", externalTransactionId: "DJIWA-1" }],
    });
  });

  it("orders a real eSIM only on the live network", async () => {
    process.env["FIRSTY_ENVIRONMENT"] = "live";
    stub(() => json({ data: ESIM }, 201));
    await placeFirstyOrder({ transactionId: "DJIWA-2", packageCode: "firsty:SG050GB030DGLN" });
    const order = calls.find((call) => call.url.endsWith("/esims"))!;
    expect(JSON.parse(String(order.init.body)).esimVariant).toBe("travel_ota");
  });

  it("fails the order when Firsty refuses it or answers without references", async () => {
    stub(() => json({ title: "no balance" }, 402));
    await expect(placeFirstyOrder({ transactionId: "DJIWA-3", packageCode: "firsty:X" })).rejects.toThrow(/402/);
    stub(() => json({ data: {} }, 201));
    await expect(placeFirstyOrder({ transactionId: "DJIWA-4", packageCode: "firsty:X" })).rejects.toThrow(
      /no_esim_reference/,
    );
  });

  it("keeps both references in the order number and rejects malformed ones", () => {
    const orderNo = firstyOrderNo(ESIM);
    expect(parseFirstyOrderNo(orderNo)).toEqual({
      profileReference: ESIM.profileReference,
      esimReference: ESIM.esimReference,
    });
    expect(parseFirstyOrderNo("only-one")).toBeNull();
    expect(parseFirstyOrderNo("a:b:c")).toBeNull();
  });

  it("reads the eSIM back with its packages and converts usage from MB to bytes", async () => {
    stub((url) => (url.endsWith("/packages") ? json(PACKAGES) : json({ data: ESIM })));
    const record = firstyEsimToProfileRecord(await fetchFirstyEsim(firstyOrderNo(ESIM)));
    expect(record).toMatchObject({
      iccid: ESIM.iccid,
      ac: ESIM.activationCode,
      esimStatus: "GOT_RESOURCE",
      totalVolume: 51_200 * 1024 ** 2,
      orderUsage: 1_024 * 1024 ** 2,
      expiredTime: "2027-01-20T02:55:35.560Z",
    });
  });

  it("maps terminated or suspended service over the profile status and skips unknown units", () => {
    expect(firstyEsimToProfileRecord({ ...ESIM, status: "installed", lifecycleStatus: "terminated" })["esimStatus"]).toBe(
      "CANCELLED",
    );
    expect(firstyEsimToProfileRecord({ ...ESIM, lifecycleStatus: "suspended" })["esimStatus"]).toBe("SUSPENDED");
    const odd = firstyEsimToProfileRecord({
      ...ESIM,
      packages: [{ usage: { total: 5, used: 1, unit: "parsecs" } }],
    });
    expect(odd).not.toHaveProperty("totalVolume");
    expect(odd).not.toHaveProperty("orderUsage");
  });
});
