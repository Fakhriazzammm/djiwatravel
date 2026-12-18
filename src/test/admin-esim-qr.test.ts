import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(`src/${path}`, "utf8");

describe("admin eSIM QR reveal", () => {
  it("requires admin, audit-logs every reveal, and stays out of the admin read model", () => {
    const source = read("lib/admin-esim-qr.server.ts");
    expect(source).toContain("await requireAdmin()");
    expect(source).toContain("order.esim_qr_view");
    expect(read("lib/admin-read-model.server.ts")).not.toContain("qr_payload_encrypted");
  });

  it("is reachable from the admin order page only through the server fn", () => {
    expect(read("routes/admin.orders.$id.tsx")).toContain("AdminEsimQrPanel");
    expect(read("components/admin-esim-qr-panel.tsx")).not.toContain("esim-secret-crypto");
  });
});
