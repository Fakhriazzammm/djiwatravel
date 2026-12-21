/** Pure mapping of Firsty package and usage reads into the rows of migration 095. */

export type FirstyPackageRow = {
  packageReference: string;
  externalTransactionId: string | null;
  planReference: string | null;
  status: string;
  allowanceMb: number | null;
  activatedAt: string | null;
  expiresAt: string | null;
  usedMb: number | null;
  remainingMb: number | null;
};

type RawPackage = {
  packageReference?: unknown;
  externalTransactionId?: unknown;
  planReference?: unknown;
  status?: unknown;
  activatedAt?: unknown;
  expiresAt?: unknown;
  usage?: { total?: unknown; used?: unknown; remaining?: unknown; unit?: unknown } | null;
};

const MB_PER_UNIT: Record<string, number> = { mb: 1, gb: 1024, kb: 1 / 1024 };

const str = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value : null;

function mb(value: unknown, unit: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const amount = Number(value);
  const scale = MB_PER_UNIT[String(unit ?? "mb").toLowerCase()];
  return Number.isFinite(amount) && scale ? amount * scale : null;
}

/** Lifecycle states Firsty documents for a package; anything else is kept as sent. */
export function normalizeFirstyPackageStatus(value: unknown): string {
  const status = String(value ?? "").trim().toLowerCase();
  return status === "" ? "pending" : status;
}

/**
 * Joins the packages list with the usage read by packageReference. Usage is a running total, so the
 * newest read simply replaces the older one.
 */
export function mapFirstyPackages(
  packagesBody: { data?: { packages?: RawPackage[] } } | null | undefined,
  usageBody: { data?: { packages?: RawPackage[] } } | null | undefined,
): FirstyPackageRow[] {
  const usageByRef = new Map<string, RawPackage>();
  for (const entry of usageBody?.data?.packages ?? []) {
    const ref = str(entry.packageReference);
    if (ref) usageByRef.set(ref, entry);
  }
  const rows: FirstyPackageRow[] = [];
  for (const pkg of packagesBody?.data?.packages ?? []) {
    const packageReference = str(pkg.packageReference);
    if (!packageReference) continue;
    const usage = (usageByRef.get(packageReference)?.usage ?? pkg.usage) ?? null;
    rows.push({
      packageReference,
      externalTransactionId: str(pkg.externalTransactionId),
      planReference: str(pkg.planReference),
      status: normalizeFirstyPackageStatus(pkg.status),
      allowanceMb: mb(usage?.total, usage?.unit),
      activatedAt: str(pkg.activatedAt),
      expiresAt: str(pkg.expiresAt),
      usedMb: mb(usage?.used, usage?.unit),
      remainingMb: mb(usage?.remaining, usage?.unit),
    });
  }
  return rows;
}

/** Package events whose handler should re-read packages and usage. */
export function isFirstyPackageEvent(type: string): boolean {
  return type.startsWith("package.");
}

/** Statuses after which a package is finished and no longer needs polling. */
export function isFirstyPackageFinished(status: string): boolean {
  return ["ended", "exhausted", "expired", "terminated", "deleted"].includes(status);
}

/** Postgres "undefined_table": migration 095 is not applied yet, so Firsty package data is simply absent. */
export function isMissingTableError(error: unknown): boolean {
  const e = error as { code?: unknown; cause?: { code?: unknown } } | null;
  return e?.code === "42P01" || e?.cause?.code === "42P01";
}
