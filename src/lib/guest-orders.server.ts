import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, isNull, or } from "drizzle-orm";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  customerOrderItems,
  customerOrders,
  guestOrderAccess,
  guestOrderRecoveryTokens,
  esimProvisioningOrders,
  esimProfiles,
} from "../../drizzle/schema";
import { db } from "../db/client.server";
import {
  GUEST_ACCESS_TTL_MS,
  hashGuestAccessToken,
  normalizeGuestWhatsapp,
} from "./guest-order-access.server";
import { normalizeWhatsapp, WHATSAPP_PATTERN } from "./phone";
import { getResellerCatalog } from "./reseller-catalog-cache";
import { iccidSchema } from "./esim-topup";
import { requireTopupPackage } from "./esim-topup-target.server";
import { loadLiveResellerPackage, type ResellerCatalogPackage } from "./esim-access-catalog";
import { resolveOrderFulfillment } from "./sellability.server";
import { sanitizeDeviceSignature } from "./device-signature.server";
import { redeemVoucherInTx } from "./voucher.server";
import { decryptEsimSecret } from "./esim-secret-crypto";
import { bareActivationCode } from "./esim-install-link";
import { readMayarSnapshot } from "./payment-snapshot";
import { effectivePaymentStatus } from "./payment-expiry";
import { refreshTravelOrderProvisioning } from "./esim-provisioning-refresh.server";
import { readStoredUsageForOrders } from "./esim-stored-usage.server";
import { isCustomerProfileComplete } from "./customer-profile";
import { readCustomerProfile, requireBetterAuthUser } from "./customer-profile.server";
import { resolveOptionalCustomerSession } from "./guest-session";
import { newCheckoutPaymentMethodSchema, storedPaymentMethod } from "./travel-payment-method";

async function requireCompleteWalletCustomer() {
  const { getRequestHeader } = await import("@tanstack/react-start/server");
  const user = await requireBetterAuthUser(getRequestHeader("cookie") ?? "");
  const profile = await readCustomerProfile(user);
  if (
    !profile ||
    profile.email.toLowerCase() !== user.email.toLowerCase() ||
    !isCustomerProfileComplete({ email: profile.email, whatsapp: profile.whatsapp })
  ) {
    throw new Error("Lengkapi profil member sebelum membayar dengan saldo Djiwa Pay");
  }
  return user;
}

/** A true guest may check out; a present session must verify before its order is created. */
export async function optionalSessionCustomer() {
  const { getRequestHeader } = await import("@tanstack/react-start/server");
  const cookie = getRequestHeader("cookie") ?? "";
  return resolveOptionalCustomerSession(cookie, requireBetterAuthUser);
}

const createGuestOrderSchema = z.object({
  packageCode: z.string().trim().min(1).max(160),
  topupIccid: iccidSchema.optional(),
  email: z.string().trim().email().max(254),
  whatsapp: z
    .string()
    .trim()
    .min(9)
    .max(32)
    .transform((value) => normalizeWhatsapp(value))
    .refine((value) => WHATSAPP_PATTERN.test(value), {
      message: "Nomor WhatsApp belum valid. Contoh: 08123456789.",
    }),
  paymentMethod: newCheckoutPaymentMethodSchema,
  idempotencyKey: z.string().uuid(),
  accessToken: z.string().min(32).max(256),
  preorderRequested: z.boolean().optional().default(false),
  voucherCode: z.string().trim().max(40).optional(),
  deviceSignature: z.unknown().optional(),
});

export const createGuestOrderDraftInput = (data: z.input<typeof createGuestOrderSchema>) =>
  createGuestOrderSchema.parse(data);
export type GuestOrderOptions = {
  /** Reseller store sale: receives the exact package and returns the price the customer pays. */
  resolveSellIdr?: (pkg: ResellerCatalogPackage) => number;
  onCreatedTx?: (
    tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
    orderId: string,
  ) => Promise<void>;
};

