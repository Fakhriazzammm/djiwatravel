import { describe, expect, it } from "vitest";

import {
  formatReceiptAmount,
  formatReceiptDate,
  isReceiptPrintable,
  receiptSteps,
  safeReceiptFileName,
} from "@/lib/receipt-print";
import { RECEIPT_CLIP_PATH } from "@/components/receipt-printer";

// The receipt is a legal-ish document handed to the customer, so its formatting is pinned.
describe("receipt amounts", () => {
  it("formats rupiah the way the rest of the app does", () => {
    expect(formatReceiptAmount(15000)).toBe("Rp15.000");
    expect(formatReceiptAmount(1234567)).toBe("Rp1.234.567");
  });

  it("never prints a negative or fractional amount", () => {
    expect(formatReceiptAmount(-500)).toBe("Rp0");
    expect(formatReceiptAmount(15000.4)).toBe("Rp15.000");
  });
});

describe("receipt dates", () => {
  it("renders WIB regardless of the device timezone", () => {
    // 2026-10-10T16:00:00Z is 23:00 on the same day in WIB (+07:00).
    expect(formatReceiptDate(Date.UTC(2026, 9, 10, 16, 0, 0))).toBe("10 Oktober 2026, 23:00 WIB");
  });

  it("rolls into the next WIB day when the UTC time is late", () => {
    // 2026-10-10T18:30:00Z is 01:30 on 11 October in WIB.
    expect(formatReceiptDate(Date.UTC(2026, 9, 10, 18, 30, 0))).toBe("11 Oktober 2026, 01:30 WIB");
  });
});

describe("receipt paper", () => {
  it("stays inside the machine until the payment has settled", () => {
    expect(isReceiptPrintable({ status: "ORDER_CREATED" })).toBe(false);
    expect(isReceiptPrintable({ status: "WAITING_PAYMENT" })).toBe(false);
    expect(isReceiptPrintable({ status: "CANCELLED" })).toBe(false);
  });

  it("prints as soon as the order is paid, before the eSIM is ready", () => {
    // The customer paid; the receipt is their proof even while provisioning runs.
    expect(isReceiptPrintable({ status: "PAID" })).toBe(true);
    expect(isReceiptPrintable({ status: "PROVISIONING" })).toBe(true);
    expect(isReceiptPrintable({ status: "PROVISIONING_FAILED" })).toBe(true);
    expect(isReceiptPrintable({ status: "READY", esim: {} })).toBe(true);
    expect(isReceiptPrintable({ status: "REFUNDED" })).toBe(true);
  });

  it("only prints an EXPIRED order that was actually paid", () => {
    // A paid eSIM carries its activation window; an unpaid payment that ran out carries nothing.
    expect(isReceiptPrintable({ status: "EXPIRED", expiresAt: 1_800_000_000_000 })).toBe(true);
    expect(isReceiptPrintable({ status: "EXPIRED", esim: {} })).toBe(true);
    expect(isReceiptPrintable({ status: "EXPIRED" })).toBe(false);
  });
});

describe("receipt file names", () => {
  it("builds a readable, safe file name", () => {
    expect(safeReceiptFileName("1358333E6DF625DD2CDB5DF3")).toBe(
      "struk-djiwa-travel-1358333E6DF625DD2CDB5DF3.pdf",
    );
  });

  it("strips anything that could break a file system", () => {
    expect(safeReceiptFileName("../../etc/passwd")).toBe("struk-djiwa-travel-etcpasswd.pdf");
    expect(safeReceiptFileName("")).toBe("struk-djiwa-travel-pesanan.pdf");
  });
});

describe("installation tutorial", () => {
  it("covers both install and first-use in the destination country", () => {
    const steps = receiptSteps();
    expect(steps.length).toBeGreaterThanOrEqual(4);
    expect(steps.join(" ")).toMatch(/QR/i);
    expect(steps.join(" ")).toMatch(/Roaming/i);
    expect(steps.join(" ")).toMatch(/sebelum berangkat/i);
  });
});

describe("receipt paper edge", () => {
  it("uses a torn polygon so the paper looks cut, not rectangular", () => {
    expect(RECEIPT_CLIP_PATH.startsWith("polygon(0 0, 100% 0")).toBe(true);
    expect(RECEIPT_CLIP_PATH.endsWith(")")).toBe(true);
  });
});
