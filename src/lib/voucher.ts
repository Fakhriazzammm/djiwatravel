import { z } from "zod";
import { rupiah } from "./pricing";

/** Products a voucher can apply to. eSIM checkout is live; add a product here when its checkout reads vouchers. */
export const VOUCHER_PRODUCTS = ["esim"] as const;
export type VoucherProduct = (typeof VOUCHER_PRODUCTS)[number];
export const VOUCHER_PRODUCT_LABEL: Record<VoucherProduct, string> = { esim: "Paket eSIM" };

/** A voucher never takes an order below this: payment gateways refuse a zero or tiny invoice. */
export const MIN_PAYABLE_IDR = 1000;

export type VoucherRecord = {
  id: string;
  code: string;
  title: string;
  description: string;
  kind: "percent" | "fixed";
  value: number;
  maxDiscountIdr: number | null;
  minSpendIdr: number;
  products: string[];
  membersOnly: boolean;
  /** Only packages that do not cover Indonesia. */
  internationalOnly: boolean;
  listed: boolean;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  perCustomerLimit: number;
};

/** What the server knows about a voucher's use so far (orders that were not cancelled/expired/refunded). */
export type VoucherUsage = { total: number; byCustomer: number };

/** A package is international unless it covers Indonesia; an unknown coverage is not trusted as international. */
export const isDomesticPackage = (locationCodes: string[]) =>
  locationCodes.length === 0 || locationCodes.some((c) => c.trim().toUpperCase() === "ID");

export const normalizeVoucherCode = (raw: string) => raw.trim().replace(/\s+/g, "").toUpperCase();

export const VOUCHER_CODE_PATTERN = /^[A-Z0-9_-]{3,24}$/;

/** Rupiah off `priceIdr`; 0 when the voucher cannot take anything off. */
export function computeVoucherDiscount(
  voucher: Pick<VoucherRecord, "kind" | "value" | "maxDiscountIdr">,
  priceIdr: number,
): number {
  if (!Number.isFinite(priceIdr) || priceIdr <= MIN_PAYABLE_IDR) return 0;
  let off =
    voucher.kind === "percent" ? Math.floor((priceIdr * voucher.value) / 100) : voucher.value;
  if (voucher.maxDiscountIdr) off = Math.min(off, voucher.maxDiscountIdr);
  return Math.max(0, Math.min(off, priceIdr - MIN_PAYABLE_IDR));
}

export type VoucherContext = {
  product: VoucherProduct;
  priceIdr: number;
  /** Country codes the package covers (provider `locationCodes`). */
  locationCodes: string[];
  isMember: boolean;
  usage: VoucherUsage;
  now?: Date;
};

/** Customer-facing (Bahasa Indonesia) reason a voucher cannot be used now, or null when it can. */
export function voucherIneligibleReason(
  voucher: VoucherRecord,
  ctx: VoucherContext,
): string | null {
  const now = (ctx.now ?? new Date()).getTime();
  if (!voucher.active) return "Voucher tidak aktif.";
  if (voucher.startsAt && Date.parse(voucher.startsAt) > now) return "Voucher belum berlaku.";
  if (voucher.endsAt && Date.parse(voucher.endsAt) <= now) return "Voucher sudah berakhir.";
  if (!voucher.products.includes(ctx.product)) return "Voucher tidak berlaku untuk produk ini.";
  if (voucher.internationalOnly && isDomesticPackage(ctx.locationCodes))
    return "Voucher hanya untuk eSIM internasional.";
  if (voucher.membersOnly && !ctx.isMember)
    return "Masuk sebagai member untuk memakai voucher ini.";
  if (ctx.priceIdr < voucher.minSpendIdr) return `Minimal belanja ${rupiah(voucher.minSpendIdr)}.`;
  if (voucher.usageLimit !== null && ctx.usage.total >= voucher.usageLimit)
    return "Kuota voucher sudah habis.";
  if (ctx.usage.byCustomer >= voucher.perCustomerLimit) return "Kamu sudah memakai voucher ini.";
  if (computeVoucherDiscount(voucher, ctx.priceIdr) <= 0)
    return "Voucher tidak berlaku untuk harga ini.";
  return null;
}

export function voucherValueLabel(v: Pick<VoucherRecord, "kind" | "value" | "maxDiscountIdr">) {
  if (v.kind === "fixed") return `Diskon ${rupiah(v.value)}`;
  return v.maxDiscountIdr
    ? `Diskon ${v.value}% (maks. ${rupiah(v.maxDiscountIdr)})`
    : `Diskon ${v.value}%`;
}

/** One voucher as the checkout shows it: the discount is already computed for this price. */
export type CheckoutVoucher = {
  code: string;
  title: string;
  description: string;
  valueLabel: string;
  minSpendIdr: number;
  endsAt: string | null;
  discountIdr: number;
  /** Null when usable; otherwise why not (the card is shown greyed out). */
  blockedReason: string | null;
};

const optionalInt = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
  z.number().int().positive().nullable(),
);
const optionalDate = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  z
    .string()
    .refine((s) => !Number.isNaN(Date.parse(s)), "Tanggal tidak valid.")
    .transform((s) => new Date(s).toISOString())
    .nullable(),
);

/** The Admin form. Validated again on the server: the browser is never trusted with a discount. */
export const voucherInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    code: z
      .string()
      .transform(normalizeVoucherCode)
      .refine((c) => VOUCHER_CODE_PATTERN.test(c), "Kode 3–24 karakter: huruf, angka, - atau _."),
    title: z.string().trim().min(1, "Judul wajib diisi.").max(80),
    description: z.string().trim().max(240).default(""),
    kind: z.enum(["percent", "fixed"]),
    value: z.coerce.number().int().positive("Nilai diskon harus lebih dari 0."),
    maxDiscountIdr: optionalInt,
    minSpendIdr: z.coerce.number().int().min(0).default(0),
    products: z.array(z.enum(VOUCHER_PRODUCTS)).min(1, "Pilih minimal satu produk."),
    membersOnly: z.boolean().default(false),
    internationalOnly: z.boolean().default(false),
    listed: z.boolean().default(true),
    active: z.boolean().default(true),
    startsAt: optionalDate,
    endsAt: optionalDate,
    usageLimit: optionalInt,
    perCustomerLimit: z.coerce.number().int().min(1).max(100).default(1),
    reason: z.string().trim().min(3, "Isi alasan perubahan.").max(300),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "percent" && v.value > 100)
      ctx.addIssue({ code: "custom", path: ["value"], message: "Persen maksimal 100." });
    if (v.startsAt && v.endsAt && Date.parse(v.endsAt) <= Date.parse(v.startsAt))
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Tanggal berakhir harus setelah mulai.",
      });
  });

export type VoucherInput = z.infer<typeof voucherInputSchema>;
