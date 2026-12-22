import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  patch: vi.fn(),
  originRefs: vi.fn(),
  adminEmail: vi.fn(),
  audit: vi.fn(),
}));

vi.mock("@/lib/firsty", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/firsty")>()),
  firstyPatch: (...args: unknown[]) => mocks.patch(...args),
}));
vi.mock("@/lib/admin-guard", () => ({ requireAdmin: vi.fn(async () => undefined) }));
vi.mock("@/lib/admin-guard.server", () => ({ getAdminEmailHandler: () => mocks.adminEmail() }));
vi.mock("@/lib/admin-audit.server", () => ({
  recordAdminAction: (...args: unknown[]) => mocks.audit(...args),
}));
vi.mock("@/lib/firsty-reissue.server", () => ({
  firstyOriginRefs: (...args: unknown[]) => mocks.originRefs(...args),
  reissueFirstyEsim: vi.fn(),
}));

import { adminFirstyEsimHandler, adminFirstyEsimInput } from "@/lib/admin-firsty-esim.server";

const id = "8a0b3d52-6f3e-4c55-9a52-0a6b5b2f1c11";
describe("admin firsty esim input", () => {
  it("accepts reversible actions without confirm", () => {
    expect(adminFirstyEsimInput({ action: "suspend", orderId: id }).action).toBe("suspend");
  });
  it("requires confirm: true for swap", () => {
    expect(() => adminFirstyEsimInput({ action: "swap", orderId: id })).toThrow();
    expect(adminFirstyEsimInput({ action: "swap", orderId: id, confirm: true }).action).toBe(
      "swap",
    );
  });
  it("rejects unknown actions", () => {
    expect(() => adminFirstyEsimInput({ action: "delete", orderId: id })).toThrow();
  });
});

describe("admin firsty esim lifecycle idempotency", () => {
  beforeEach(() => {
    mocks.patch.mockReset();
    mocks.originRefs.mockReset();
    mocks.adminEmail.mockReset();
    mocks.audit.mockReset();
    mocks.adminEmail.mockResolvedValue("admin@example.com");
    mocks.audit.mockResolvedValue(undefined);
    mocks.originRefs.mockResolvedValue({
      provisioningId: "p1",
      profileReference: "profile-1",
      esimReference: "esim-1",
    });
  });

  it("uses a fresh djiwa-lifecycle key per action invocation", async () => {
    mocks.patch.mockResolvedValue({ data: { lifecycleStatus: "suspended" } });
    await adminFirstyEsimHandler({ data: { action: "suspend", orderId: id } });
    const suspendKey = mocks.patch.mock.calls[0]?.[2] as string;
    expect(suspendKey).toMatch(new RegExp(`^djiwa-lifecycle-${id}-suspend-`));
    expect(mocks.patch.mock.calls[0]?.[0]).toBe("/profiles/profile-1/esims/esim-1/lifecycle");
    expect(mocks.patch.mock.calls[0]?.[1]).toEqual({ operation: "suspend" });

    mocks.patch.mockResolvedValue({ data: { lifecycleStatus: "active" } });
    await adminFirstyEsimHandler({ data: { action: "reactivate", orderId: id } });
    const reactivateKey = mocks.patch.mock.calls[1]?.[2] as string;
    expect(reactivateKey).toMatch(new RegExp(`^djiwa-lifecycle-${id}-reactivate-`));
    expect(reactivateKey).not.toBe(suspendKey);
  });
});
