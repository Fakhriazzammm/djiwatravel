import { getShopperCatalog, getShopperStatus } from "./personal-shopper.fn";
import {
  DEFAULT_SHOPPER_CONFIG,
  SHOPPER_COUNTRIES,
  normalizeShopperConfig,
} from "./personal-shopper";

/** Status plus the first open country's catalogue: the data behind every Titip Belanja home page. */
export async function loadShopperHome() {
  const status = await getShopperStatus().catch(() => ({
    config: DEFAULT_SHOPPER_CONFIG,
    available: false,
  }));
  const config = normalizeShopperConfig(status.config);
  const first = SHOPPER_COUNTRIES.find((c) => config.enabled && config.countries[c.code])?.code;
  const catalog = first
    ? await getShopperCatalog({ data: { country: first } }).catch(() => null)
    : null;
  return {
    config,
    available: status.available,
    open: Boolean(catalog && catalog.open),
    products: catalog?.products ?? [],
    updatedAt: catalog?.updatedAt ?? null,
  };
}
