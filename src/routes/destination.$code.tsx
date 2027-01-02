import { z } from "zod";
import { createFileRoute, notFound, useRouter } from "@tanstack/react-router";
import { ChevronDown, ChevronLeft } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DestinationPlanList } from "@/components/destination-plan-list";
import { DestinationSearchSheet } from "@/components/destination-search-sheet";
import { GeoAnswer, GeoPlanIndex } from "@/components/geo-answer";
import { GuideLinks } from "@/components/guide-links";
import { PopularDestinationLinks } from "@/components/popular-destination-links";
import { glassIconButtonClass, Page } from "@/components/shell";
import { destinationOgImage } from "@/lib/destination-artwork";
import { getDestinationPage } from "@/lib/destination-packages.fn";
import { buildDestinationFacts, faqPageJsonLd } from "@/lib/geo";
import { pageTitle } from "@/lib/seo";
import { packageDestinationLabel } from "@/lib/package-copy";
import { isDailyPlanName } from "@/lib/package-view";
import type { ViewPackage } from "@/lib/package-view";
import { travelGuides } from "@/lib/travel-guides";

/** Destination pages that ship a social share image; see lib/destination-artwork.ts. */
const BASE_URL = "https://djiwatravel.com";

export const Route = createFileRoute("/destination/$code")({
  // Older links carry ?availability=...; accepted and ignored (the list always shows what is buyable).
  validateSearch: z.object({ availability: z.enum(["all", "available", "sold-out"]).optional() }),
  // Same reseller read as Explore: keep the result warm so opening a country from the
  // destination list or the home cards does not pay for it twice.
  staleTime: 0,
  loader: async ({ params }) => {
    const result = await getDestinationPage({ data: params.code });
    if (!result) throw notFound();
    return result;
  },
  head: ({ loaderData }) => {
    // Facts (price ladder, FAQ) are computed from the same catalogue the page lists, so they are
    // always available — a momentarily stale snapshot must not blank the snippet an answer engine
    // quotes. The page itself says when the price is being refreshed.
    const facts = loaderData
      ? buildDestinationFacts(loaderData.destination.nameId, loaderData.packages)
      : null;
    const name = loaderData?.destination.nameId ?? "";
    // Title and description carry the Rupiah price ladder: that is the string a search result (and
    // the assistant quoting it) shows for "eSIM <negara> harga", and an answer engine will not run
    // our page to find a number it cannot see in the snippet.
    // Range over everything the page actually offers (Ready or same-day pre-order), so the snippet
    // matches the list the visitor sees — never a count that disagrees with the page.
    const countryCode = (loaderData?.destination.code ?? "").toUpperCase();
    const available = (loaderData?.packages ?? []).filter(
      (pkg) =>
        pkg.priceIdr > 0 &&
        (pkg.sellable || pkg.preorderAvailable) &&
        // Single-country packages only: the page also lists multi-country bundles, and a Rp98 juta
        // regional bundle in the title would be nonsense for "eSIM Jepang".
        pkg.locationCodes.length === 1 &&
        pkg.locationCodes[0]?.toUpperCase() === countryCode &&
        // "Per hari" plans are a niche product priced for a week of full daily use; quoting them in
        // the headline range would make "eSIM Jepang" look 40x more expensive than it is.
        !isDailyPlanName(pkg.name),
    );
    const lowPrice = available.length ? Math.min(...available.map((pkg) => pkg.priceIdr)) : null;
    const highPrice = available.length ? Math.max(...available.map((pkg) => pkg.priceIdr)) : null;
    const priceRange =
      lowPrice !== null && highPrice !== null
        ? lowPrice === highPrice
          ? rupiah(lowPrice)
          : `${rupiah(lowPrice)}–${rupiah(highPrice)}`
        : null;
    // The headline quotes the 10 GB price (the size people search for, and our curated pick) next to
    // the entry price, instead of a range that spans a 49 GB package.
    const tenGb = available
      .filter((pkg) => Math.round(pkg.volumeBytes / 1_073_741_824) === 10)
      .sort((a, b) => a.priceIdr - b.priceIdr)[0];
    const title = loaderData
      ? pageTitle(
          tenGb && lowPrice !== null && tenGb.priceIdr !== lowPrice
            ? `eSIM ${name}: 10 GB ${rupiah(tenGb.priceIdr)}, mulai ${rupiah(lowPrice)}`
            : priceRange
              ? `eSIM ${name}: Harga ${priceRange}`
              : `eSIM ${name}: Paket & Harga Rupiah`,
        )
      : "Paket eSIM — Djiwa Travel";
    // The sizes shoppers name in a search: quoting 2 GB while every query says "10 GB" wastes the
    // snippet. 1/3/5/10/20 GB is what the answer engine and the customer look for.
    const ladderText = ["1 GB", "3 GB", "5 GB", "10 GB", "20 GB"]
      .map((label) => (facts?.priceLadder ?? []).find((step) => step.label === label))
      .filter((step): step is { label: string; priceIdr: number } => step !== undefined)
      .map((step) => `${step.label} ${rupiah(step.priceIdr)}`)
      .join(", ");
    const description =
      facts && facts.count > 0
        ? `Harga eSIM ${name} di Djiwa Travel: ${ladderText || priceRange}. Bayar QRIS/Djiwa Pay, aktif otomatis saat tiba, tanpa SIM fisik.`
        : "Bandingkan kuota, masa aktif, dan ketersediaan paket eSIM untuk perjalananmu.";
    const code = loaderData?.destination.code.toLowerCase() ?? "";
    const image = destinationOgImage(code, BASE_URL);
    const listedPackages = loaderData?.packages ?? [];
    const packageListSchema = {
      "@type": "ItemList",
      name: `Paket eSIM ${loaderData?.destination.nameId ?? ""}`,
      itemListElement: listedPackages.map((pkg, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: packageDestinationLabel(pkg),
        url: `${BASE_URL}/plan/${encodeURIComponent(pkg.packageCode)}`,
      })),
    };
    const webPageSchema =
      loaderData && facts
        ? {
            "@type": "WebPage",
            "@id": `${BASE_URL}/destination/${code}`,
            url: `${BASE_URL}/destination/${code}`,
            name: title,
            description: facts.answer,
            inLanguage: "id-ID",
            ...(loaderData.syncedAt != null
              ? { dateModified: new Date(loaderData.syncedAt).toISOString() }
              : {}),
            isPartOf: { "@type": "WebSite", name: "Djiwa Travel", url: BASE_URL },
          }
        : null;
    const offerSchema =
      loaderData && facts && lowPrice !== null && highPrice !== null
        ? {
            "@type": "Product",
            name: `eSIM ${name}`,
            description: facts.answer,
            category: "eSIM",
            brand: { "@type": "Brand", name: "Djiwa Travel" },
            url: `${BASE_URL}/destination/${code}`,
            offers: {
              "@type": "AggregateOffer",
              priceCurrency: "IDR",
              lowPrice,
              highPrice,
              offerCount: available.length,
              availability: "https://schema.org/InStock",
              url: `${BASE_URL}/destination/${code}`,
            },
          }
        : null;
    const breadcrumbSchema = {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Beranda", item: BASE_URL },
        { "@type": "ListItem", position: 2, name: "Explore", item: `${BASE_URL}/explore` },
        ...(loaderData
          ? [
              {
                "@type": "ListItem",
                position: 3,
                name: loaderData.destination.nameId,
                item: `${BASE_URL}/destination/${code}`,
              },
            ]
          : []),
      ],
    };
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:image", content: image },
        { name: "twitter:image", content: image },
        ...(code ? [{ property: "og:url", content: `${BASE_URL}/destination/${code}` }] : []),
      ],
      links: code ? [{ rel: "canonical", href: `${BASE_URL}/destination/${code}` }] : [],
      scripts: loaderData
        ? [
            {
              type: "application/ld+json",
              children: JSON.stringify({
                "@context": "https://schema.org",
                "@graph": [
                  breadcrumbSchema,
                  packageListSchema,
                  ...(webPageSchema ? [webPageSchema] : []),
                  ...(offerSchema ? [offerSchema] : []),
                  ...(facts && facts.count > 0 ? [faqPageJsonLd(facts.faqs)] : []),
                ],
              }),
            },
          ]
        : [],
    };
  },
  component: Destination,
});

