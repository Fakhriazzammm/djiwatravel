import { buildJapanServicesText, type JapanParcelRate } from "./japan-services-seo";
import { formatFlightPrice } from "./flights";
import { packageCoverageLabel, packageDataLabel, packageDestinationLabel } from "./package-copy";
import { DAILY_PLAN_FUNDED_DAYS, dailyPlanFundedGbLabel } from "./daily-plan-cap";
import { isDailyPlanName, type ViewPackage } from "./package-view";
import { FLIGHT_PRICE_NOTE, flightRouteUrl, type PublicFlightFares } from "./public-flight-fares";
import { SEO_BASE_URL } from "./seo";

function planLine(plan: ViewPackage) {
  const note = isDailyPlanName(plan.name)
    ? ` (kuota harian; dibiayai ${DAILY_PLAN_FUNDED_DAYS} hari masa pakai saja, total ${dailyPlanFundedGbLabel(plan.volumeBytes)}, koneksi dihentikan otomatis)`
    : plan.durationDays >= 180
      ? " (bonus masa aktif)"
      : "";
  return `- ${plan.name}: ${packageDataLabel(plan)}${plan.locationCodes.length > 1 ? `, cakupan ${packageCoverageLabel(plan)}` : ""}, aktif ${plan.durationDays} hari${note}, ${formatFlightPrice(plan.priceIdr)} IDR. Beli (checkout): ${SEO_BASE_URL}/checkout/${encodeURIComponent(plan.packageCode)}`;
}

/**
 * Whole eSIM catalogue as plain text, one block per destination and sorted by validity then price,
 * so an assistant can answer "which one is active 7 days" and hand over a checkout link.
 * `onlyCode` keeps packages that cover that country (single-country first).
 */
export function buildEsimCatalogLines(
  esim: { syncedAt: number; packages: ViewPackage[] } | null,
  onlyCode?: string,
  /** Name of a regional destination: every package then sits in one block and states its coverage. */
  regionName?: string,
): string[] {
  const code = onlyCode?.toUpperCase();
  const packages = (esim?.packages ?? []).filter(
    (plan) => plan.sellable && (!code || plan.locationCodes.some((c) => c.toUpperCase() === code)),
  );
  if (!esim || packages.length === 0) return ["Harga paket belum tersedia."];
  const groups = new Map<string, ViewPackage[]>();
  for (const plan of packages) {
    const single = plan.locationCodes.length === 1;
    const key = regionName
      ? regionName
      : single
        ? (packageDestinationLabel(plan) ?? plan.name)
        : `Paket regional dan global (${packageCoverageLabel(plan)})`;
    groups.set(key, [...(groups.get(key) ?? []), plan]);
  }
  const lines = [`Katalog dibaca dari pembaruan ${new Date(esim.syncedAt).toISOString()}.`];
  for (const [label, plans] of [...groups].sort(([a], [b]) => a.localeCompare(b, "id"))) {
    lines.push("", `### eSIM ${label}`);
    const days = [...new Set(plans.map((p) => p.durationDays))].sort((a, b) => a - b);
    lines.push(`Masa aktif tersedia: ${days.map((d) => `${d} hari`).join(", ")}.`);
    for (const plan of [...plans].sort(
      (a, b) => a.durationDays - b.durationDays || a.priceIdr - b.priceIdr,
    ))
      lines.push(planLine(plan));
  }
  return lines;
}

export function buildPublicPricesText(
  flights: PublicFlightFares[],
  esim: { syncedAt: number; packages: ViewPackage[] } | null,
  shipping: JapanParcelRate | null,
  shopping: string | null = null,
) {
  return [
    "# Harga publik Djiwa Travel",
    "",
    buildJapanServicesText(shipping, shopping),
    "## Tiket pesawat",
    FLIGHT_PRICE_NOTE,
    ...flights.flatMap(({ route, fares }) =>
      fares.map(
        (fare) =>
          `- ${route.from} ke ${route.to} (${fare.origin}–${fare.destination}), ${fare.departureAt.slice(0, 10)}: ${formatFlightPrice(fare.priceIdr)} IDR. Diambil ${fare.checkedAt}. Sumber dan cek ulang: ${flightRouteUrl(route)}`,
      ),
    ),
    ...(flights.some(({ fares }) => fares.length) ? [] : ["Tarif referensi belum tersedia."]),
    "",
    "## Paket eSIM tersedia",
    ...buildEsimCatalogLines(esim),
    "",
  ].join("\n");
}
