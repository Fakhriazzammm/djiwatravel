import { z } from "zod";
import type { ViewPackage } from "./package-view";
import type { Order } from "./orders";

const coverageKey = (codes: readonly string[]) =>
  [...codes]
    .map((c) => c.toUpperCase())
    .sort()
    .join(",");

/**
 * Packages that can be added to an owned Firsty eSIM: Firsty only (the eSIM lives there), sellable
 * now, and the same coverage as the origin, so extra data works where the traveller already is.
 * Cheapest first.
 */
/** What a customer may type or paste: 18-22 digits, spaces ignored. */
export const iccidSchema = z
  .string()
  .max(40)
  .transform((value) => value.replace(/\D/g, ""))
  .pipe(z.string().regex(/^\d{18,22}$/, "ICCID berisi 18-22 angka."));

/** Extra data must work where the eSIM already does. */
export function topupCoverageMatches(origin: readonly string[], other: readonly string[]) {
  return coverageKey(origin) === coverageKey(other);
}

export function topupChoices(originCodes: readonly string[], packages: readonly ViewPackage[]) {
  const key = coverageKey(originCodes);
  return packages
    .filter(
      (p) =>
        p.packageCode.startsWith("firsty:") && p.sellable && coverageKey(p.locationCodes) === key,
    )
    .sort((a, b) => a.priceIdr - b.priceIdr);
}

/**
 * Whether this order's eSIM can take extra data: a live Firsty eSIM owned by the signed-in account
 * (the server only accepts member top-ups), and not itself a top-up.
 */
export function canTopup(
  o: Pick<Order, "packageId" | "fromMemberAccount" | "topupForOrderId">,
  status: string,
) {
  return (
    o.packageId.trim().startsWith("firsty:") &&
    o.fromMemberAccount === true &&
    !o.topupForOrderId &&
    (status === "READY" || status === "INSTALLED")
  );
}

/** Top-up orders placed on this eSIM, newest first, without abandoned checkouts. */
export function topupHistory(originId: string, orders: readonly Order[]) {
  return orders
    .filter(
      (o) =>
        o.topupForOrderId === originId &&
        !["CANCELLED", "EXPIRED", "ORDER_CREATED"].includes(o.status),
    )
    .sort((a, b) => b.createdAt - a.createdAt);
}
