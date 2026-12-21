import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("preorders are paid in full", () => {
  it("settles an order only when the paid amount equals the order total", () => {
    const mayar = read("src/lib/mayar-settlement.server.ts");
    expect(mayar.indexOf("amount_mismatch")).toBeGreaterThan(-1);
    expect(mayar.indexOf("amount_mismatch")).toBeLessThan(mayar.indexOf("status = 'PAYMENT_CONFIRMED'"));

    const pay = read("src/lib/djiwa-pay-payment.server.ts");
    expect(pay).toContain("Number(intent.amount) !== Number(order.total_amount)");
    expect(pay.indexOf("Number(intent.amount) !== Number(order.total_amount)")).toBeLessThan(
      pay.lastIndexOf("SET status = 'PAYMENT_CONFIRMED'"),
    );
  });

  it("refuses a preorder that is not paid in full by QRIS, for members and guests", () => {
    expect(read("src/lib/customer-orders.server.ts")).toContain("Pre-order wajib dibayar penuh lewat QRIS.");
    expect(read("src/lib/guest-orders.server.ts")).toContain("Pre-order wajib dibayar penuh lewat QRIS.");
  });
});
