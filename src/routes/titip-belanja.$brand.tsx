import { useCallback } from "react";
import { createFileRoute, notFound } from "@tanstack/react-router";
import { ShopperHome } from "@/components/shopper/shopper-home";
import { RoutePendingScreen } from "@/components/route-loading";
import { brandById, brandEnabled } from "@/lib/personal-shopper";
import { loadShopperHome } from "@/lib/shopper-home-loader";
import { japanBrandJsonLd, japanBrandMetadata } from "@/lib/japan-services-seo";
import { canonicalSearchPage } from "@/lib/public-search-pages";
import { jsonLdScript } from "@/lib/seo";

/** One brand's catalogue (`/titip-belanja/uniqlo`): the same page as the home with the brand chosen. */
export const Route = createFileRoute("/titip-belanja/$brand")({
  validateSearch: (search: Record<string, unknown>): { cart?: boolean } =>
    search["cart"] === true || search["cart"] === "true" ? { cart: true } : {},
  loader: async ({ params }) => {
    const brand = brandById(params.brand);
    const data = await loadShopperHome();
    if (!brand || !brandEnabled(data.config, brand.id)) throw notFound();
    return { ...data, brand: brand.id };
  },
  head: ({ loaderData }) => {
    const brand = loaderData ? brandById(loaderData.brand) : undefined;
    return brand
      ? {
          links: canonicalSearchPage(`/titip-belanja/${brand.id}`),
          meta: japanBrandMetadata(brand),
          scripts: [jsonLdScript(japanBrandJsonLd(brand))],
        }
      : {};
  },
  pendingComponent: () => (
    <RoutePendingScreen label="Memuat katalog…" hint="Menyiapkan katalog toko untukmu." />
  ),
  component: ShopperBrandPage,
});

function ShopperBrandPage() {
  const { brand, ...data } = Route.useLoaderData();
  const { cart } = Route.useSearch();
  const navigate = Route.useNavigate();
  const onCartHandled = useCallback(() => void navigate({ search: {}, replace: true }), [navigate]);
  return (
    <ShopperHome
      key={brand}
      data={data}
      initialBrand={brand}
      cartRequested={Boolean(cart)}
      onCartHandled={onCartHandled}
    />
  );
}
