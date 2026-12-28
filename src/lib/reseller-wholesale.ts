// Reseller wholesale pricing. Pure: no I/O. Wholesale = provider cost x tier multiplier,
// never below the hard floor and never above our own retail price.

export type ResellerTierName = "awal" | "menengah" | "tinggi";

export type ResellerPricingConfig = {
  tiers: Record<ResellerTierName, number>;
  /** Hard floor multiplier on provider cost. */
  floorMultiplier: number;
  /** Minimum IDR margin over provider cost per eSIM. */
  minMarginIdr: number;
  /** Lowest sell price as a fraction of our retail. */
  minSellRetailFraction: number;
  /** Highest sell price as a multiple of our retail. */
  maxSellRetailMultiple: number;
  /** 30-day eSIM count that unlocks each tier. */
  volume: { menengah: number; tinggi: number };
  roundingIdr: number;
  minTopupIdr: number;
};

export const DEFAULT_RESELLER_PRICING: ResellerPricingConfig = {
  tiers: { awal: 1.35, menengah: 1.3, tinggi: 1.25 },
  floorMultiplier: 1.2,
  minMarginIdr: 5000,
  minSellRetailFraction: 0.95,
  maxSellRetailMultiple: 1.5,
  volume: { menengah: 20, tinggi: 100 },
  roundingIdr: 500,
  minTopupIdr: 100_000,
};

export function resellerTier(
  orders30d: number,
  cfg: ResellerPricingConfig = DEFAULT_RESELLER_PRICING,
): ResellerTierName {
  if (orders30d >= cfg.volume.tinggi) return "tinggi";
  if (orders30d >= cfg.volume.menengah) return "menengah";
  return "awal";
}

const ceilTo = (n: number, step: number) => Math.ceil(n / step) * step;
const floorTo = (n: number, step: number) => Math.floor(n / step) * step;

export type WholesaleQuote = {
  wholesaleIdr: number;
  minSellIdr: number;
  maxSellIdr: number;
};

/** Returns null when the package cannot be sold to resellers without breaching the floor. */
export function quoteWholesale(
  input: { providerCostIdr: number; retailIdr: number; tier: ResellerTierName },
  cfg: ResellerPricingConfig = DEFAULT_RESELLER_PRICING,
): WholesaleQuote | null {
  const { providerCostIdr: cost, retailIdr: retail } = input;
  if (!Number.isFinite(cost) || !Number.isFinite(retail) || cost <= 0 || retail <= 0) return null;
  const step = cfg.roundingIdr;
  const floor = Math.max(
    ceilTo(cost * cfg.floorMultiplier, step),
    ceilTo(cost + cfg.minMarginIdr, step),
  );
  if (retail < floor) return null;
  const tiered = ceilTo(cost * cfg.tiers[input.tier], step);
  const wholesaleIdr = Math.min(Math.max(tiered, floor), retail);
  const minSellIdr = Math.max(wholesaleIdr, ceilTo(retail * cfg.minSellRetailFraction, step));
  const maxSellIdr = Math.max(minSellIdr, floorTo(retail * cfg.maxSellRetailMultiple, step));
  return { wholesaleIdr, minSellIdr, maxSellIdr };
}

export function clampSellPrice(quote: WholesaleQuote, wanted: number): number {
  return Math.min(quote.maxSellIdr, Math.max(quote.minSellIdr, Math.round(wanted)));
}

/** Default sell price: wholesale plus the reseller's markup percent, rounded, inside limits. */
export function defaultSellPrice(
  quote: WholesaleQuote,
  markupPercent: number,
  cfg: ResellerPricingConfig = DEFAULT_RESELLER_PRICING,
): number {
  return clampSellPrice(
    quote,
    ceilTo(quote.wholesaleIdr * (1 + markupPercent / 100), cfg.roundingIdr),
  );
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
}

/** Slugs that would collide with app routes or look official. */
export const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "app",
  "www",
  "reseller",
  "djiwa",
  "djiwatravel",
  "pay",
  "support",
  "help",
  "login",
  "wallet",
  "order",
  "checkout",
  "esim",
  "my-esim",
  "affiliate",
  "r",
  "mail",
  "blog",
  "status",
]);

export function validSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(slug) && !RESERVED_SLUGS.has(slug);
}
