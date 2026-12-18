import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import {
  activeEsimProvider,
  providerForPackageCode,
  tripoPackageToProviderPackage,
} from "@/lib/esim-provider";
import { verifyTripoWebhook } from "@/lib/triposim";

describe("provider routing", () => {
  afterEach(() => {
    delete process.env["ESIM_PROVIDER"];
  });

  it("keeps eSIM Access for new sales unless the flag switches it", () => {
    expect(activeEsimProvider()).toBe("esimaccess");
    process.env["ESIM_PROVIDER"] = "triposim";
    expect(activeEsimProvider()).toBe("triposim");
  });

  it("derives the provider of an existing order from its package code", () => {
    expect(providerForPackageCode("6ea0359b-8162-4f10-9ac0-f2456c11d5d3")).toBe("triposim");
    expect(providerForPackageCode("PKG_ID_1GB_7D")).toBe("esimaccess");
  });

  it("converts TripoSIM cents to the app's provider units", () => {
    const pkg = tripoPackageToProviderPackage({
      id: "6ea0359b-8162-4f10-9ac0-f2456c11d5d3",
      name: "Indonesia 500MB 7Days",
      country_code: "ID",
      data_mb: 500,
      validity_days: 7,
      price: 77,
      supports_topup: true,
    } as never);
    expect(pkg.price).toBe(7_700);
    expect(pkg.volume).toBe(500 * 1024 * 1024);
    expect(pkg.provider).toBe("triposim");
  });
});

describe("TripoSIM webhook signature", () => {
  const secret = "whsec_test";
  const body = JSON.stringify({ id: "evt_1", type: "order.completed" });
  const now = Math.floor(Date.now() / 1000);
  const sign = (ts: number) =>
    createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex");

  it("accepts a fresh valid signature and rejects tampering or stale timestamps", () => {
    const ok = verifyTripoWebhook({ rawBody: body, signatures: [sign(now)], timestamp: String(now), secret } as never);
    expect(ok).toBe(true);
    expect(
      verifyTripoWebhook({ rawBody: body + "x", signatures: [sign(now)], timestamp: String(now), secret } as never),
    ).toBe(false);
    expect(
      verifyTripoWebhook({ rawBody: body, signatures: [sign(now - 900)], timestamp: String(now - 900), secret } as never),
    ).toBe(false);
  });
});
