import { createFileRoute } from "@tanstack/react-router";

import { buildGuidesFullText } from "@/lib/guide-feed";
import { readGeoConfig } from "@/lib/geo-config.server";
import { japanParcelRate, japanShoppingEstimate } from "@/lib/japan-services-seo";
import { getShopperStatusHandler } from "@/lib/personal-shopper.server";
import { getPublicFlightFares } from "@/lib/public-flight-fares.server";
import { buildPublicPricesText } from "@/lib/public-prices-text";
import { isCatalogPriceCurrent } from "@/lib/reseller-catalog-cache";
import { getPublicEsimCatalog } from "@/lib/seo-indexability.server";
import { getShippingStatusHandler } from "@/lib/shipping.server";
import { travelGuides } from "@/lib/travel-guides";

export const Route = createFileRoute("/llms-full.txt")({
  server: {
    handlers: {
      GET: async () => {
        const { config } = await readGeoConfig();
        if (!config.aiSearchEnabled) {
          return new Response("Not found", {
            status: 404,
            headers: { "cache-control": "no-store" },
          });
        }
        const [flights, esim, shipping, shopping] = await Promise.all([
          getPublicFlightFares().catch(() => []),
          getPublicEsimCatalog(9_000).catch(() => null),
          getShippingStatusHandler().catch(() => null),
          getShopperStatusHandler().catch(() => null),
        ]);
        const freshEsim =
          esim?.syncedAt != null && isCatalogPriceCurrent(esim.syncedAt)
            ? { syncedAt: esim.syncedAt, packages: esim.plans.map(({ package: plan }) => plan) }
            : null;
        const prices = buildPublicPricesText(
          flights,
          freshEsim,
          shipping && japanParcelRate(shipping),
          shopping && japanShoppingEstimate(shopping),
        );
        return new Response(prices + "\n" + buildGuidesFullText(travelGuides), {
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "public, max-age=300",
          },
        });
      },
    },
  },
});
