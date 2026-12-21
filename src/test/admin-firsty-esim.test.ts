import { describe, expect, it } from "vitest";
import { adminFirstyEsimInput } from "@/lib/admin-firsty-esim.server";

const id = "8a0b3d52-6f3e-4c55-9a52-0a6b5b2f1c11";
describe("admin firsty esim input", () => {
  it("accepts reversible actions without confirm", () => {
    expect(adminFirstyEsimInput({ action: "suspend", orderId: id }).action).toBe("suspend");
  });
  it("requires confirm: true for swap", () => {
    expect(() => adminFirstyEsimInput({ action: "swap", orderId: id })).toThrow();
    expect(adminFirstyEsimInput({ action: "swap", orderId: id, confirm: true }).action).toBe("swap");
  });
  it("rejects unknown actions", () => {
    expect(() => adminFirstyEsimInput({ action: "delete", orderId: id })).toThrow();
  });
});
