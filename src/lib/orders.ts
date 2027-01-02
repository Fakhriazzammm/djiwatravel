// Demo order store (browser). Replace with Cloud tables + webhooks when going live.
import { isGhostGuestOrder } from "./order-cache";
import { useEffect, useState } from "react";
import type { EsimProfile } from "./providers";
import { getGuestOrders } from "./guest-orders.fn";
import { createAuthenticatedOrder } from "./customer-orders.fn";
import { createGuestOrderDraft } from "./guest-orders.fn";
import { syncTripPlansFromServer } from "./travel-checklist-store";
import { claimGuestOrderForMember, getMemberOrders } from "./member-orders.fn";
import { rebuildMayarInvoice } from "./mayar-gateway";
import { createMayarInvoice } from "./mayar-gateway";
import { mapGuestOrderRecord } from "./guest-order-view";
import { effectivePaymentStatus } from "./payment-expiry";
import { guestOrderClaimCandidates } from "./travel-order-identity";
import { chargeTravelOrderWithDjiwaPay } from "./djiwa-pay-payment.fn";
import { collectDeviceSignature } from "./device-signature";
import type { NewCheckoutPaymentMethod, StoredPaymentMethod } from "./travel-payment-method";

export type OrderStatus =
  | "ORDER_CREATED"
  | "WAITING_PAYMENT"
  | "PAID"
  | "PROVISIONING"
  | "READY"
  | "INSTALLED"
  | "EXPIRED"
  | "PROVISIONING_FAILED"
  | "CANCELLED"
  | "REFUNDED";
export type Order = {
  id: string;
  /** Top-up order: extra data on the eSIM issued by this origin order. Never an eSIM of its own. */
  topupForOrderId?: string;
  publicOrderCode?: string;
  packageId: string;
  packageName?: string;
  locationCodes?: string[];
  durationDays?: number;
  volumeBytes?: number | null;
  unlimited?: boolean;
  supportsTopUp?: boolean;
  paymentUrl?: string;
  paymentReference?: string;
  amount: number;
  email?: string;
  whatsapp?: string;
  method: StoredPaymentMethod;
  status: OrderStatus;
  createdAt: number;
  expiresAt?: number;
  paymentExpiresAt?: number | null;
  esim?: EsimProfile;
  usedGb?: number;
  usageVolumeBytes?: number;
  usageMeasuredAt?: number;
  providerOrderNo?: string;
  priceSnapshot?: { amountIdr: number; capturedAt: number; currency: "IDR"; packageId: string };
  /** True when this order came from the verified member read path rather than a local guest token. */
  fromMemberAccount?: boolean;
  fulfillmentMode?: "instant" | "preorder";
  preorderStatus?: string | null;
  preorderDeadlineAt?: number | null;
};

const KEY = "djiwa.orders";
const memberOrderCache: Order[] = [];
const read = (): Order[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
};
const write = (o: Order[]) => {
  localStorage.setItem(KEY, JSON.stringify(o));
  window.dispatchEvent(new Event("djiwa-orders"));
};

type GuestCredential = { orderId: string; accessToken: string };
const claimAttempted = new Set<string>();

function guestCredentials(): GuestCredential[] {
  return Object.entries(readGuestAccess())
    .filter(
      ([orderId, token]) =>
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          orderId,
        ) &&
        typeof token === "string" &&
        token.length >= 32 &&
        token.length <= 256,
    )
    .slice(0, 20)
    .map(([orderId, accessToken]) => ({ orderId, accessToken }));
}

