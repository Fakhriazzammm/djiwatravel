import {
  activeEsimProvider,
  fetchProviderBalance,
  providerForPackageCode,
  type EsimProviderName,
} from "./esim-provider";
import {
  affordableCeilingUsd,
  checkoutSellabilityDecision,
  partitionSellability,
  requiredUnits,
  sellabilityMode,
  type BalanceSnapshot,
  type SellabilityMode,
  type SellablePackage,
} from "./sellability";
import { classifyOrderFulfillment } from "./esim-preorder";
import { getAdminHiddenPackages } from "./package-visibility.server";
import { reportProviderShortage } from "./provider-shortage-alert.server";
import { dailyPlanCapEnforced, isDailyPlanName } from "./daily-plan-cap";

/**
 * Server side of balance-aware sellability: one cached balance read shared by every catalogue page,
 * plus the checkout gate that makes the rule authoritative.
 */

const CACHE_TTL_MS = 30_000;
/** Fail-open window: a balance we read within the hour is still good enough to decide with. */
const LAST_KNOWN_MAX_AGE_MS = 60 * 60 * 1000;
const SHADOW_LOG_INTERVAL_MS = 60_000;

type BalanceMemo = {
  lastKnown: { units: number; at: number } | null;
  inflight: Promise<number> | null;
};
const balanceMemos = new Map<EsimProviderName, BalanceMemo>();
let lastShadowLogAt = 0;

function memoFor(provider: EsimProviderName): BalanceMemo {
  let memo = balanceMemos.get(provider);
  if (!memo) {
    memo = { lastKnown: null, inflight: null };
    balanceMemos.set(provider, memo);
  }
  return memo;
}

/** Single-flight so a burst of catalogue page loads cannot stampede the provider. */
async function readProviderBalance(provider: EsimProviderName): Promise<number> {
  const memo = memoFor(provider);
  if (!memo.inflight) {
    memo.inflight = fetchProviderBalance(provider)
      .then((balance) => balance.balanceUnits)
      .finally(() => {
        memo.inflight = null;
      });
  }
  try {
    const units = await memo.inflight;
    memo.lastKnown = { units, at: Date.now() };
    return units;
  } catch (error) {
    throw error instanceof Error ? error : new Error("Saldo provider tidak terbaca");
  }
}

/** Balance of one provider wallet; defaults to the provider that sells new packages. */
export async function getBalanceSnapshot(
  options: { forceRefresh?: boolean; provider?: EsimProviderName } = {},
): Promise<BalanceSnapshot> {
  const provider = options.provider ?? activeEsimProvider();
  const memo = memoFor(provider);
  const lastKnown = memo.lastKnown;
  const now = Date.now();
  if (!options.forceRefresh && lastKnown && now - lastKnown.at < CACHE_TTL_MS) {
    return { balanceUnits: lastKnown.units, capturedAtMs: lastKnown.at, source: "cache" };
  }
  try {
    const units = await readProviderBalance(provider);
    return { balanceUnits: units, capturedAtMs: memo.lastKnown?.at ?? now, source: "live" };
  } catch (error) {
    if (!options.forceRefresh && lastKnown && now - lastKnown.at <= LAST_KNOWN_MAX_AGE_MS) {
      return { balanceUnits: lastKnown.units, capturedAtMs: lastKnown.at, source: "last-known" };
    }
    console.warn("[travel] saldo provider tidak terbaca, kelayakan jual dilewati (fail-open)", {
      provider,
      reason: error instanceof Error ? error.message.slice(0, 160) : "unknown",
    });
    return { balanceUnits: null, capturedAtMs: null, source: "unknown" };
  }
}

export type SellabilityState = {
  mode: SellabilityMode;
  /** Active provider's snapshot (kept for callers that only knew one wallet). */
  snapshot: BalanceSnapshot;
  /** One snapshot per provider that actually sells: each wallet gates its own packages. */
  snapshots: Partial<Record<EsimProviderName, BalanceSnapshot>>;
  /** True only when no provider balance could be read at all. */
  balanceUnknown: boolean;
  hidden: Set<string>;
  preorderable: Set<string>;
  hiddenCount: number;
  sellableCount: number;
};

