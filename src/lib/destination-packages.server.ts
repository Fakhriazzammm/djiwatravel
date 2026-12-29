import { destinations, type Destination } from "./catalog";
import { getSellableDestinationCodes } from "./destination-availability.server";
import {
  regionalCoverage as extendRegionalCoverage,
  resolveCatalogDestination,
} from "./destination-availability";
import { toViewPackages } from "./package-view";
import { getResellerCatalog, isCatalogPriceCurrent } from "./reseller-catalog-cache";
import { filterPackagesByDestination } from "./reseller-catalog-view";
import { isBundleGroupCode, packagesForBundleGroup } from "./multi-country";
import { getSellabilityState } from "./sellability.server";

const REGIONAL_COVERAGE: Record<string, readonly string[]> = {
  ASIA: ["CN", "HK", "JP", "KR", "MY", "SG", "TH", "TW"],
  EU: ["EU"],
};

async function coverageFor(destination: { code: string; region: string }) {
  const seed = REGIONAL_COVERAGE[destination.code.toUpperCase()] ?? [];
  if (destination.region !== "Regional") return seed;
  const availability = await getSellableDestinationCodes(1_500);
  return extendRegionalCoverage(
    { code: destination.code, region: destination.region },
    availability,
  );
}

/**
 * The one reader of "which packages can this destination sell right now".
 *
 * The destination page, the Home package sheet and anything else that lists a destination's
 * packages go through here, so the catalogue, regional coverage and balance-aware sellability
 * rules cannot diverge between surfaces. Only display fields leave the server
 * (`toViewPackages`): the cost basis and the balance stay here.
 */
export async function getDestinationPackagesHandler(code: string) {
  const requestedCode = code.trim().toUpperCase();
  // Regional provider packages are represented by their member country codes; querying the
  // provider with a display code (for example ASIA) is rejected by some accounts, so read the full
  // list and apply the regional coverage locally.
  const seeded = resolveCatalogDestination(requestedCode, []);
  const catalog = await getResellerCatalog(
    seeded?.region === "Regional" ? undefined : requestedCode,
  );
  const destination = resolveCatalogDestination(requestedCode, catalog.packages);
  if (!destination) return null;
  // Regional destinations show the provider's own multi-country bundles (grouped from the country
  // codes eSIM Access returns); country destinations match their literal location code.
  const visible =
    destination.region === "Regional" && isBundleGroupCode(destination.code)
      ? packagesForBundleGroup(catalog.packages, destination.code)
      : filterPackagesByDestination(
          catalog.packages,
          destination.code,
          await coverageFor(destination),
        );
  const sellability = await getSellabilityState(visible);
  const balanceUnknown =
    sellability.mode === "on" &&
    (sellability.balanceUnknown ?? sellability.snapshot.balanceUnits === null);
  // Never advertise availability we cannot honour, and say so neutrally.
  const unavailable = balanceUnknown
    ? new Set(visible.map((pkg) => pkg.packageCode))
    : new Set<string>(sellability.hidden);
  return {
    destination,
    packages: toViewPackages(
      visible,
      unavailable,
      balanceUnknown ? undefined : sellability.preorderable,
    ),
    stale: catalog.stale,
    priceCurrent: isCatalogPriceCurrent(catalog.syncedAt),
    syncedAt: catalog.syncedAt,
    soldOut: unavailable.size,
    balanceUnknown,
    stockPending: balanceUnknown,
  };
}

/**
 * Regional destinations (Eropa, Asia, Global, ...) that have something to sell right now.
 * They carry no literal country code, so the country-based destination list never includes them;
 * `excludeCodes` drops the ones a caller already lists.
 */
export async function getSellableRegionalDestinations(
  excludeCodes: Iterable<string> = [],
): Promise<Destination[]> {
  const skip = new Set([...excludeCodes].map((code) => code.toUpperCase()));
  const candidates = destinations.filter(
    (d) => d.region === "Regional" && !skip.has(d.code.toUpperCase()),
  );
  const found = await Promise.all(
    candidates.map(async (d) => {
      const data = await getDestinationPackagesHandler(d.code).catch(() => null);
      return data?.packages.some((pkg) => pkg.sellable) ? d : null;
    }),
  );
  return found.filter((d): d is Destination => d !== null);
}
