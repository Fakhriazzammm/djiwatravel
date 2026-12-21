import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/esim-secret-crypto", () => ({ encryptEsimSecret: (v: string) => `enc:${v}` }));
import { esimInstallLink, bareActivationCode } from "@/lib/esim-install-link";
import { firstyEsimToProfileRecord } from "@/lib/firsty-order";
import { protectProviderProfile } from "@/lib/esim-profile-protection";

const LPA = "LPA:1$sandbox.firsty.app$dc10e90b0bc9004c1a6483ccb3662c5f";
describe("Firsty activation code", () => {
  it("builds both deep links and the manual code from the LPA", () => {
    expect(esimInstallLink(LPA, "ios")).toBe(`https://esimsetup.apple.com/esim_qrcode_provisioning?carddata=${LPA}`);
    expect(esimInstallLink(LPA, "android")).toContain("esimsetup.android.com");
    expect(bareActivationCode(LPA)).toBe("dc10e90b0bc9004c1a6483ccb3662c5f");
  });
  it("keeps the SM-DP+ address for manual entry", () => {
    const rec = protectProviderProfile("o1",firstyEsimToProfileRecord({ profileReference: "P", esimReference: "E", iccid: "8901", activationCode: LPA, status: "released" }));
    expect(rec.smdpAddress).toBe("sandbox.firsty.app");
  });
});
