import { describe, expect, it } from "vitest";
import { canTopup, topupChoices, topupHistory } from "@/lib/esim-topup";
import type { ViewPackage } from "@/lib/package-view";
import type { Order } from "@/lib/orders";

const pkg = (code: string, codes: string[], priceIdr: number, sellable = true): ViewPackage => ({
  packageCode: code,
  name: code,
  locationCodes: codes,
  volumeBytes: 1024 ** 3,
  unlimited: false,
  durationDays: 365,
  priceIdr,
  sellable,
});

describe("topupChoices", () => {
  it("keeps sellable Firsty packages with the same coverage, cheapest first", () => {
    const choices = topupChoices(
      ["jp"],
      [
        pkg("firsty:B", ["JP"], 90_000),
        pkg("firsty:A", ["JP"], 40_000),
        pkg("firsty:SOLD", ["JP"], 10_000, false),
        pkg("firsty:ASIA", ["JP", "KR"], 20_000),
        pkg("iak:JP1", ["JP"], 5_000),
      ],
    );
    expect(choices.map((p) => p.packageCode)).toEqual(["firsty:A", "firsty:B"]);
  });

  it("matches multi-country coverage regardless of order", () => {
    const choices = topupChoices(["KR", "JP"], [pkg("firsty:ASIA", ["JP", "KR"], 20_000)]);
    expect(choices).toHaveLength(1);
  });
});

describe("topupHistory", () => {
  const order = (
    id: string,
    status: Order["status"],
    createdAt: number,
    topupForOrderId?: string,
  ) =>
    ({
      id,
      packageId: "firsty:A",
      status,
      createdAt,
      amount: 1,
      method: "qris",
      ...(topupForOrderId ? { topupForOrderId } : {}),
    }) as Order;

  it("lists this eSIM's paid or pending top-ups newest first, not abandoned ones", () => {
    const history = topupHistory("origin", [
      order("origin", "READY", 1),
      order("t1", "READY", 2, "origin"),
      order("t2", "WAITING_PAYMENT", 3, "origin"),
      order("t3", "CANCELLED", 4, "origin"),
      order("other", "READY", 5, "another"),
    ]);
    expect(history.map((o) => o.id)).toEqual(["t2", "t1"]);
  });
});

describe("canTopup", () => {
  const base = { packageId: "firsty:564E4H7S946G1N", fromMemberAccount: true };
  it("allows a live member Firsty eSIM, READY or INSTALLED", () => {
    expect(canTopup(base, "INSTALLED")).toBe(true);
    expect(canTopup(base, "READY")).toBe(true);
  });
  it("refuses guests, other providers, pending eSIMs and top-up orders", () => {
    expect(canTopup({ ...base, fromMemberAccount: false }, "INSTALLED")).toBe(false);
    expect(canTopup({ ...base, packageId: "iak:JP1" }, "INSTALLED")).toBe(false);
    expect(canTopup(base, "PROVISIONING")).toBe(false);
    expect(canTopup({ ...base, topupForOrderId: "x" }, "READY")).toBe(false);
  });
});