/**
 * Sellability for one catalogue page. In `shadow` the answer is logged but the caller still shows
 * everything, so the rule can be validated against real traffic before it is enforced.
 */
export async function getSellabilityState<T extends SellablePackage & { name?: string }>(
  packages: readonly T[],
): Promise<SellabilityState> {
  const [state, adminHidden] = await Promise.all([
    getBalanceSellabilityState(packages),
    getAdminHiddenPackages(),
  ]);
  const hidden = new Set(state.hidden);
  const preorderable = new Set(state.preorderable);
  for (const pkg of packages) {
    if (adminHidden.has(pkg.packageCode)) {
      hidden.add(pkg.packageCode);
      preorderable.delete(pkg.packageCode);
      continue;
    }
    // Fail closed on an uncapped "per day" plan: we charge for a fixed number of service days and
    // the enforcement sweep is what stops the provider billing after them. With that switch off,
    // selling one means paying for whatever the customer uses for up to a year — so it is hidden
    // instead of promised.
    if (pkg.name !== undefined && isDailyPlanName(pkg.name) && !dailyPlanCapEnforced(process.env)) {
      hidden.add(pkg.packageCode);
      preorderable.delete(pkg.packageCode);
    }
  }
  return {
    ...state,
    hidden,
    preorderable,
    hiddenCount: hidden.size,
    sellableCount: packages.filter((pkg) => !hidden.has(pkg.packageCode)).length,
  };
}

async function assertNotAdminHidden(pkg: SellablePackage) {
  if ((await getAdminHiddenPackages()).has(pkg.packageCode))
    throw new Error("Paket eSIM ini sedang tidak dijual.");
}

async function getBalanceSellabilityState<T extends SellablePackage>(
  packages: readonly T[],
): Promise<SellabilityState> {
  const mode = sellabilityMode();
  const active = activeEsimProvider();
  const unknown: BalanceSnapshot = { balanceUnits: null, capturedAtMs: null, source: "unknown" };
  if (mode === "off") {
    return {
      mode,
      snapshot: unknown,
      snapshots: {},
      balanceUnknown: false,
      hidden: new Set<string>(),
      preorderable: new Set<string>(),
      hiddenCount: 0,
      sellableCount: packages.length,
    };
  }

  // Each provider has its own wallet: a package is sellable only when the wallet that will pay for
  // it can cover it. Grouping keeps one balance read per provider per page.
  const groups = new Map<EsimProviderName, T[]>();
  for (const pkg of packages) {
    const provider = providerForPackageCode(pkg.packageCode);
    const list = groups.get(provider);
    if (list) list.push(pkg);
    else groups.set(provider, [pkg]);
  }
  const providers = [...groups.keys()];
  const snapshots: Partial<Record<EsimProviderName, BalanceSnapshot>> = {};
  await Promise.all(
    providers.map(async (provider) => {
      snapshots[provider] = await getBalanceSnapshot({ provider });
    }),
  );
  const snapshot = snapshots[active] ?? snapshots[providers[0] ?? active] ?? unknown;
  const balanceUnknown = providers.every((provider) => snapshots[provider]?.balanceUnits === null);

  const hidden = new Set<string>();
  const preorderable = new Set<string>();
  let hiddenCount = 0;
  for (const provider of providers) {
    const partition = partitionSellability(groups.get(provider)!, snapshots[provider] ?? unknown);
    hiddenCount += partition.hiddenCount;
    if (mode === "shadow") continue;
    for (const code of partition.hidden) hidden.add(code);
    for (const code of partition.preorderable) preorderable.add(code);
  }
  if (mode === "shadow") {
    const now = Date.now();
    if (hiddenCount > 0 && now - lastShadowLogAt > SHADOW_LOG_INTERVAL_MS) {
      lastShadowLogAt = now;
      console.info("[travel] sellability shadow", {
        balanceUnits: snapshot.balanceUnits,
        balanceSource: snapshot.source,
        ceilingUsd: affordableCeilingUsd(snapshot),
        listed: packages.length,
        wouldHide: hiddenCount,
      });
    }
  }
  return {
    mode,
    snapshot,
    snapshots,
    balanceUnknown,
    hidden,
    preorderable,
    hiddenCount,
    sellableCount: packages.length - hidden.size,
  };
}

