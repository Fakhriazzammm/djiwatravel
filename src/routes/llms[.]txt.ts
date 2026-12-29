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
        // Regional bundles (Eropa, Asia, Global, ...) carry no literal country code, so the
        // country-based list above misses them; list each one that has something to sell.
        const regional = await import("@/lib/destination-packages.server")
          .then(async ({ getDestinationPackagesHandler }) => {
            const { destinations: all } = await import("@/lib/catalog");
            const known = new Set(destinations.map((d) => d.code.toUpperCase()));
            const candidates = all.filter(
              (d) => d.region === "Regional" && !known.has(d.code.toUpperCase()),
            );
            const found = await Promise.all(
              candidates.map(async (d) => {
                const data = await getDestinationPackagesHandler(d.code).catch(() => null);
                return data?.packages.some((pkg) => pkg.sellable) ? d : null;
              }),
            );
            return found.filter((d) => d !== null);
          })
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
