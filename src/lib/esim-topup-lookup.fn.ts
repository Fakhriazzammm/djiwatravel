import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { iccidSchema } from "@/lib/esim-topup";

/**
 * Public ICCID check. It answers with coverage and packages only (no owner, order or usage), and is
 * rate limited per visitor so numbers cannot be walked.
 */
export const lookupTopupEsim = createServerFn({ method: "POST" })
  .validator(iccidSchema)
  .handler(async ({ data }) => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const { allowPlaceSearch } = await import("@/lib/itinerary-map.server");
    const ip =
      getRequestHeader("x-real-ip")?.trim() ||
      getRequestHeader("x-forwarded-for")?.split(",").pop()?.trim() ||
      "unknown";
    if (!allowPlaceSearch(`topup:${ip}`)) return { status: "rate_limited" as const };
    const { resolveTopupTarget } = await import("@/lib/esim-topup-target.server");
    const target = await resolveTopupTarget(data);
    if (!target) return { status: "unavailable" as const };
    const { getSellabilityState } = await import("@/lib/sellability.server");
    const { toViewPackage, validityLabelFor } = await import("@/lib/package-view");
    const { hidden } = await getSellabilityState(target.packages);
    const { packageDataLabel } = await import("@/lib/package-copy");
    const seen = new Set<string>();
    const packages = target.packages
      .filter((pkg) => !hidden.has(pkg.packageCode))
      .map((pkg) => toViewPackage(pkg, true, false))
      // The provider lists network variants of one reload; keep the cheapest (sorted first).
      .filter((pkg) => {
        const label = `${packageDataLabel(pkg)}|${validityLabelFor(pkg)}`;
        return !seen.has(label) && Boolean(seen.add(label));
      });
    if (packages.length === 0) return { status: "unavailable" as const };
    return {
      status: "ok" as const,
      locationCodes: target.locationCodes,
      packages,
      djiwaPayEnabled:
        Buffer.byteLength(
          process.env["DJIWA_TRAVEL_WALLET_PAYMENT_SECRET"]?.trim() ?? "",
          "utf8",
        ) >= 32,
    };
  });