export const createGuestOrderDraftHandler = async (
  {
    data,
  }: {
    data: ReturnType<typeof createGuestOrderDraftInput>;
  },
  options: GuestOrderOptions = {},
) => {
  const walletCustomer =
    data.paymentMethod === "djiwa_pay" ? await requireCompleteWalletCustomer() : null;
  // Members derive ownership from the verified session; true guests own the order through its
  // high-entropy access token. Wallet payment always requires a verified member.
  const sessionCustomer = walletCustomer ?? (await optionalSessionCustomer());
  if (data.paymentMethod === "djiwa_pay" && !sessionCustomer)
    throw new Error("Masuk sebagai member untuk membayar dengan saldo Djiwa Pay.");
  const phone = normalizeGuestWhatsapp(data.whatsapp);
  const accessTokenHash = hashGuestAccessToken(data.accessToken);
  const previous = await db
    .select()
    .from(customerOrders)
    .where(eq(customerOrders.idempotencyKey, data.idempotencyKey))
    .limit(1);
  if (previous[0]) {
    const guest = await db
      .select({
        accessTokenHash: guestOrderAccess.accessTokenHash,
        expiresAt: guestOrderAccess.expiresAt,
        paymentMethod: guestOrderAccess.paymentMethod,
      })
      .from(guestOrderAccess)
      .where(eq(guestOrderAccess.orderId, previous[0].id))
      .limit(1);
    if (guest[0]?.accessTokenHash !== accessTokenHash)
      throw new Error("Idempotency key already used");
    if (guest[0]?.paymentMethod !== data.paymentMethod)
      throw new Error("Idempotency key already used for another payment method");
    if (
      data.paymentMethod === "djiwa_pay" &&
      previous[0].customerAuthSubject !== walletCustomer?.id
    )
      throw new Error("Pesanan wallet tidak dimiliki oleh member ini");
    if (!guest[0]?.expiresAt || new Date(guest[0].expiresAt).getTime() <= Date.now())
      throw new Error("Guest access token expired");
    return {
      id: previous[0].id,
      publicOrderCode: previous[0].publicOrderCode,
      status: previous[0].status,
      amount: Number(previous[0].totalAmount),
      createdAtMs: new Date(previous[0].createdAt).getTime(),
      paymentExpiresAtMs: previous[0].paymentExpiresAt
        ? new Date(previous[0].paymentExpiresAt).getTime()
        : null,
      fulfillmentMode: previous[0].fulfillmentMode,
      preorderStatus: previous[0].preorderStatus,
      preorderDeadlineAtMs: previous[0].preorderDeadlineAt
        ? new Date(previous[0].preorderDeadlineAt).getTime()
        : null,
      packageCode: data.packageCode,
      accessToken: data.accessToken,
    };
  }

  const topup = data.topupIccid
    ? await requireTopupPackage(data.topupIccid, data.packageCode)
    : null;
  if (topup && options.resolveSellIdr) throw new Error("Toko reseller tidak menjual isi ulang.");
  const catalog = topup ? null : await getResellerCatalog();
  // Always order against the provider's current price: a cached price can be stale by the time we
  // invoice, and the provider refuses an order whose price no longer matches its catalogue. The
  // cached catalogue stays as a fallback so a provider hiccup cannot block a visible package.
  const live = topup ? null : await loadLiveResellerPackage(data.packageCode).catch(() => null);
  const pkg =
    topup?.pkg ?? live ?? catalog?.packages.find((item) => item.packageCode === data.packageCode);
  if (!pkg) throw new Error("Paket eSIM tidak ditemukan atau sudah tidak tersedia");
  if (pkg.available === false) throw new Error("Paket eSIM ini sedang tidak tersedia");
  // Authoritative gate: the catalogue badge can be seconds stale, so re-check the balance here,
  // before an order row or an invoice exists.
  const fulfillmentMode = await resolveOrderFulfillment(pkg, data.preorderRequested);
  if (fulfillmentMode === "preorder" && data.paymentMethod !== "qris")
    throw new Error("Pre-order wajib dibayar penuh lewat QRIS.");
  if (topup && fulfillmentMode === "preorder")
    throw new Error("Isi ulang belum bisa dipesan saat stok provider kosong.");
  const sellIdr = options.resolveSellIdr?.(pkg);
  if (
    sellIdr !== undefined &&
    (data.voucherCode || fulfillmentMode === "preorder" || data.paymentMethod !== "qris")
  )
    throw new Error("Toko reseller hanya mendukung pembayaran QRIS tanpa voucher atau pre-order.");
  const price =
    sellIdr === undefined
      ? pkg.sellingPrice
      : {
          ...pkg.sellingPrice,
          sellingPriceIdr: sellIdr,
          markupIdr: sellIdr - pkg.sellingPrice.providerCostIdr,
        };
  const id = randomUUID();
  const publicOrderCode = randomBytes(12).toString("hex").toUpperCase();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + GUEST_ACCESS_TTL_MS);
  const packageSnapshot = {
    packageCode: pkg.packageCode,
    name: pkg.name,
    locationCodes: pkg.locationCodes,
    volumeBytes: pkg.volumeBytes,
    ...(pkg.unlimited === true ? { unlimited: true } : {}),
    durationDays: pkg.durationDays,
    speed: pkg.speed ?? null,
    supportsTopUp: pkg.supportsTopUp,
    // Stored so provisioning can always tell the provider price apart from the IDR cost.
    providerPriceUnits: pkg.providerPriceUnits,
  };

  let payable = price.sellingPriceIdr;
  await db.transaction(async (tx) => {
    // Locks the voucher and re-checks every rule; throws (no order) if it no longer applies.
    const voucher = data.voucherCode
      ? await redeemVoucherInTx(tx, {
          code: data.voucherCode,
          product: "esim",
          orderId: id,
          priceIdr: price.sellingPriceIdr,
          locationCodes: pkg.locationCodes,
          customer: sessionCustomer,
          email: data.email,
        })
      : null;
    payable = price.sellingPriceIdr - (voucher?.discountIdr ?? 0);
    await tx.insert(customerOrders).values({
      id,
      publicOrderCode,
      status: "ORDER_CREATED",
      fulfillmentMode,
      ...(topup ? { topupForOrderId: topup.originOrderId } : {}),
      ...(fulfillmentMode === "preorder" ? { preorderStatus: "pending_payment" } : {}),
      currencyCode: "IDR",
      subtotalAmount: String(price.providerCostIdr),
      markupAmount: String(price.markupIdr),
      totalAmount: String(payable),
      ...(voucher
        ? { voucherCode: voucher.code, discountAmount: String(voucher.discountIdr) }
        : {}),
      idempotencyKey: data.idempotencyKey,
      ...(sessionCustomer
        ? {
            customerAuthSubject: sessionCustomer.id,
            customerAuthLinkedAt: now.toISOString(),
          }
        : {}),
      priceSnapshot: {
        ...price.configSnapshot,
        capturedAt: now.toISOString(),
        providerPriceUnits: pkg.providerPriceUnits,
        package: packageSnapshot,
      },
      expiresAt: null,
      paymentExpiresAt: expiresAt.toISOString(),
      ...sanitizeDeviceSignature(data.deviceSignature),
    });
    await tx.insert(customerOrderItems).values({
      orderId: id,
      providerPackageCode: pkg.packageCode,
      packageNameSnapshot: pkg.name,
      quantity: 1,
      providerUnitCost: String(price.providerCostIdr),
      markupUnitAmount: String(price.markupIdr),
      sellingUnitPrice: String(price.sellingPriceIdr),
      lineTotal: String(price.sellingPriceIdr),
      packageSnapshot,
    });
    await tx.insert(guestOrderAccess).values({
      orderId: id,
      accessTokenHash,
      email: data.email.toLowerCase(),
      whatsapp: phone,
      paymentMethod: data.paymentMethod,
      expiresAt: expiresAt.toISOString(),
    });
    await options.onCreatedTx?.(tx, id);
  });

  return {
    id,
    publicOrderCode,
    status: "ORDER_CREATED",
    amount: payable,
    createdAtMs: now.getTime(),
    paymentExpiresAtMs: expiresAt.getTime(),
    packageCode: pkg.packageCode,
    accessToken: data.accessToken,
    fulfillmentMode,
    preorderStatus: fulfillmentMode === "preorder" ? "pending_payment" : null,
    preorderDeadlineAtMs: null,
  };
};

