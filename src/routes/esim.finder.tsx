import { createFileRoute } from "@tanstack/react-router";
import { EsimCatalog } from "@/components/esim-catalog";
import { BackBar, Page } from "@/components/shell";
import { getBundleGroups, getListableDestinations } from "@/lib/destination-availability.fn";
import { exploreAvailability, exploreErrorState } from "@/lib/explore-availability";
export const Route = createFileRoute("/esim/finder")({
  loader: async () => {
    try {
      const [destinations, bundles] = await Promise.all([
        getListableDestinations(),
        // Provider-derived bundles; a failure hides the section instead of blocking the list.
        getBundleGroups().catch(() => ({ groups: [] })),
      ]);
      return { ...exploreAvailability(destinations, "live"), bundles: bundles.groups };
    } catch {
      return {
        ...exploreErrorState("Daftar destinasi belum dapat dimuat. Coba lagi sebentar."),
        bundles: [],
      };
    }
  },
  head: () => ({
    meta: [
      { title: "Pilih destinasi eSIM — Djiwa Travel" },
      {
        name: "description",
        content: "Pilih destinasi untuk melihat semua paket eSIM yang tersedia.",
      },
      { property: "og:title", content: "Pilih destinasi eSIM — Djiwa Travel" },
      {
        property: "og:description",
        content: "Pilih destinasi untuk melihat semua paket eSIM yang tersedia.",
      },
      { property: "og:url", content: "https://djiwatravel.com/esim/finder" },
    ],
    links: [{ rel: "canonical", href: "https://djiwatravel.com/esim/finder" }],
  }),
  component: Finder,
});

function Finder() {
  const available = Route.useLoaderData();
  return (
    <>
      <Page>
        <BackBar title="eSIM Finder" />
        <header className="pt-2">
          <h1 className="text-[22px] font-bold leading-tight tracking-tight">
            Pilih destinasi eSIM
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Pilih tujuan perjalanan untuk melihat semua paket eSIM dan memilih yang sesuai.
          </p>
        </header>
        <EsimCatalog available={available} />
      </Page>
    </>
  );
}
