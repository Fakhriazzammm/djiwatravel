import { randomBytes, randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";

import {
  customerOrderItems,
  customerOrderPaymentDetails,
  customerOrders,
} from "../../drizzle/schema";
import { db } from "../db/client.server";
import { getAuthenticatedUser } from "./customer-session.fn";
import { readCustomerProfile } from "./customer-profile.server";
import {
  CUSTOMER_PROFILE_GENDERS,
  isCustomerProfileComplete,
  type CustomerProfileGender,
} from "./customer-profile";
import { isFirstyPackageCode } from "./firsty-catalog";
import { iccidSchema } from "./esim-topup";
import { requireTopupPackage } from "./esim-topup-target.server";
import { loadLiveResellerPackage, type ResellerCatalogPackage } from "./esim-access-catalog";
import { getResellerCatalog } from "./reseller-catalog-cache";
import { resolveOrderFulfillment } from "./sellability.server";
import { sanitizeDeviceSignature } from "./device-signature.server";
import { redeemVoucherInTx } from "./voucher.server";

export const AUTH_PAYMENT_METHODS = ["qris", "djiwa_pay"] as const;

export const createAuthenticatedOrderSchema = z.object({
  packageCode: z.string().trim().min(1).max(160),
  paymentMethod: z.enum(AUTH_PAYMENT_METHODS),
  idempotencyKey: z.string().uuid(),
  preorderRequested: z.boolean().optional().default(false),
  /** Firsty top-up: the member's own order whose eSIM receives the package. */
  topupForOrderId: z.string().uuid().optional(),
  /** Top-up by ICCID: anyone holding the number may pay for data on that eSIM. */
  topupIccid: iccidSchema.optional(),
  voucherCode: z.string().trim().max(40).optional(),
  /** Bought as a subscription: the package renews every period (Firsty packages Admin opened for it). */
  subscribe: z.boolean().optional().default(false),
  deviceSignature: z.unknown().optional(),
});

export type CreateAuthenticatedOrderInput = z.input<typeof createAuthenticatedOrderSchema>;

export const createAuthenticatedOrderInput = (data: unknown) =>
  createAuthenticatedOrderSchema.parse(data);

const orderSummaryColumns = {
  id: customerOrders.id,
  publicOrderCode: customerOrders.publicOrderCode,
  status: customerOrders.status,
  totalAmount: customerOrders.totalAmount,
  customerAuthSubject: customerOrders.customerAuthSubject,
  createdAt: customerOrders.createdAt,
  paymentExpiresAt: customerOrders.paymentExpiresAt,
  fulfillmentMode: customerOrders.fulfillmentMode,
  preorderStatus: customerOrders.preorderStatus,
  preorderDeadlineAt: customerOrders.preorderDeadlineAt,
};

/** Shape the checkout page consumes; no owner id or contact is returned to the browser. */
function toClientOrder(
  row: {
    id: string;
    publicOrderCode: string;
    status: string;
    totalAmount: string;
    createdAt: string;
    paymentExpiresAt: string | null;
    fulfillmentMode: string;
    preorderStatus: string | null;
    preorderDeadlineAt: string | null;
  },
  packageCode: string,
) {
  return {
    id: row.id,
    publicOrderCode: row.publicOrderCode,
    status: row.status,
    packageCode,
    amount: Number(row.totalAmount),
    createdAtMs: Date.parse(row.createdAt),
    paymentExpiresAtMs: row.paymentExpiresAt ? Date.parse(row.paymentExpiresAt) : null,
    fulfillmentMode: row.fulfillmentMode,
    preorderStatus: row.preorderStatus,
    preorderDeadlineAtMs: row.preorderDeadlineAt ? Date.parse(row.preorderDeadlineAt) : null,
  };
}

/**
 * Create a new order from a verified Better Auth session.
 *
 * No email, WhatsApp, or owner id is accepted from the browser: the session
 * provides the identity and the profile table provides the contact details.
 * A duplicate idempotency key returns the existing order only for the same
 * subject; a key reused by another subject is refused.
 */
/** Server-only options: never derived from browser input. */
export type InternalOrderOptions = {
  /**
   * Wholesale order: receives the exact package this order is priced from and returns the amount to
   * charge (throws to refuse). Vouchers, subscriptions, top-ups and pre-orders are refused.
   */
  resolveWholesaleIdr?: (pkg: ResellerCatalogPackage) => number;
  onCreatedTx?: (
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    orderId: string,
  ) => Promise<void>;
};

export async function createAuthenticatedOrderDraftHandler(
  {
    data,
  }: {
    data: CreateAuthenticatedOrderInput;
  },
  options: InternalOrderOptions = {},
) {
  const user = await getAuthenticatedUser();

  const stored = await readCustomerProfile(user);
  const gender = (CUSTOMER_PROFILE_GENDERS as readonly string[]).includes(stored?.gender ?? "")
    ? (stored?.gender as CustomerProfileGender)
    : null;
  const profile = stored && { ...stored, gender };
  if (!profile || !isCustomerProfileComplete(profile)) {
    throw new Error("Profil belum lengkap. Isi email dan WhatsApp di Profil sebelum checkout.");
  }

  const [existing] = await db
    .select(orderSummaryColumns)
    .from(customerOrders)
    .where(eq(customerOrders.idempotencyKey, data.idempotencyKey))
    .limit(1);
  if (existing) {
    if (existing.customerAuthSubject !== user.id) {
      throw new Error("Idempotency key ini sudah digunakan akun lain.");
    }
    return toClientOrder(existing, data.packageCode);
  }

  // Always price against the live provider catalogue; the cached catalogue is only a fallback.
  const topup = data.topupIccid
    ? await requireTopupPackage(data.topupIccid, data.packageCode)
    : null;
  const live = topup ? null : await loadLiveResellerPackage(data.packageCode).catch(() => null);
  const catalog = topup ? null : await getResellerCatalog();
  const pkg =
    topup?.pkg ?? live ?? catalog?.packages.find((item) => item.packageCode === data.packageCode);
  const topupForOrderId = topup?.originOrderId ?? data.topupForOrderId;
  if (!pkg) throw new Error("Paket eSIM tidak ditemukan atau sudah tidak tersedia");
  if (pkg.available === false) throw new Error("Paket eSIM ini sedang tidak tersedia");
  const fulfillmentMode = await resolveOrderFulfillment(pkg, data.preorderRequested ?? false);
  if (options.resolveWholesaleIdr) {
    if (data.voucherCode || data.subscribe || topupForOrderId || fulfillmentMode === "preorder")
      throw new Error(
        "Pesanan reseller tidak mendukung voucher, langganan, tambah data, atau pre-order.",
      );
    if (data.paymentMethod !== "djiwa_pay")
      throw new Error("Pesanan reseller dibayar dari saldo Djiwa Pay.");
  }
  if (fulfillmentMode === "preorder" && data.paymentMethod !== "qris")
    throw new Error("Pre-order wajib dibayar penuh lewat QRIS.");

  if (topup && (fulfillmentMode === "preorder" || data.subscribe))
    throw new Error("Isi ulang belum bisa dipesan saat stok provider kosong.");
  if (data.topupForOrderId && !topup) {
    if (fulfillmentMode === "preorder")
      throw new Error("Tambah data tidak tersedia untuk pre-order.");
    if (!isFirstyPackageCode(pkg.packageCode))
      throw new Error("Tambah data hanya untuk eSIM Firsty.");
    const origin = await db.execute(sql`
      select p.provider_order_no from public.customer_orders o
      join public.esim_provisioning_orders p on p.order_id = o.id
      where o.id = ${data.topupForOrderId}::uuid and o.customer_auth_subject = ${user.id}
        and o.topup_for_order_id is null and p.provider = 'firsty' and p.status = 'READY'
        and p.provider_order_no is not null limit 1`);
    if (origin.rows.length === 0) throw new Error("eSIM asal tidak ditemukan atau belum siap.");
  }

  let subscriptionPlanReference: string | null = null;
  if (data.subscribe) {
    if (fulfillmentMode === "preorder")
      throw new Error("Langganan tidak tersedia untuk pre-order.");
    if (data.topupForOrderId) throw new Error("Langganan tidak tersedia untuk tambah data.");
    const { ensurePackageSubscriptionPlan } = await import("./firsty-package-subscription.server");
    subscriptionPlanReference = await ensurePackageSubscriptionPlan(pkg.packageCode).catch(
      (error) => {
        console.error("[subscription] paket langganan gagal disiapkan", {
          reason: error instanceof Error ? error.message.slice(0, 160) : "unknown",
        });
        throw new Error("Langganan untuk paket ini sedang tidak tersedia.");
      },
    );
  }

  const wholesaleIdr = options.resolveWholesaleIdr?.(pkg);
  const price =
    wholesaleIdr === undefined
      ? pkg.sellingPrice
      : {
          ...pkg.sellingPrice,
          sellingPriceIdr: wholesaleIdr,
          markupIdr: wholesaleIdr - pkg.sellingPrice.providerCostIdr,
        };
  const id = randomUUID();
  const publicOrderCode = randomBytes(12).toString("hex").toUpperCase();

  await db.transaction(async (tx) => {
    // Locks the voucher and re-checks every rule; throws (no order) if it no longer applies.
    const voucher = data.voucherCode
      ? await redeemVoucherInTx(tx, {
          code: data.voucherCode,
          product: "esim",
          orderId: id,
          priceIdr: price.sellingPriceIdr,
          locationCodes: pkg.locationCodes,
          customer: user,
          email: profile.email,
        })
      : null;
    await tx.insert(customerOrders).values({
      id,
      publicOrderCode,
      status: "ORDER_CREATED",
      fulfillmentMode,
      ...(fulfillmentMode === "preorder" ? { preorderStatus: "pending_payment" } : {}),
      currencyCode: "IDR",
      subtotalAmount: String(price.providerCostIdr),
      markupAmount: String(price.markupIdr),
      totalAmount: String(price.sellingPriceIdr - (voucher?.discountIdr ?? 0)),
      ...(voucher
        ? { voucherCode: voucher.code, discountAmount: String(voucher.discountIdr) }
        : {}),
      idempotencyKey: data.idempotencyKey,
      ...(topupForOrderId ? { topupForOrderId: topupForOrderId } : {}),
      ...(subscriptionPlanReference ? { subscriptionPlanReference } : {}),
      // Ownership is set at creation and never left null.
      customerAuthSubject: user.id,
      customerAuthLinkedAt: new Date().toISOString(),
      ...sanitizeDeviceSignature(data.deviceSignature),
    });
    await tx.insert(customerOrderItems).values({
      orderId: id,
      providerPackageCode: pkg.packageCode,
      quantity: 1,
      providerUnitCost: String(price.providerCostIdr),
      markupUnitAmount: String(price.markupIdr),
      sellingUnitPrice: String(price.sellingPriceIdr),
      lineTotal: String(price.sellingPriceIdr),
      packageNameSnapshot: pkg.name,
      packageSnapshot: {
        packageCode: pkg.packageCode,
        name: pkg.name,
        locationCodes: pkg.locationCodes,
        volumeBytes: pkg.volumeBytes,
        ...(pkg.unlimited === true ? { unlimited: true } : {}),
        durationDays: pkg.durationDays,
        speed: pkg.speed ?? null,
        supportsTopUp: pkg.supportsTopUp,
        providerPriceUnits: pkg.providerPriceUnits,
      },
    });
    await tx.insert(customerOrderPaymentDetails).values({
      orderId: id,
      email: profile.email,
      whatsapp: profile.whatsapp,
      paymentMethod: data.paymentMethod,
    });
    await options.onCreatedTx?.(tx, id);
  });

  const [row] = await db
    .select(orderSummaryColumns)
    .from(customerOrders)
    .where(eq(customerOrders.id, id))
    .limit(1);
  if (!row) throw new Error("Pesanan gagal disimpan. Coba lagi.");
  return toClientOrder(row, data.packageCode);
}
