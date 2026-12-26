import { firstyEnvironment, firstyGet, firstyPost } from "./firsty";
import { firstyPlanReference } from "./firsty-catalog";

/** What Firsty returns for an eSIM; only the fields Djiwa reads. */
export type FirstyEsim = {
  profileReference: string;
  esimReference: string;
  iccid: string;
  activationCode?: string | null;
  status?: string | null;
  lifecycleStatus?: string | null;
  subscription?: { subscriptionReference?: string; status?: string } | null;
  packages?: Array<{
    packageReference?: string;
    status?: string;
    activatedAt?: string | null;
    expiresAt?: string | null;
    usage?: { total?: number; used?: number; remaining?: number; unit?: string };
  }>;
};

/** `sandbox` is free mock data on the test network; real eSIMs (`travel_ota`) are paid from the balance. */
export function firstyEsimVariant(): "sandbox" | "travel_ota" {
  return firstyEnvironment() === "live" ? "travel_ota" : "sandbox";
}

/** provider_order_no keeps both references: every later call needs the profile and the eSIM. */
export function firstyOrderNo(
  esim: Pick<FirstyEsim, "profileReference" | "esimReference">,
): string {
  return `${esim.profileReference}:${esim.esimReference}`;
}

export function parseFirstyOrderNo(
  orderNo: string,
): { profileReference: string; esimReference: string } | null {
  const [profileReference, esimReference, extra] = orderNo.split(":");
  if (!profileReference || !esimReference || extra !== undefined) return null;
  return { profileReference, esimReference };
}

/**
 * Orders one eSIM with its package in a single call. The Djiwa transaction id is both the
 * idempotency key and the external profile id, so a retry can never buy a second eSIM.
 */
export async function placeFirstyOrder(input: {
  transactionId: string;
  packageCode: string;
  /** Bought as a subscription: Firsty orders each period's package itself, starting once the eSIM has service. */
  subscriptionPlanReference?: string | null;
}): Promise<FirstyEsim> {
  const body = await firstyPost<{ data?: FirstyEsim }>(
    "/esims",
    {
      esimVariant: firstyEsimVariant(),
      externalProfileId: input.transactionId,
      ...(input.subscriptionPlanReference
        ? { subscription: { subscriptionPlanReference: input.subscriptionPlanReference } }
        : {
            packages: [
              {
                planReference: firstyPlanReference(input.packageCode),
                externalTransactionId: input.transactionId,
              },
            ],
          }),
    },
    input.transactionId,
  );
  const esim = body.data;
  if (!esim?.profileReference || !esim.esimReference) {
    throw new Error("firsty_order_failed:no_esim_reference");
  }
  return esim;
}

export async function fetchFirstyEsim(orderNo: string): Promise<FirstyEsim> {
  const refs = parseFirstyOrderNo(orderNo);
  if (!refs) throw new Error("firsty_order_no_invalid");
  const base = `/profiles/${encodeURIComponent(refs.profileReference)}/esims/${encodeURIComponent(refs.esimReference)}`;
  const [esim, packages] = await Promise.all([
    firstyGet<{ data: FirstyEsim }>(base),
    firstyGet<{ data?: { packages?: NonNullable<FirstyEsim["packages"]> } }>(`${base}/packages`),
  ]);
  return { ...esim.data, packages: packages.data?.packages ?? [] };
}

const BYTES_PER_UNIT: Record<string, number> = { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3 };

/** Usage as bytes, or null when the unit is not a data unit we know (never guess a scale). */
function usageBytes(value: unknown, unit: unknown): number | null {
  const amount = Number(value);
  const scale = BYTES_PER_UNIT[String(unit ?? "").toLowerCase()];
  return Number.isFinite(amount) && scale ? Math.round(amount * scale) : null;
}

const PROFILE_STATUS: Record<string, string> = {
  released: "GOT_RESOURCE",
  downloaded: "CODE_USED",
  installed: "INSTALLED_REPORTED",
  enabled: "ENABLED",
  disabled: "INSTALLED_REPORTED",
  deleted: "CANCELLED",
};

/** An eSIM as the profile record the shared protection and storage code already reads. */
export function firstyEsimToProfileRecord(esim: FirstyEsim): Record<string, unknown> {
  const lifecycle = String(esim.lifecycleStatus ?? "").toLowerCase();
  const status =
    lifecycle === "terminated"
      ? "CANCELLED"
      : lifecycle === "suspended"
        ? "SUSPENDED"
        : (PROFILE_STATUS[String(esim.status ?? "").toLowerCase()] ?? "UNKNOWN");
  const pkg = esim.packages?.find((entry) => entry.usage) ?? esim.packages?.[0];
  const total = usageBytes(pkg?.usage?.total, pkg?.usage?.unit);
  const used = usageBytes(pkg?.usage?.used, pkg?.usage?.unit);
  return {
    iccid: esim.iccid,
    ...(esim.activationCode ? { ac: esim.activationCode, qrCode: esim.activationCode } : {}),
    esimStatus: status,
    ...(pkg?.expiresAt ? { expiredTime: pkg.expiresAt } : {}),
    ...(pkg?.activatedAt ? { activatedTime: pkg.activatedAt } : {}),
    ...(total !== null && total > 0 ? { totalVolume: total } : {}),
    ...(used !== null ? { orderUsage: used } : {}),
  };
}

/**
 * Puts one more package on an eSIM the customer already has (top-up). The Djiwa transaction id is
 * the idempotency key and the package's externalTransactionId, so a retry returns the first answer.
 */
export async function placeFirstyTopup(input: {
  transactionId: string;
  orderNo: string;
  packageCode: string;
}): Promise<{ packageReference: string | null }> {
  const refs = parseFirstyOrderNo(input.orderNo);
  if (!refs) throw new Error("firsty_topup_bad_order_no");
  const body = await firstyPost<{ data?: { packageReference?: string } }>(
    `/profiles/${encodeURIComponent(refs.profileReference)}/esims/${encodeURIComponent(refs.esimReference)}/packages`,
    {
      planReference: firstyPlanReference(input.packageCode),
      externalTransactionId: input.transactionId,
    },
    input.transactionId,
  );
  return { packageReference: body.data?.packageReference ?? null };
}