export const createGuestOrderDraft = createServerFn({ method: "POST" })
  .validator(createGuestOrderSchema)
  .handler((ctx) => createGuestOrderDraftHandler(ctx));

const getGuestOrdersSchema = z
  .array(
    z.object({
      orderId: z.string().uuid(),
      accessToken: z.string().min(32).max(256),
    }),
  )
  .max(20);

export const getGuestOrdersInput = (data: z.input<typeof getGuestOrdersSchema>) =>
  getGuestOrdersSchema.parse(data);
export const getGuestOrdersHandler = async ({
  data,
}: {
  data: ReturnType<typeof getGuestOrdersInput>;
}) => {
  const records = await Promise.all(
    data.map(async ({ orderId, accessToken }) => {
      // The provider webhook is not registered on this deployment, so pull the issued eSIM profile
      // here: opening the order page is what turns PROVISIONING into READY for the customer.
      await refreshTravelOrderProvisioning(orderId).catch(() => undefined);
      const accessTokenHash = hashGuestAccessToken(accessToken);
      const rows = await db
        .select({
          id: customerOrders.id,
          publicOrderCode: customerOrders.publicOrderCode,
          status: customerOrders.status,
          topupForOrderId: customerOrders.topupForOrderId,
          amount: customerOrders.totalAmount,
          createdAt: customerOrders.createdAt,
          expiresAt: customerOrders.esimActivationExpiresAt,
          paymentExpiresAt: customerOrders.paymentExpiresAt,
          fulfillmentMode: customerOrders.fulfillmentMode,
          preorderStatus: customerOrders.preorderStatus,
          preorderDeadlineAt: customerOrders.preorderDeadlineAt,
          activationProfileExpiresAt: esimProfiles.expiresAt,
          packageCode: customerOrderItems.providerPackageCode,
          paymentProvider: customerOrders.paymentProvider,
          paymentReference: customerOrders.paymentReference,
          paymentMethod: guestOrderAccess.paymentMethod,
          guestAccessExpiresAt: guestOrderAccess.expiresAt,
          packageSnapshot: customerOrderItems.packageSnapshot,
          priceSnapshot: customerOrders.priceSnapshot,
          providerOrderNo: esimProvisioningOrders.providerOrderNo,
          providerStatus: esimProvisioningOrders.status,
          iccid: esimProfiles.iccid,
          profileStatus: esimProfiles.profileStatus,
          qrPayloadEncrypted: esimProfiles.qrPayloadEncrypted,
          activationCodeEncrypted: esimProfiles.activationCodeEncrypted,
          installable: esimProfiles.installable,
        })
        .from(customerOrders)
        .innerJoin(guestOrderAccess, eq(guestOrderAccess.orderId, customerOrders.id))
        .innerJoin(customerOrderItems, eq(customerOrderItems.orderId, customerOrders.id))
        .leftJoin(esimProvisioningOrders, eq(esimProvisioningOrders.orderId, customerOrders.id))
        .leftJoin(guestOrderRecoveryTokens, eq(guestOrderRecoveryTokens.orderId, customerOrders.id))
        .leftJoin(esimProfiles, eq(esimProfiles.provisioningOrderId, esimProvisioningOrders.id))
        .where(
          and(
            eq(customerOrders.id, orderId),
            or(
              eq(guestOrderAccess.accessTokenHash, accessTokenHash),
              and(
                eq(guestOrderRecoveryTokens.tokenHash, accessTokenHash),
                gt(guestOrderRecoveryTokens.expiresAt, new Date().toISOString()),
                isNull(guestOrderRecoveryTokens.consumedAt),
              ),
            ),
            gt(guestOrderAccess.expiresAt, new Date().toISOString()),
          ),
        )
        .limit(1);
      const row = rows[0];
      if (!row) return null;
      const snapshot = (row.packageSnapshot ?? {}) as Record<string, unknown>;
      // The invoice step stores the Mayar reference nested under `mayar`, so a
      // returning customer still gets their payment link after a reload.
      const paymentUrl = readMayarSnapshot(row.priceSnapshot).paymentUrl;
      const qrPayload = row.qrPayloadEncrypted ? decryptEsimSecret(row.qrPayloadEncrypted) : "";
      const activationCode = bareActivationCode(
        row.activationCodeEncrypted
          ? decryptEsimSecret(row.activationCodeEncrypted)
          : (qrPayload.split("$")[2] ?? ""),
      );
      const esim =
        row.installable === true && row.iccid && (qrPayload || activationCode)
          ? {
              iccid: row.iccid,
              smdp: qrPayload.startsWith("LPA:") ? (qrPayload.split("$")[1] ?? "") : "",
              activationCode,
              lpa: qrPayload,
            }
          : undefined;
      return {
        id: row.id,
        publicOrderCode: row.publicOrderCode,
        status: effectivePaymentStatus(row.status, row.paymentExpiresAt),
        amount: Number(row.amount),
        createdAtMs: new Date(row.createdAt).getTime(),
        expiresAtMs: row.activationProfileExpiresAt
          ? new Date(row.activationProfileExpiresAt).getTime()
          : row.expiresAt
            ? new Date(row.expiresAt).getTime()
            : null,
        paymentExpiresAtMs: row.paymentExpiresAt ? new Date(row.paymentExpiresAt).getTime() : null,
        fulfillmentMode: row.fulfillmentMode as "instant" | "preorder",
        preorderStatus: row.preorderStatus,
        preorderDeadlineAtMs: row.preorderDeadlineAt
          ? new Date(row.preorderDeadlineAt).getTime()
          : null,
        ...(row.topupForOrderId ? { topupForOrderId: row.topupForOrderId } : {}),
        packageCode: row.packageCode,
        paymentMethod: storedPaymentMethod(row.paymentMethod),
        paymentProvider: row.paymentProvider,
        paymentReference: row.paymentReference,
        ...(paymentUrl ? { paymentUrl } : {}),
        ...(row.providerOrderNo ? { providerOrderNo: row.providerOrderNo } : {}),
        ...(row.profileStatus ? { profileStatus: row.profileStatus } : {}),
        ...(esim ? { esim } : {}),
        packageSnapshot: {
          name: typeof snapshot["name"] === "string" ? snapshot["name"] : row.packageCode,
          locationCodes: Array.isArray(snapshot["locationCodes"])
            ? snapshot["locationCodes"].filter(
                (value): value is string => typeof value === "string",
              )
            : [],
          durationDays: typeof snapshot["durationDays"] === "number" ? snapshot["durationDays"] : 0,
          volumeBytes: typeof snapshot["volumeBytes"] === "number" ? snapshot["volumeBytes"] : null,
          ...(snapshot["unlimited"] === true ? { unlimited: true } : {}),
          supportsTopUp: snapshot["supportsTopUp"] === true,
        },
      };
    }),
  );
  const authorizedRecords = records.filter((record) => record !== null);
  // Only records that passed the guest-token predicate may supply provider order numbers here.
  const usageByOrder = await readStoredUsageForOrders(
    authorizedRecords.map((record) => record.providerOrderNo),
  ).catch(() => new Map());
  return authorizedRecords.map((record) => {
    const usage = record.providerOrderNo ? usageByOrder.get(record.providerOrderNo) : undefined;
    return usage ? { ...record, usage } : record;
  });
};

export const getGuestOrders = createServerFn({ method: "POST" })
  .validator(getGuestOrdersSchema)
  .handler(getGuestOrdersHandler);
