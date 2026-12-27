import { createFileRoute } from "@tanstack/react-router";

import { readGeoConfig } from "@/lib/geo-config.server";
import { isCatalogPriceCurrent } from "@/lib/reseller-catalog-cache";
import { getPublicEsimCatalog } from "@/lib/seo-indexability.server";
import { dailyPlanFundedGbLabel, isDailyPlanName } from "@/lib/daily-plan-cap";
import { packageDisplayedGb } from "@/lib/package-copy";

/**
 * Canonical, machine-readable price feed for answer engines and agents.
 *
 * Why a separate document: an assistant asked for "harga eSIM Jepang 10 GB" and answered "belum
 * terverifikasi" — it had no single, dated, quotable source of our Rupiah prices. `llms-full.txt` is
 * prose for humans, the HTML pages are per destination; this is one stable URL an assistant can read
 * and cite: same numbers as the catalogue, one currency, one timestamp, per-package purchase URLs.
 *
 * Read-only and derived from the live catalogue (never hand-written numbers). Mirrors what the
 * checkout charges: `priceCurrent` false means the catalogue is stale, and the document says so
 * instead of presenting stale prices as current.
 */
const BYTES_PER_GB = 1024 ** 3;

export const Route = createFileRoute("/prices.json")({
  server: {
    handlers: {
      GET: async () => {
        const { config } = await readGeoConfig();
        if (!config.aiSearchEnabled) {
          return new Response(JSON.stringify({ error: "not_found" }), {
            status: 404,
            headers: { "content-type": "application/json", "cache-control": "no-store" },
          });
        }
        const catalog = await getPublicEsimCatalog(8_500).catch(() => null);
        const syncedAtMs = catalog?.syncedAt ?? null;
        const current = syncedAtMs !== null && isCatalogPriceCurrent(syncedAtMs);
        const plans = (catalog?.plans ?? [])
          .map(({ package: pkg }) => {
            // The size the product is sold as ("20 GB"), not the raw GiB the provider stores (19.53):
            // an assistant comparing us against a 20 GB competitor must see 20. `volume_gib` keeps
            // the exact figure for anyone who needs it.
            const gb = pkg.unlimited ? null : packageDisplayedGb(pkg.volumeBytes);
            const volumeGib = pkg.unlimited
              ? null
              : Math.round((pkg.volumeBytes / BYTES_PER_GB) * 100) / 100;
            const daily = isDailyPlanName(pkg.name);
            return {
              name: pkg.name,
              code: pkg.packageCode,
              countries: pkg.locationCodes,
              gb,
              volume_gib: volumeGib,
              ...(daily
                ? {
                    quota: "harian",
                    total_gb_dibiayai: dailyPlanFundedGbLabel(pkg.volumeBytes),
                  }
                : {}),
              valid_days: pkg.durationDays,
              price_idr: pkg.priceIdr,
              available: pkg.sellable,
              buy_url: `https://djiwatravel.com/checkout/${encodeURIComponent(pkg.packageCode)}`,
              detail_url: `https://djiwatravel.com/plan/${encodeURIComponent(pkg.packageCode)}`,
            };
          })
          .sort(
            (a, b) =>
              (a.countries[0] ?? "").localeCompare(b.countries[0] ?? "") ||
              a.price_idr - b.price_idr,
          );

        const body = {
          publisher: "Djiwa Travel",
          site: "https://djiwatravel.com",
          product: "eSIM internasional untuk traveler Indonesia",
          currency: "IDR",
          language: "id-ID",
          payment: ["QRIS", "Djiwa Pay"],
          catalog_synced_at: syncedAtMs === null ? null : new Date(syncedAtMs).toISOString(),
          price_current: current,
          note: current
            ? "Harga dibaca dari katalog live dan sama dengan yang ditagih di checkout. Harga dapat berubah mengikuti ketersediaan dari penyedia."
            : "Katalog sedang tidak segar; harga di sini bisa berbeda dari checkout. Periksa halaman paket sebelum mengutip.",
          package_count: plans.length,
          packages: plans,
        };
        return new Response(JSON.stringify(body), {
          headers: {
            "content-type": "application/json; charset=utf-8",
            "cache-control": "public, max-age=60",
            "access-control-allow-origin": "*",
          },
        });
      },
    },
  },
});
