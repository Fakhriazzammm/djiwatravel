// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ReceiptPrinter } from "@/components/receipt-printer";

// A customer who paid must get the whole receipt. The machine keeps the paper inside while the
// payment is pending, and the paper container sizes to the paper itself so a long receipt
// (order rows + QR + install steps) is never cut off by a fixed height.
describe("ReceiptPrinter", () => {
  const renderPrinter = (stage: "processing" | "complete") =>
    render(
      <ReceiptPrinter stage={stage} statusText="eSIM sedang diproses">
        <p>Total Rp39.000</p>
        <p>Baris panjang yang menentukan tinggi kertas struk.</p>
      </ReceiptPrinter>,
    );

  it("keeps the paper in the machine while the payment is pending", () => {
    const { container } = renderPrinter("processing");
    expect(container.querySelector("[data-receipt-stage]")).toHaveAttribute(
      "data-receipt-stage",
      "processing",
    );
  });

  it("feeds the paper out once the order is paid", () => {
    const { container } = renderPrinter("complete");
    expect(container.querySelector("[data-receipt-stage]")).toHaveAttribute(
      "data-receipt-stage",
      "complete",
    );
    expect(screen.getByTestId("receipt-paper")).toBeInTheDocument();
  });

  it("never caps the paper height, so the footer is not clipped", () => {
    const { container } = renderPrinter("complete");
    const output = container.querySelector(".receipt-output");
    // No fixed/limited height utility on the paper container.
    expect(output?.className).not.toMatch(/(^|\s)h-\S+/);
    expect(output?.className).not.toMatch(/(^|\s)max-h-\S+/);
    expect(screen.getByText("Total Rp39.000")).toBeInTheDocument();
  });
});
