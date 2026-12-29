import { createFileRoute } from "@tanstack/react-router";

import { readGeoConfig } from "@/lib/geo-config.server";
import { destinations } from "@/lib/catalog";
import { localizedCountryName } from "@/lib/package-copy";
import { buildEsimCatalogLines } from "@/lib/public-prices-text";
import { isCatalogPriceCurrent } from "@/lib/reseller-catalog-cache";
import { SEO_BASE_URL } from "@/lib/seo";
import { getPublicEsimCatalog } from "@/lib/seo-indexability.server";

const isRegionalDestination = (code: string) =>
  destinations.some((d) => d.region === "Regional" && d.code.toUpperCase() === code);

function textResponse(body: string) {
  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
}

/** Regional and global destinations (ASIA, GLOBAL, ...) resolve through the same handler as their page. */
async function regionalResponse(code: string) {
  const { getDestinationPackagesHandler } = await import("@/lib/destination-packages.server");
  const data = await getDestinationPackagesHandler(code).catch(() => null);
  if (!data || !data.packages.some((pkg) => pkg.sellable)) {
    return new Response("Not found", { status: 404 });
  }
  const name = data.destination.nameId;
  return textResponse(
    [
      `# Paket eSIM ${name} — Djiwa Travel`,
      "",
      `Semua paket eSIM yang bisa dibeli untuk ${name}, dalam Rupiah (IDR). Pilih masa aktif yang diinginkan lalu buka tautan checkout (bayar QRIS, tanpa akun). Halaman destinasi: ${SEO_BASE_URL}/destination/${code.toLowerCase()}`,
      "",
      ...buildEsimCatalogLines(
        { syncedAt: data.syncedAt ?? Date.now(), packages: data.packages },
        undefined,
        `${name} (paket multi-negara)`,
      ),
      "",
    ].join("\n"),
  );
}

/** Plain-text catalogue of one country: every sellable package by validity, each with a checkout link. */
export const Route = createFileRoute("/llms/esim/$code.txt")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { config } = await readGeoConfig();
        const code = (
          new URL(request.url).pathname.match(/\/llms\/esim\/([^/]+?)(?:\.txt)?$/)?.[1] ?? ""
        ).toUpperCase();
        if (!config.aiSearchEnabled || !/^[A-Z][A-Z0-9-]{1,15}$/.test(code)) {
          return new Response("Not found", { status: 404 });
        }
        if (isRegionalDestination(code)) return regionalResponse(code);
        const catalog = await getPublicEsimCatalog(9_000).catch(() => null);
        const esim =
          catalog?.syncedAt && isCatalogPriceCurrent(catalog.syncedAt)
            ? { syncedAt: catalog.syncedAt, packages: catalog.plans.map(({ package: p }) => p) }
            : null;
        if (
          esim &&
          !esim.packages.some((p) => p.locationCodes.some((c) => c.toUpperCase() === code))
        ) {
          return new Response("Not found", { status: 404 });
        }
        const name = localizedCountryName(code, code);
        const body = [
          `# Paket eSIM ${name} — Djiwa Travel`,
          "",
          `Semua paket eSIM yang bisa dibeli untuk ${name}, dalam Rupiah (IDR). Pilih masa aktif yang diinginkan lalu buka tautan checkout (bayar QRIS, tanpa akun). Halaman destinasi: ${SEO_BASE_URL}/destination/${code.toLowerCase()}`,
          "",
          ...buildEsimCatalogLines(esim, code),
          "",
        ].join("\n");
        return new Response(body, {
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "public, max-age=300",
          },
        });
      },
    },
  },
});
