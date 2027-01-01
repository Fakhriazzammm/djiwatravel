import { describe, expect, it } from "vitest";
import { cheapestOffers } from "@/lib/esim-cheapest";

const offer = (packageCode: string, price: number, extra = {}) => ({
  packageCode,
  price,
  name: "Japan 10GB",
  location: "JP",
  volume: 10 * 1024 ** 3,
  duration: 15,
  ...extra,
});

describe("cheapestOffers", () => {
  it("keeps the cheapest provider for an identical offer", () => {
    const result = cheapestOffers([
      offer("JP10", 15000),
      offer("iak:jp10", 14000),
      offer("firsty:jp10", 16000, { volume: 10_000 * 1024 ** 2 }),
    ]);
    expect(result.map((pkg) => pkg.packageCode)).toEqual(["iak:jp10"]);
  });

  it("keeps offers that differ in quota, validity, countries or allowance kind", () => {
    const offers = [
      offer("A", 1),
      offer("iak:b", 2, { duration: 30 }),
      offer("iak:c", 2, { volume: 5 * 1024 ** 3 }),
      offer("iak:d", 2, { location: "JP,KR" }),
      offer("iak:e", 2, { name: "Japan 10GB/Day" }),
    ];
    expect(cheapestOffers(offers)).toHaveLength(5);
  });

  it("never lets an unavailable offer win", () => {
    const result = cheapestOffers([offer("JP10", 15000), offer("iak:x", 1, { available: false })]);
    expect(result.map((pkg) => pkg.packageCode)).toEqual(["JP10"]);
  });
});