/** Tells Admin (alert row + email) that a customer wanted something the supplier wallet cannot cover. */
async function alertShortage(pkg: SellablePackage, snapshot: BalanceSnapshot) {
  const unknown = snapshot.balanceUnits === null || !Number.isFinite(snapshot.balanceUnits);
  await reportProviderShortage({
    kind: "esim",
    ref: pkg.packageCode,
    label: `Paket eSIM ${pkg.packageCode}`,
    reason: unknown ? "balance_unknown" : "unaffordable",
    requiredUnits: Number.isFinite(pkg.providerPriceUnits)
      ? requiredUnits(pkg.providerPriceUnits)
      : null,
    balanceUnits: unknown ? null : snapshot.balanceUnits,
  });
}

/**
 * The authoritative check, run right before an order is created. A customer must never pay for a
 * package whose provider price we cannot cover.
 */
export async function assertPackageSellableForOrder(pkg: SellablePackage): Promise<void> {
  await assertNotAdminHidden(pkg);
  // Catalog reads intentionally degrade safely, but checkout is a payment authority boundary.
  // Never create an order when the provider balance is unknown, regardless of display mode.
  const provider = providerForPackageCode(pkg.packageCode);
  const snapshot = await getBalanceSnapshot({ provider });
  const decision = checkoutSellabilityDecision(pkg, snapshot);
  if (!decision.ok && decision.reason !== "provider_cost_invalid")
    await alertShortage(pkg, snapshot);
  if (!decision.ok && decision.reason === "balance_unknown") {
    throw new Error("Checkout sementara tidak tersedia karena saldo provider belum terverifikasi.");
  }
  if (!decision.ok) {
    console.warn("[travel] paket diblokir karena saldo provider tidak cukup", {
      packageCode: pkg.packageCode,
      balanceUnits: snapshot.balanceUnits,
      balanceSource: snapshot.source,
    });
    throw new Error("Paket ini sedang habis (sold out). Silakan pilih paket lain.");
  }
}

/** Rechecks the provider balance for checkout; preorder is granted only for a known shortage. */
export async function resolveOrderFulfillment(
  pkg: SellablePackage,
  _requestedPreorder?: boolean,
): Promise<"instant" | "preorder"> {
  await assertNotAdminHidden(pkg);
  const snapshot = await getBalanceSnapshot({ provider: providerForPackageCode(pkg.packageCode) });
  const verdict = checkoutSellabilityDecision(pkg, snapshot);
  if (!verdict.ok && verdict.reason !== "provider_cost_invalid") await alertShortage(pkg, snapshot);
  const decision = classifyOrderFulfillment({
    requestedPreorder: true, // a known shortage always becomes a pre-order; never a dead end
    sellable: verdict.ok,
    balanceKnown: snapshot.balanceUnits !== null && Number.isFinite(snapshot.balanceUnits),
    packageValid: verdict.ok || verdict.reason !== "provider_cost_invalid",
  });
  if (decision.mode !== "unavailable") return decision.mode;
  if (decision.reason === "balance_unknown") {
    throw new Error("Checkout sementara tidak tersedia karena saldo provider belum terverifikasi.");
  }
  if (decision.reason === "package_invalid") {
    throw new Error("Harga paket belum dapat diverifikasi. Silakan coba lagi.");
  }
  throw new Error("Paket ini sedang habis (sold out). Silakan pilih Pre-order atau paket lain.");
}
