import {
  JAPAN_SHOPPING,
  JAPAN_SHOPPING_FAQS,
  japanServiceJsonLd,
  japanServiceMetadata,
} from "@/lib/japan-services-seo";
import { jsonLdScript } from "@/lib/seo";
import { faqPageJsonLd } from "@/lib/geo";
import { GeoAnswer } from "@/components/geo-answer";
import { canonicalSearchPage } from "@/lib/public-search-pages";
import { useCallback } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ShopperHome } from "@/components/shopper/shopper-home";
import { RoutePendingScreen } from "@/components/route-loading";
import { loadShopperHome } from "@/lib/shopper-home-loader";

export const Route = createFileRoute("/titip-belanja/")({
  validateSearch: (search: Record<string, unknown>): { cart?: boolean } =>
    search["cart"] === true || search["cart"] === "true" ? { cart: true } : {},
  head: () => ({
    links: canonicalSearchPage(JAPAN_SHOPPING.path),
    meta: japanServiceMetadata(JAPAN_SHOPPING),
    scripts: [
      jsonLdScript(japanServiceJsonLd(JAPAN_SHOPPING)),
      jsonLdScript({ "@context": "https://schema.org", ...faqPageJsonLd(JAPAN_SHOPPING_FAQS) }),
    ],
  }),
  loader: loadShopperHome,
  pendingComponent: () => (
    <RoutePendingScreen label="Memuat Titip Belanja…" hint="Menyiapkan katalog toko untukmu." />
  ),
  component: ShopperPage,
});

function ShopperPage() {
  const data = Route.useLoaderData();
  const { cart } = Route.useSearch();
  const navigate = Route.useNavigate();
  const onCartHandled = useCallback(() => void navigate({ search: {}, replace: true }), [navigate]);
  return (
    <ShopperHome
      data={data}
      cartRequested={Boolean(cart)}
      onCartHandled={onCartHandled}
      faqSection={
        <GeoAnswer heading="Pertanyaan umum Titip Belanja" faqs={JAPAN_SHOPPING_FAQS} />
      }
    />
  );
}