/** Pulls the authoritative server state for every stored guest credential. */
export async function refreshOrdersFromServer(onMerged?: (orders: Order[]) => void): Promise<void> {
  const credentials = guestCredentials();

  // Member reads are independent of the guest list: a signed-in customer must see their orders even
  // on a device that never held a guest token. An unauthenticated caller simply gets [].
  const [guestResult, memberResult] = await Promise.allSettled([
    credentials.length ? getGuestOrders({ data: credentials }) : Promise.resolve([]),
    getMemberOrders(),
  ]);

  const guestRemote =
    guestResult.status === "fulfilled" ? guestResult.value.map(mapGuestOrderRecord) : [];
  const memberRemote: Order[] =
    memberResult.status === "fulfilled"
      ? memberResult.value.map((record) => ({
          ...mapGuestOrderRecord(record),
          fromMemberAccount: true,
        }))
      : [];

  if (guestResult.status === "rejected" && memberResult.status === "rejected") return;

  if (memberResult.status === "fulfilled") {
    // Signed in: attach this device's guest purchases to the account (once per order per page
    // load), so they show on every other device, then reconcile the account's trip plans.
    const owned = new Set(memberRemote.map((order) => order.id));
    // Claim from retained credentials even when the guest read endpoint has expired their one-hour
    // access window. The claim server independently validates each token hash and session subject.
    const unclaimed = guestOrderClaimCandidates(credentials, owned, claimAttempted);
    for (const credential of unclaimed) claimAttempted.add(credential.orderId);
    if (unclaimed.length) {
      const { claimed } = await claimCredentials(unclaimed);
      if (claimed > 0) return refreshOrdersFromServer(onMerged);
    }
    void syncTripPlansFromServer();
  }

  const current = read();
  const guestAskedIds = new Set(credentials.map((credential) => credential.orderId));
  const guestById = new Map(guestRemote.map((order) => [order.id, order]));
  const memberById = new Map(memberRemote.map((order) => [order.id, order]));

  // The server copy wins over the local cache, and an order owned by the account is not shown twice.
  const seen = new Set<string>();
  const merged: Order[] = [];
  for (const order of current) {
    if (seen.has(order.id)) continue;
    if (!hasGuestOrderAccess(order.id) && !memberById.has(order.id)) continue;
    // Only trust a miss when the guest read itself succeeded and asked about this order.
    const knownToServer =
      memberById.has(order.id) ||
      guestById.has(order.id) ||
      guestResult.status !== "fulfilled" ||
      !guestAskedIds.has(order.id);
    if (isGhostGuestOrder(order, knownToServer)) continue;
    seen.add(order.id);
    merged.push(memberById.get(order.id) ?? guestById.get(order.id) ?? order);
  }
  for (const order of [...memberRemote, ...guestRemote]) {
    if (seen.has(order.id)) continue;
    seen.add(order.id);
    merged.unshift(order);
  }
  write(merged);
  onMerged?.(merged);
}

/**
 * Import the guest orders bought on this device into the signed-in account.
 *
 * The guest access token is what proves the purchase, and it is verified server-side by hash
 * comparison. Nothing is claimed by matching an email. The server refuses an order that already
 * belongs to a different account, and re-claiming is a no-op, so this is safe to call on every
 * profile visit.
 */
export async function claimGuestOrders(): Promise<{ claimed: number; already: number }> {
  const result = await claimCredentials(guestCredentials());
  if (result.claimed > 0) await refreshOrdersFromServer();
  return result;
}

async function claimCredentials(
  credentials: GuestCredential[],
): Promise<{ claimed: number; already: number }> {
  let claimed = 0;
  let already = 0;
  for (const credential of credentials) {
    try {
      const result = await claimGuestOrderForMember({ data: credential });
      if (result.claimed) claimed += 1;
      else if (result.reason === "already_member") already += 1;
    } catch {
      // Already-owned, unverified, or a transient failure: none of these should stop the loop.
    }
  }
  return { claimed, already };
}

export function useOrders() {
  const [orders, set] = useState<Order[] | null>(null);
  useEffect(() => {
    let active = true;
    // Unpaid orders past their payment window must read as expired even before the server answers.
    refreshExpiredOrders();
    const f = () =>
      set(
        read().filter((order) => order.fromMemberAccount === true || hasGuestOrderAccess(order.id)),
      );
    f();
    window.addEventListener("djiwa-orders", f);
    // Pull both ownership paths: guest orders held by this browser and every order owned by the
    // verified session, so a signed-in customer sees the same list on any device.
    void refreshOrdersFromServer(active ? (merged) => set(merged) : undefined);
    // Keep in-progress orders live: refresh on an interval and whenever the tab comes back.
    const refresh = () => {
      if (document.visibilityState === "visible")
        void refreshOrdersFromServer(active ? (merged) => set(merged) : undefined);
    };
    const timer = window.setInterval(refresh, 20_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("djiwa-orders", f);
    };
  }, []);
  return orders;
}

type InvoiceInput = Omit<Parameters<typeof createMayarInvoice>[0]["data"], "accessToken">;

function isMayarDuplicateError(error: unknown) {
  return error instanceof Error && /duplicate request|tunggu.*menit/i.test(error.message);
}

/**
 * Invoice creation talks to an external provider over the public internet, so a single slow or
 * dropped request used to leave the customer with an order and no way to pay. Retries are safe:
 * the server returns the existing invoice when one is already attached to the order.
 */
export async function createInvoiceWithRetry(
  input: InvoiceInput,
  attempts = 3,
): Promise<Awaited<ReturnType<typeof createMayarInvoice>>> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await createMayarInvoice({ data: input });
    } catch (error) {
      lastError = error;
      if (isMayarDuplicateError(error)) {
        throw new Error("Pembayaran sedang diproses. Tunggu sekitar 1 menit sebelum mencoba lagi.");
      }
      if (attempt < attempts) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 1_200));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Tagihan pembayaran gagal dibuat");
}

