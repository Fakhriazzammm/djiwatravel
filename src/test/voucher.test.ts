import { describe, expect, it } from "vitest";
import {
  MIN_PAYABLE_IDR,
  computeVoucherDiscount,
  normalizeVoucherCode,
  voucherIneligibleReason,
  voucherInputSchema,
  type VoucherRecord,
} from "@/lib/voucher";

const base: VoucherRecord = {
  id: "v1",
  code: "HEMAT10",
  title: "Hemat 10%",
  description: "",
  kind: "percent",
  value: 10,
  maxDiscountIdr: null,
  minSpendIdr: 0,
  products: ["esim"],
  membersOnly: false,
  internationalOnly: false,
  listed: true,
  active: true,
  startsAt: null,
  endsAt: null,
  usageLimit: null,
  perCustomerLimit: 1,
};
const ctx = {
  product: "esim" as const,
  priceIdr: 52_000,
  locationCodes: ["JP"],
  isMember: false,
  usage: { total: 0, byCustomer: 0 },
};

describe("computeVoucherDiscount", () => {
  it("takes a percentage, rounded down, capped by max", () => {
    expect(computeVoucherDiscount(base, 52_000)).toBe(5_200);
    expect(computeVoucherDiscount({ ...base, maxDiscountIdr: 3_000 }, 52_000)).toBe(3_000);
  });
  it("never takes an order below the minimum payable amount", () => {
    expect(computeVoucherDiscount({ ...base, kind: "fixed", value: 60_000 }, 52_000)).toBe(
      52_000 - MIN_PAYABLE_IDR,
    );
    expect(computeVoucherDiscount(base, MIN_PAYABLE_IDR)).toBe(0);
  });
});

describe("voucherIneligibleReason", () => {
  it("accepts a normal voucher", () => {
    expect(voucherIneligibleReason(base, ctx)).toBeNull();
  });
  it("applies the window, product, member, minimum and usage rules", () => {
    const now = new Date("2026-06-01T00:00:00Z");
    expect(voucherIneligibleReason({ ...base, active: false }, ctx)).toMatch(/tidak aktif/);
    expect(
      voucherIneligibleReason({ ...base, startsAt: "2026-07-01T00:00:00Z" }, { ...ctx, now }),
    ).toMatch(/belum berlaku/);
    expect(
      voucherIneligibleReason({ ...base, endsAt: "2026-05-01T00:00:00Z" }, { ...ctx, now }),
    ).toMatch(/berakhir/);
    expect(voucherIneligibleReason({ ...base, products: ["other"] }, ctx)).toMatch(/produk/);
    expect(voucherIneligibleReason({ ...base, membersOnly: true }, ctx)).toMatch(/member/);
    expect(
      voucherIneligibleReason({ ...base, membersOnly: true }, { ...ctx, isMember: true }),
    ).toBeNull();
    expect(voucherIneligibleReason({ ...base, minSpendIdr: 100_000 }, ctx)).toMatch(
      /Minimal belanja/,
    );
    expect(
      voucherIneligibleReason(
        { ...base, usageLimit: 5 },
        { ...ctx, usage: { total: 5, byCustomer: 0 } },
      ),
    ).toMatch(/Kuota/);
    expect(voucherIneligibleReason(base, { ...ctx, usage: { total: 1, byCustomer: 1 } })).toMatch(
      /sudah memakai/,
    );
  });
});

describe("international-only voucher", () => {
  const intl = { ...base, internationalOnly: true };
  it("accepts packages without Indonesia and rejects domestic or unknown coverage", () => {
    expect(voucherIneligibleReason(intl, ctx)).toBeNull();
    expect(voucherIneligibleReason(intl, { ...ctx, locationCodes: ["ID"] })).toMatch(
      /internasional/,
    );
    expect(voucherIneligibleReason(intl, { ...ctx, locationCodes: ["JP", "id"] })).toMatch(
      /internasional/,
    );
    expect(voucherIneligibleReason(intl, { ...ctx, locationCodes: [] })).toMatch(/internasional/);
  });
});

describe("voucher input", () => {
  const valid = {
    code: " hemat 10 ",
    title: "Hemat",
    kind: "percent",
    value: "10",
    products: ["esim"],
    reason: "kampanye baru",
  };
  it("normalizes the code and coerces form strings", () => {
    const out = voucherInputSchema.parse(valid);
    expect(out.code).toBe("HEMAT10");
    expect(out.value).toBe(10);
    expect(out.maxDiscountIdr).toBeNull();
    expect(normalizeVoucherCode("a b")).toBe("AB");
  });
  it("rejects percent over 100, an inverted window and a missing reason", () => {
    expect(voucherInputSchema.safeParse({ ...valid, value: 150 }).success).toBe(false);
    expect(
      voucherInputSchema.safeParse({
        ...valid,
        startsAt: "2026-06-02T00:00:00Z",
        endsAt: "2026-06-01T00:00:00Z",
      }).success,
    ).toBe(false);
    expect(voucherInputSchema.safeParse({ ...valid, reason: "" }).success).toBe(false);
  });
});
