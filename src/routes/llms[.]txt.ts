import { createFileRoute } from "@tanstack/react-router";

import type { Destination } from "@/lib/catalog";
import { buildLlmsTxt, buildPriceHighlights } from "@/lib/geo";
import { readGeoConfig } from "@/lib/geo-config.server";
import { publicFlightFaresEnabled } from "@/lib/public-flight-fares.server";
import { travelGuides } from "@/lib/travel-guides";

export const Route = createFileRoute("/llms.txt")({
  server: {
    handlers: {
      GET: async () => {
        const { config } = await readGeoConfig();
        if (!config.aiSearchEnabled) return new Response("Not found", { status: 404 });
        const destinations: Destination[] = await import("@/lib/destination-availability.server")
          .then((m) => m.getListableDestinations(5_000))
          .catch(() => []);
        // Regional bundles carry no literal country code, so the list above misses them.
        const regional = await import("@/lib/destination-packages.server")
          .then((m) => m.getSellableRegionalDestinations(destinations.map((d) => d.code)))
          .catch(() => []);
        destinations.push(...regional);
        const catalog = await import("@/lib/reseller-catalog-cache")
          .then((m) => m.getResellerCatalog())
          .catch(() => null);
        const nameById = Object.fromEntries(
          destinations.map((d) => [d.code.toUpperCase(), d.nameId]),
        );
        const body = buildLlmsTxt({
          destinations: destinations.map((d) => ({ code: d.code, nameId: d.nameId })),
          priceHighlights: catalog
            ? buildPriceHighlights(
                catalog.packages.map((pkg) => ({
                  locationCodes: pkg.locationCodes,
                  priceIdr: pkg.sellingPrice.sellingPriceIdr,
                  sellable: pkg.available !== false,
                  packageCode: pkg.packageCode,
                  durationDays: pkg.durationDays,
                  volumeBytes: pkg.volumeBytes,
                  name: pkg.name,
                })),
                nameById,
              )
            : [],
          flightsEnabled: await publicFlightFaresEnabled().catch(() => false),
          guides: travelGuides.map((g) => ({
            slug: g.slug,
            title: g.title,
            description: g.description,
            summary: g.summary,
          })),
        });
        return new Response(body, {
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "public, max-age=60",
          },
        });
      },
    },
  },
});
