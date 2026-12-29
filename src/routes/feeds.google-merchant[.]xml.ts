import { createFileRoute } from "@tanstack/react-router";

import { dailyPlanFundedGbLabel, isDailyPlanName } from "@/lib/daily-plan-cap";
import { destinationOgImage } from "@/lib/destination-artwork";
import { readGeoConfig } from "@/lib/geo-config.server";
import {
  packageCoverageLabel,
  packageDataLabel,
  packageDestinationLabel,
} from "@/lib/package-copy";
import { isCatalogPriceCurrent } from "@/lib/reseller-catalog-cache";
import { SEO_BASE_URL } from "@/lib/seo";
import { getPublicEsimCatalog } from "@/lib/seo-indexability.server";

const xml = (value: string) => value.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Product feed for Google Merchant Center (RSS 2.0 + g: namespace), one item per sellable eSIM.
 * Each item links to /plan/<code>, the page that carries the matching Product structured data, so
 * price and availability always agree with what the page and checkout show. A stale catalogue
 * yields an empty feed rather than stale prices.
 */
export const Route = createFileRoute("/feeds/google-merchant.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { config } = await readGeoConfig();
        if (!config.aiSearchEnabled) return new Response("Not found", { status: 404 });
        const catalog = await getPublicEsimCatalog(9_000).catch(() => null);
        const current = !!catalog?.syncedAt && isCatalogPriceCurrent(catalog.syncedAt);
        const items = (current ? (catalog?.plans ?? []) : [])
          .map(({ package: pkg }) => pkg)
          .filter((pkg) => pkg.sellable && pkg.priceIdr > 0)
          .map((pkg) => {
            const single = pkg.locationCodes.length === 1;
            const place = single
              ? (packageDestinationLabel(pkg) ?? pkg.name)
              : packageCoverageLabel(pkg);
            // Daily-quota plans renew their data every day but are funded for a few days only, so the
            // listing must say so instead of presenting "N days" of validity.
            const daily = isDailyPlanName(pkg.name);
            const quota = daily
              ? `${packageDataLabel(pkg)} per hari (kuota harian, total ${dailyPlanFundedGbLabel(pkg.volumeBytes)})`
              : `${packageDataLabel(pkg)} ${pkg.durationDays} hari`;
            const title = `eSIM ${place} ${quota}`;
            const image = destinationOgImage(
              single ? (pkg.locationCodes[0] ?? "") : "",
              SEO_BASE_URL,
            );
            return [
              "    <item>",
              `      <g:id>${xml(pkg.packageCode)}</g:id>`,
              `      <title>${xml(title)}</title>`,
              `      <description>${xml(`${pkg.name}: paket data eSIM untuk ${place}, ${quota}. Dikirim digital setelah pembayaran QRIS, tanpa SIM fisik.`)}</description>`,
              `      <link>${SEO_BASE_URL}/plan/${encodeURIComponent(pkg.packageCode)}</link>`,
              `      <g:image_link>${xml(image)}</g:image_link>`,
              "      <g:availability>in_stock</g:availability>",
              "      <g:condition>new</g:condition>",
              `      <g:price>${pkg.priceIdr.toFixed(2)} IDR</g:price>`,
              "      <g:brand>Djiwa Travel</g:brand>",
              "      <g:identifier_exists>no</g:identifier_exists>",
              `      <g:product_type>${xml(`eSIM > ${place}`)}</g:product_type>`,
              "    </item>",
            ].join("\n");
          });
        const body = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
          "  <channel>",
          "    <title>Djiwa Travel — eSIM internasional</title>",
          `    <link>${SEO_BASE_URL}</link>`,
          "    <description>Paket eSIM internasional untuk traveler Indonesia, harga Rupiah.</description>",
          ...items,
          "  </channel>",
          "</rss>",
          "",
        ].join("\n");
        return new Response(body, {
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "public, max-age=900",
          },
        });
      },
    },
  },
});
