import { createFileRoute } from "@tanstack/react-router";

import { getListableDestinations } from "@/lib/destination-availability.server";
import { PUBLIC_FLIGHT_ROUTES } from "@/lib/public-flight-fares";
import { publicFlightFaresEnabled } from "@/lib/public-flight-fares.server";
import { PUBLIC_SEARCH_PAGES } from "@/lib/public-search-pages";
import { getShopperConfig } from "@/lib/personal-shopper.server";
import { SHOPPER_BRANDS, brandEnabled } from "@/lib/personal-shopper";
import { getNewestTravelGuides } from "@/lib/travel-guides";
import { getIndexablePlans } from "@/lib/seo-indexability.server";
import { listIndexableTemplateSlugs } from "@/lib/trip-templates.server";
import { SEO_BASE_URL } from "@/lib/seo";

function urlEntry(path: string, lastmod?: string) {
  return [
    "  <url>",
    `    <loc>${SEO_BASE_URL}${path}</loc>`,
    ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
    "  </url>",
  ].join("\n");
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const [destinations, plans, flights, templates, shopper, regional] =
          await Promise.allSettled([
            getListableDestinations(5_000),
            getIndexablePlans(5_000),
            publicFlightFaresEnabled(),
            listIndexableTemplateSlugs(),
            getShopperConfig(),
            import("@/lib/destination-packages.server").then((m) =>
              m.getSellableRegionalDestinations(),
            ),
          ]);
        const destinationList = [
          ...(destinations.status === "fulfilled" ? destinations.value : []),
          ...(regional.status === "fulfilled"
            ? regional.value.filter(
                (r) =>
                  !(destinations.status === "fulfilled" ? destinations.value : []).some(
                    (d) => d.code === r.code,
                  ),
              )
            : []),
        ];
        const entries = [
          ...PUBLIC_SEARCH_PAGES.map(({ path }) => urlEntry(path)),
          ...(shopper.status === "fulfilled"
            ? SHOPPER_BRANDS.filter((b) => brandEnabled(shopper.value, b.id)).map((b) =>
                urlEntry(`/titip-belanja/${b.id}`),
              )
            : []),
          ...(flights.status === "fulfilled" && flights.value
            ? [
                urlEntry("/tiket"),
                ...PUBLIC_FLIGHT_ROUTES.map(({ slug }) => urlEntry(`/tiket/${slug}`)),
              ]
            : []),
          ...getNewestTravelGuides().map((guide) =>
            urlEntry(`/panduan/${guide.slug}`, guide.updatedAt),
          ),
          ...destinationList.map((destination) =>
            urlEntry(`/destination/${destination.code.toLowerCase()}`),
          ),
          ...destinationList.map((destination) =>
            urlEntry(`/llms/esim/${destination.code.toLowerCase()}.txt`),
          ),
          ...(plans.status === "fulfilled" ? plans.value : []).map(({ package: plan }) =>
            urlEntry(`/plan/${encodeURIComponent(plan.packageCode)}`),
          ),
          ...(templates.status === "fulfilled" ? templates.value : []).map(({ slug, updatedAt }) =>
            urlEntry(`/template/${encodeURIComponent(slug)}`, updatedAt ?? undefined),
          ),
        ];
        const body = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...entries,
          "</urlset>",
          "",
        ].join("\n");
        return new Response(body, {
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "public, max-age=60",
          },
        });
      },
    },
  },
});