function rupiah(value: number) {
  return `Rp${value.toLocaleString("id-ID")}`;
}

const isBuyable = (pkg: ViewPackage) => pkg.sellable || pkg.preorderAvailable;

/** Shown while the catalog is stale or stock is pending: refreshes itself a few times, with a manual retry. */
function LiveSyncNotice({ message, onRefresh }: { message: string; onRefresh: () => unknown }) {
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  const refresh = async () => {
    setBusy(true);
    try {
      await onRefresh();
    } finally {
      setBusy(false);
      setTries((count) => count + 1);
    }
  };
  useEffect(() => {
    if (tries >= 6) return;
    const timer = window.setTimeout(() => void refresh(), tries === 0 ? 1500 : 6000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tries]);
  const giveUp = tries >= 6 && !busy;
  return (
    <div
      role="status"
      className="mt-3 flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-amber-50 to-orange-50 px-3 py-2.5 text-[13px] text-amber-900"
    >
      <span
        aria-hidden="true"
        className={`size-3.5 shrink-0 rounded-full border-2 border-amber-500 border-t-transparent ${
          giveUp ? "hidden" : "animate-spin motion-reduce:animate-none"
        }`}
      />
      <span className="min-w-0 flex-1 font-medium">
        {giveUp ? "Harga belum bisa diperbarui. Harga dicek ulang saat checkout." : `${message}…`}
      </span>
      <button
        type="button"
        onClick={() => {
          setTries(0);
        }}
        disabled={busy}
        className="tap shrink-0 rounded-lg bg-white/80 px-2.5 py-1 text-xs font-bold disabled:opacity-50"
      >
        {giveUp ? "Coba lagi" : "Perbarui"}
      </button>
    </div>
  );
}

function Destination() {
  const router = useRouter();
  const { destination, packages, picks, switcher, groups, network, stale, stockPending, syncedAt } =
    Route.useLoaderData();
  const [searchOpen, setSearchOpen] = useState(false);
  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.history.back();
      return;
    }
    void router.navigate({ to: "/esim/finder" });
  };
  const geoFacts = useMemo(
    () => buildDestinationFacts(destination.nameId, packages),
    [destination.nameId, packages],
  );

  // Guides tagged to this destination (from `relatedDestinations`), newest first; max four.
  const destinationGuides = useMemo(() => {
    const code = destination.code.toLowerCase();
    return [...travelGuides]
      .filter((guide) => guide.relatedDestinations.some((item) => item.code.toLowerCase() === code))
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
      .slice(0, 4)
      .map(({ slug, title, description }) => ({ slug, title, description }));
  }, [destination.code]);

  useEffect(() => setSearchOpen(false), [destination.code]);

  // One list for every scope (this country, bundles that include it, Asia, Global); the list
  // splits it into tabs. Unavailable packages stay out: the bar must always be able to buy.
  const live = useMemo(
    () => packages.filter((pkg) => isBuyable(pkg) || stockPending),
    [packages, stockPending],
  );
  const sellerCode = picks.find((pick) => pick.tag === "best_seller")?.pkg.packageCode;
  const cheapest = packages
    .filter((pkg) => pkg.sellable)
    .sort((a, b) => a.priceIdr - b.priceIdr)[0];

  return (
    <Page>
      <header className="grid h-11 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center">
        <button
          type="button"
          onClick={goBack}
          aria-label="Kembali"
          className={glassIconButtonClass}
        >
          <ChevronLeft className="size-5" strokeWidth={2.2} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-haspopup="dialog"
          aria-label={`Tujuan: ${destination.nameId}. Ganti tujuan`}
          className="tap mx-auto inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border/70 bg-surface px-4 text-[15px] font-semibold shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span aria-hidden="true">{destination.flag}</span>
          {destination.nameId}
          <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
        </button>
        <span />
      </header>
      <DestinationSearchSheet
        open={searchOpen}
        onOpenChange={setSearchOpen}
        currentCode={destination.code}
        countries={switcher}
        groups={groups}
      />
      <section className="mt-2" aria-labelledby="destination-title">
        <h1 id="destination-title" className="text-[22px] font-bold leading-tight tracking-tight">
          eSIM {destination.nameId}
        </h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {[
            network,
            "Aktif otomatis saat tiba",
            cheapest ? `mulai ${rupiah(cheapest.priceIdr)}` : null,
            live.length > 0 ? `${live.length} paket` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </section>
      {(stockPending || stale) && (
        <LiveSyncNotice
          message={stockPending ? "Stok sedang diperbarui" : "Memperbarui harga terbaru"}
          onRefresh={() => router.invalidate()}
        />
      )}
      {live.length === 0 ? (
        <p className="mt-4 rounded-xl bg-surface p-4 text-sm text-muted-foreground">
          Belum ada paket yang bisa dibeli untuk tujuan ini. Pilih tujuan lain di atas.
        </p>
      ) : (
        <DestinationPlanList
          key={destination.code}
          destinationName={destination.nameId}
          packages={live}
          sellerCode={sellerCode}
          stockPending={stockPending}
        />
      )}
      <GeoPlanIndex heading={`Semua paket eSIM ${destination.nameId}`} packages={live} />
      {geoFacts.count > 0 ? (
        <GeoAnswer
          heading={`Tentang eSIM ${destination.nameId}`}
          answer={geoFacts.answer}
          faqs={geoFacts.faqs}
          updatedLabel={
            syncedAt == null
              ? "Harga dapat berubah mengikuti ketersediaan katalog. Cek harga terbaru sebelum membeli."
              : `Harga katalog per ${new Date(syncedAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" })}. Cek harga terbaru sebelum membeli.`
          }
        />
      ) : null}
      <GuideLinks
        heading={destinationGuides.length > 0 ? `Panduan untuk ${destination.nameId}` : undefined}
        guides={destinationGuides}
      />
      <PopularDestinationLinks exclude={destination.code} />
    </Page>
  );
}