/**
 * Rebuilds the payment link for an order that has none: the server reads the saved contact from
 * guest_order_access and creates the Mayar invoice again, so the customer only needs the order
 * open (the access token already lives in this browser).
 */
export async function ensurePaymentLink(order: Order): Promise<string | null> {
  // Account orders pass no token: the server checks the signed-in owner. Legacy guest orders
  // still send the token saved in this browser.
  const accessToken = guestAccessTokenFor(order.id);
  const invoice = await rebuildMayarInvoice({ data: { orderId: order.id, accessToken } });
  patch(order.id, {
    paymentUrl: invoice.paymentUrl,
    paymentReference: invoice.invoiceId,
    status: "WAITING_PAYMENT",
  });
  return invoice.paymentUrl;
}

const ACCESS_KEY = "djiwa.guest-order-access";
type PendingOrder = {
  packageId: string;
  email: string;
  whatsapp: string;
  method: NewCheckoutPaymentMethod;
  guestCheckout: boolean;
  preorderRequested: boolean;
  topupForOrderId?: string;
  topupIccid?: string;
  voucherCode?: string;
  idempotencyKey: string;
  accessToken?: string;
  createdAt: number;
};
function readGuestAccess(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(ACCESS_KEY) || "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

/** Access token for one guest order, used to re-verify its payment server-side. */
export function guestAccessTokenFor(orderId: string): string | undefined {
  const token = readGuestAccess()[orderId];
  return typeof token === "string" && token.length >= 32 && token.length <= 256 ? token : undefined;
}

export function saveGuestAccess(orderId: string, accessToken: string): void {
  if (!orderId || accessToken.length < 32) return;
  const access = readGuestAccess();
  access[orderId] = accessToken;
  localStorage.setItem(ACCESS_KEY, JSON.stringify(access));
}

export function hasGuestOrderAccess(orderId: string): boolean {
  return guestAccessTokenFor(orderId) !== undefined;
}

export async function createOrder(
  o: Omit<Order, "id" | "status" | "createdAt" | "email" | "whatsapp" | "method"> & {
    email: string;
    whatsapp: string;
    method: NewCheckoutPaymentMethod;
    guestCheckout?: boolean;
    preorderRequested?: boolean;
    topupForOrderId?: string;
    topupIccid?: string;
    voucherCode?: string;
    subscribe?: boolean;
  },
): Promise<Order> {
  let pending: PendingOrder | undefined;
  try {
    pending = JSON.parse(sessionStorage.getItem("djiwa.pending-order") || "null") ?? undefined;
  } catch {
    pending = undefined;
  }
  // A retry of the same checkout within 30 minutes reuses its idempotency key, so the server
  // returns the same order instead of creating a second one.
  const matchingPending =
    pending &&
    Date.now() - pending.createdAt < 30 * 60 * 1000 &&
    pending.packageId === o.packageId &&
    pending.email === o.email &&
    pending.whatsapp === o.whatsapp &&
    pending.method === o.method &&
    pending.guestCheckout === (o.guestCheckout ?? false) &&
    pending.preorderRequested === (o.preorderRequested ?? false) &&
    pending.topupForOrderId === o.topupForOrderId &&
    pending.topupIccid === o.topupIccid &&
    pending.voucherCode === o.voucherCode
      ? pending
      : undefined;
  const idempotencyKey = matchingPending?.idempotencyKey ?? crypto.randomUUID();
  const guestCheckout = o.guestCheckout ?? false;
  if (guestCheckout && o.method !== "qris") {
    throw new Error("Masuk sebagai member untuk membayar dengan saldo Djiwa Pay.");
  }
  const accessToken = guestCheckout
    ? (matchingPending?.accessToken ?? crypto.randomUUID() + crypto.randomUUID())
    : undefined;
  const nextPending: PendingOrder = {
    packageId: o.packageId,
    email: o.email,
    whatsapp: o.whatsapp,
    method: o.method,
    guestCheckout,
    preorderRequested: o.preorderRequested ?? false,
    ...(o.topupForOrderId ? { topupForOrderId: o.topupForOrderId } : {}),
    ...(o.topupIccid ? { topupIccid: o.topupIccid } : {}),
    ...(o.voucherCode ? { voucherCode: o.voucherCode } : {}),
    idempotencyKey,
    ...(accessToken ? { accessToken } : {}),
    createdAt: Date.now(),
  };
  sessionStorage.setItem("djiwa.pending-order", JSON.stringify(nextPending));
  // One coarse device signature for the whole checkout. Detection failure is never fatal.
  // Deliberately kept out of the idempotency key and `djiwa.pending-order`.
  let deviceSignature: Awaited<ReturnType<typeof collectDeviceSignature>> | undefined;
  try {
    deviceSignature = await collectDeviceSignature();
  } catch {
    deviceSignature = undefined;
  }
  const saved = guestCheckout
    ? await createGuestOrderDraft({
        data: {
          packageCode: o.packageId,
          paymentMethod: o.method,
          idempotencyKey,
          accessToken: accessToken!,
          email: o.email,
          whatsapp: o.whatsapp,
          preorderRequested: o.preorderRequested ?? false,
          ...(o.topupIccid ? { topupIccid: o.topupIccid } : {}),
          ...(o.voucherCode ? { voucherCode: o.voucherCode } : {}),
          deviceSignature,
        },
      })
    : await createAuthenticatedOrder({
        data: {
          packageCode: o.packageId,
          paymentMethod: o.method,
          idempotencyKey,
          preorderRequested: o.preorderRequested ?? false,
          ...(o.topupForOrderId ? { topupForOrderId: o.topupForOrderId } : {}),
          ...(o.topupIccid ? { topupIccid: o.topupIccid } : {}),
          ...(o.subscribe ? { subscribe: true } : {}),
          ...(o.voucherCode ? { voucherCode: o.voucherCode } : {}),
          deviceSignature,
        },
      });
  sessionStorage.removeItem("djiwa.pending-order");
  if (accessToken) saveGuestAccess(saved.id, accessToken);
  let paymentUrl: string | undefined;
  let paymentReference: string | undefined;
  let status: OrderStatus = "WAITING_PAYMENT";
  if (o.method === "djiwa_pay") {
    try {
      const result = await chargeTravelOrderWithDjiwaPay({ data: { orderId: saved.id } });
      if (result.status === "paid") {
        status = "PAID";
        paymentReference = result.transactionId;
      } else if (result.status === "insufficient_balance" || result.status === "wallet_blocked") {
        status = "ORDER_CREATED";
      }
    } catch {
      // The order already exists. Keep it retryable; never fall through to Mayar for a wallet order.
      status = "ORDER_CREATED";
    }
  } else {
    try {
      const invoice = await createInvoiceWithRetry({
        orderId: saved.id,
        amountIdr: saved.amount,
        customerName: o.email.split("@")[0] || "Customer",
        customerEmail: o.email,
        customerMobile: o.whatsapp,
        description: `Djiwa Travel ${saved.publicOrderCode}`,
        redirectUrl: `${window.location.origin}/receipt/${saved.id}`,
      });
      paymentUrl = invoice.paymentUrl;
      paymentReference = invoice.invoiceId;
    } catch {
      // The order exists. Keep the customer on its order page, where ensurePaymentLink() can
      // rebuild the Mayar invoice without creating a second order.
      console.warn("[checkout] order saved; payment link needs recovery");
    }
  }
  const order: Order = {
    id: saved.id,
    publicOrderCode: saved.publicOrderCode,
    packageId: saved.packageCode,
    amount: saved.amount,
    email: o.email,
    whatsapp: o.whatsapp,
    method: o.method,
    status,
    paymentExpiresAt: saved.paymentExpiresAtMs,
    ...(paymentUrl ? { paymentUrl } : {}),
    ...(paymentReference ? { paymentReference } : {}),
    createdAt: saved.createdAtMs,
    fulfillmentMode: saved.fulfillmentMode === "preorder" ? "preorder" : "instant",
    preorderStatus: saved.preorderStatus,
    preorderDeadlineAt: saved.preorderDeadlineAtMs,
    priceSnapshot: {
      amountIdr: saved.amount,
      capturedAt: saved.createdAtMs,
      currency: "IDR",
      packageId: saved.packageCode,
    },
  };
  write([order, ...read()]);
  return order;
}

const patch = (id: string, p: Partial<Order>) =>
  write(read().map((o) => (o.id === id ? { ...o, ...p } : o)));

export function cancelOrder(id: string) {
  const o = read().find((x) => x.id === id);
  if (
    !o ||
    effectivePaymentStatus(o.status, o.paymentExpiresAt) === "EXPIRED" ||
    !["ORDER_CREATED", "WAITING_PAYMENT"].includes(o.status)
  )
    return false;
  patch(id, { status: "CANCELLED" });
  return true;
}

export function markInstalled(id: string) {
  const o = read().find((x) => x.id === id);
  if (!o || o.status !== "READY") return false;
  patch(id, { status: "INSTALLED" });
  return true;
}

export function refreshExpiredOrders(now = Date.now()) {
  const changed = read().map((o) =>
    effectivePaymentStatus(o.status, o.paymentExpiresAt, now) === "EXPIRED"
      ? { ...o, status: "EXPIRED" as const }
      : o.expiresAt && o.expiresAt <= now && ["READY", "INSTALLED"].includes(o.status)
        ? { ...o, status: "EXPIRED" as const }
        : o,
  );
  write(changed);
}
