import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Bell, Search, ChevronRight, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { glassIconButtonClass, Page } from "@/components/shell";
import { HomeHero } from "@/components/home-hero";
import { InstallAppCard } from "@/components/install-app-card";
import { RecentPurchaseToast } from "@/components/recent-purchase-toast";
import { FixedLayer } from "@/components/motion-primitives";
import { destinations, type Destination } from "@/lib/catalog";
import {
  getBundleGroups,
  getHomeDestinationFeed,
  getListableDestinations,
} from "@/lib/destination-availability.fn";
import { useOrders } from "@/lib/orders";
import { CustomerAuth } from "@/components/customer-auth";
import { useBetterAuthUser } from "@/lib/use-better-auth-user";
import { formatTravelGuideDate, getNewestTravelGuides } from "@/lib/travel-guides";
import { HomeMyTripsWidget } from "@/components/home-my-trips-widget";
import { HomeContextCard } from "@/components/home/home-context-card";
import { HomeDestinationMosaic } from "@/components/home/home-destination-mosaic";
import { HomeDock } from "@/components/home/home-dock";
import { HomeEsimPasses } from "@/components/home/home-esim-passes";
import { HomeEsimQuickSheet } from "@/components/home/home-esim-quick-sheet";
import { HomeJapanBundle } from "@/components/home/home-japan-bundle";
import { HomeServiceBento, type HomeBentoMode } from "@/components/home/home-service-bento";
import { HomeTravoFab } from "@/components/home/home-travo-fab";
import { EsimCheckoutSheet } from "@/components/esim-checkout-sheet";
import { useHomeTripView } from "@/hooks/use-home-trip-view";
import { buildEsimWalletCards } from "@/lib/esim-home-wallet";
import { buildHomeContext } from "@/lib/home-context";
import { EsimPackageResults } from "@/components/esim-package-results";
import { jsonLdScript, organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { useReducedMotion } from "motion/react";
import { EsimDestinationSheet, type SheetDestination } from "@/components/esim-destination-sheet";
import { trackAnalytics } from "@/lib/analytics";
import { useUnreadNotifications } from "@/hooks/use-unread-notifications";
import { useHomeEsimConfig } from "@/hooks/use-home-esim-config";
import { useFlightsStatus } from "@/hooks/use-flights-config";
import { getTravoEntry } from "@/lib/trip-assistant.fn";
import { showFlightsHeroTab } from "@/lib/flights";
import { activeHomePromo, orderHomeDestinations } from "@/lib/home-esim-config";

import { GeoAnswer } from "@/components/geo-answer";
import { HOME_FAQS, faqPageJsonLd } from "@/lib/geo";

const featuredGuides = getNewestTravelGuides(3);

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "eSIM Internasional untuk Traveler Indonesia | Djiwa Travel" },
      {
        name: "description",
        content:
          "Pilih paket eSIM untuk perjalanan internasional. Bandingkan kuota dan masa aktif, lalu siapkan koneksi sebelum berangkat bersama Djiwa Travel.",
      },
      {
        property: "og:title",
        content: "eSIM Internasional untuk Traveler Indonesia | Djiwa Travel",
      },
      {
        property: "og:description",
        content:
          "Pilih paket eSIM internasional untuk traveler Indonesia dan siapkan koneksi sebelum berangkat.",
      },
      { property: "og:url", content: "https://djiwatravel.com/" },
    ],
    links: [{ rel: "canonical", href: "https://djiwatravel.com/" }],
    scripts: [
      jsonLdScript(organizationJsonLd()),
      jsonLdScript(websiteJsonLd()),
      jsonLdScript({ "@context": "https://schema.org", ...faqPageJsonLd(HOME_FAQS) }),
    ],
  }),
  component: Home,
});

function Home() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Same sources as /esim/finder: every live country and region, plus the multi-country bundles.
  // Loaded when the search sheet opens; the static catalogue only fills in until they arrive.
  const [liveList, setLiveList] = useState<Destination[] | null>(null);
  const [bundleList, setBundleList] = useState<
    { code: string; flag: string; label: string; countryCount: number; fromPriceIdr: number }[]
  >([]);
  useEffect(() => {
    if (!searchOpen || liveList !== null) return;
    let live = true;
    void Promise.all([
      getListableDestinations().catch(() => null),
      getBundleGroups()
        .then((result) => result.groups)
        .catch(() => []),
    ]).then(([list, groups]) => {
      if (!live) return;
      if (list) setLiveList(list);
      setBundleList(groups);
    });
    return () => {
      live = false;
    };
  }, [searchOpen, liveList]);
  const searchPool = liveList ?? destinations;
  const normalizedQuery = query.trim().toLocaleLowerCase("id-ID");
  const searchResults = searchPool.filter((item) =>
    `${item.nameId} ${item.name} ${item.region} ${item.code}`
      .toLocaleLowerCase("id-ID")
      .includes(normalizedQuery),
  );
  const [searchHint, setSearchHint] = useState("Cari destinasi atau paket eSIM");
  const reduceMotion = useReducedMotion();
  const nav = useNavigate();
  const orders = useOrders();
  const homeConfig = useHomeEsimConfig();
  const flights = useFlightsStatus();
  const [travoTab, setTravoTab] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void getTravoEntry()
      .then((r) => !cancelled && setTravoTab(r.available))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  const [sheetDestination, setSheetDestination] = useState<SheetDestination | null>(null);
  const [heroTab, setHeroTab] = useState<HomeBentoMode>("esim");
  const [quick, setQuick] = useState<{ open: boolean; code: string | null }>({
    open: false,
    code: null,
  });
  const [checkoutCode, setCheckoutCode] = useState<string | null>(null);
  const { user, loading } = useBetterAuthUser();
  const unread = useUnreadNotifications(Boolean(user));
  useEffect(() => {
    if (reduceMotion || query) {
      setSearchHint("Cari destinasi atau paket eSIM");
      return;
    }

    const examples = ["Jepang", "Singapura", "Korea Selatan", "Eropa"];
    let wordIndex = 0;
    let characterCount = 0;
    let deleting = false;
    let timeout: ReturnType<typeof setTimeout>;

    const tick = () => {
      const word = examples[wordIndex] ?? "";
      characterCount += deleting ? -1 : 1;
      setSearchHint(`Cari ${word.slice(0, characterCount)}`);
      if (!deleting && characterCount === word.length) {
        deleting = true;
        timeout = setTimeout(tick, 1000);
      } else if (deleting && characterCount === 0) {
        deleting = false;
        wordIndex = (wordIndex + 1) % examples.length;
        timeout = setTimeout(tick, 250);
      } else {
        timeout = setTimeout(tick, deleting ? 42 : 80);
      }
    };

    timeout = setTimeout(tick, 500);
    return () => clearTimeout(timeout);
  }, [query, reduceMotion, searchOpen]);

  // The seeded row paints immediately; the live (sellable-only) row replaces it when it arrives so
  // the first paint never blocks on the reseller provider.
  const [popular, setPopular] = useState(() => destinations.filter((d) => d.popular));
  useEffect(() => {
    let cancelled = false;
    void getHomeDestinationFeed()
      .then((feed) => {
        if (!cancelled && feed.popular.length > 0) setPopular(feed.popular);
      })
      .catch(() => {
        // Keep the seeded row: an unavailable catalogue must not blank the home page.
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const [bundleChip, setBundleChip] = useState<{
    regionCount: number;
    fromPriceIdr: number;
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void getBundleGroups()
      .then((result) => {
        if (cancelled || result.groups.length === 0) return;
        setBundleChip({
          regionCount: result.groups.length,
          fromPriceIdr: Math.min(...result.groups.map((group) => group.fromPriceIdr)),
        });
      })
      .catch(() => {
        // Provider or Admin gate unavailable: no chip, Home keeps working.
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const railDestinations = orderHomeDestinations(popular, homeConfig.destinationOrder);
  const openSheet = (destination: SheetDestination, source: "rail" | "search" | "promo") => {
    trackAnalytics("home_esim_sheet_open", "/", { destination: destination.code, source });
    setSheetDestination(destination);
  };
  const promo = activeHomePromo(homeConfig, Date.now());
  const openPromo = () => {
    trackAnalytics("home_esim_promo_tap", "/", { destination: promo?.destinationCode ?? "search" });
    const target = promo?.destinationCode
      ? destinations.find((item) => item.code.toUpperCase() === promo.destinationCode)
      : undefined;
    if (target) openSheet(target, "promo");
    else setSearchOpen(true);
  };
  const accountLabel = user?.name?.trim().split(/\s+/)[0] || "Akun";
  const tripView = useHomeTripView(
    Boolean(user),
    !homeConfig.myTripsWidgetEnabled && !homeConfig.contextCardEnabled,
  );
  const walletCards = useMemo(
    () => (orders ? buildEsimWalletCards(orders, Date.now(), homeConfig.lowQuotaPercent) : null),
    [orders, homeConfig.lowQuotaPercent],
  );
  const homeContext = useMemo(
    () => buildHomeContext(walletCards, tripView),
    [walletCards, tripView],
  );
  const openQuickEsim = (code: string | null) => {
    if (!homeConfig.quickBuyEnabled) {
      setSearchOpen(true);
      return;
    }
    trackAnalytics("home_esim_sheet_open", "/", { destination: code ?? "none", source: "rail" });
    setQuick({ open: true, code });
  };

  return (
    <Page>
      <HomeHero
        mode={homeConfig.heroSky}
        firstName={user ? accountLabel : null}
        searchHint={searchHint}
        flightsTab={flights.available && showFlightsHeroTab(flights.config)}
        travoTab={travoTab}
        searchOpen={searchOpen}
        onOpenSearch={() => setSearchOpen(true)}
        onTabChange={setHeroTab}
        headerAction={
          <>
            {loading ? (
              <div
                role="status"
                aria-label="Memuat akun"
                className="h-10 w-24 animate-pulse rounded-full bg-secondary motion-reduce:animate-none"
              />
            ) : user ? (
              <div className="flex items-center gap-2.5">
                <Link
                  to="/notifications"
                  data-testid="header-notifications"
                  aria-label={unread > 0 ? `Notifikasi, ${unread} belum dibaca` : "Notifikasi"}
                  className={`relative ${glassIconButtonClass}`}
                >
                  <Bell className="size-5" strokeWidth={2} aria-hidden="true" />
                  {unread > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-red px-1 text-[11px] font-bold leading-none text-white ring-2 ring-background"
                    >
                      {unread > 9 ? "9+" : unread}
                    </span>
                  )}
                </Link>
                <Link
                  to="/profile"
                  search={{
                    admin: undefined,
                    returnTo: undefined,
                    calendar: undefined,
                    calendarSync: undefined,
                  }}
                  aria-label="Buka profil akun"
                  data-testid="header-account"
                  className={`${glassIconButtonClass} text-[16px] font-semibold`}
                >
                  <span aria-hidden="true">
                    {(user.name?.trim() || user.email || "T").slice(0, 1).toUpperCase()}
                  </span>
                  <span className="sr-only">{accountLabel}</span>
                </Link>
              </div>
            ) : (
              <CustomerAuth size="compact" />
            )}
          </>
        }
      />

      {searchOpen && (
        // FixedLayer portals to <body>: the route wrapper is a motion div with will-change-transform,
        // which would otherwise trap this fixed overlay inside the (page-tall) route box.
        <FixedLayer>
          <div
            className="fixed inset-0 z-50 flex items-end bg-foreground/35 backdrop-blur-[2px] duration-200 animate-in fade-in sm:items-center sm:justify-center sm:p-3"
            role="presentation"
            onClick={() => setSearchOpen(false)}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="home-search-title"
              className="w-full max-w-lg rounded-t-[28px] bg-background px-4 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-2 shadow-2xl duration-300 animate-in slide-in-from-bottom sm:rounded-[22px]"
              onClick={(event) => event.stopPropagation()}
            >
              <div
                aria-hidden="true"
                className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-black/15"
              />
              <div className="flex items-center justify-between gap-3">
                <h2 id="home-search-title" className="text-[20px] font-bold tracking-[-0.02em]">
                  Cari destinasi & paket eSIM
                </h2>
                <button
                  type="button"
                  aria-label="Tutup pencarian"
                  onClick={() => setSearchOpen(false)}
                  className="tap flex size-8 items-center justify-center rounded-full bg-black/[0.06] text-muted-foreground"
                >
                  <X className="size-4" strokeWidth={2.4} />
                </button>
              </div>
              <label className="mt-4 flex h-11 items-center gap-2 rounded-xl bg-black/[0.06] px-3">
                <Search className="size-5 text-muted-foreground" />
                <input
                  autoFocus
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  aria-label="Cari destinasi atau paket eSIM"
                  placeholder={reduceMotion ? "Jepang, Korea, 5 GB…" : searchHint}
                  className="flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground"
                />
              </label>
              <div className="mt-4 max-h-[min(55vh,24rem)] overflow-y-auto overflow-x-hidden">
                {!normalizedQuery && bundleList.length > 0 && (
                  <div className="no-scrollbar -mx-5 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1">
                    {bundleList.map((group) => (
                      <Link
                        key={group.code}
                        to="/destination/$code"
                        params={{ code: group.code.toLowerCase() }}
                        search={{ availability: "all" }}
                        onClick={() => setSearchOpen(false)}
                        aria-label={`Paket ${group.label}, ${group.countryCount} negara, mulai Rp${group.fromPriceIdr.toLocaleString("id-ID")}`}
                        className="tap flex shrink-0 items-center gap-1.5 rounded-full bg-secondary py-1.5 pl-2 pr-3 text-[12.5px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span aria-hidden="true" className="text-[15px] leading-none">
                          {group.flag}
                        </span>
                        <span className="whitespace-nowrap">{group.label}</span>
                        <span className="whitespace-nowrap font-normal text-muted-foreground">
                          · {group.countryCount} negara
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
                {normalizedQuery.length > 0 && (
                  <p className="px-1 pb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    Destinasi
                  </p>
                )}
                {searchResults.length === 0 ? (
                  <p className="py-3 text-center text-sm text-muted-foreground">
                    {liveList === null && !normalizedQuery
                      ? "Memuat destinasi…"
                      : "Tidak ada destinasi yang cocok."}
                  </p>
                ) : (
                  <div className="ios-card divide-y divide-border/70 overflow-hidden">
                    {searchResults.map((destination) => (
                      <button
                        key={destination.code}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          openSheet(destination, "search");
                        }}
                        className="tap flex w-full items-center gap-3 px-4 py-3 text-left"
                      >
                        <span className="text-xl">{destination.flag}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{destination.nameId}</span>
                          <span className="block text-xs text-muted-foreground">
                            {destination.region === "Regional" ? "Paket regional" : "Paket negara"}
                          </span>
                        </span>
                        <ChevronRight className="size-5 text-muted-foreground" />
                      </button>
                    ))}
                  </div>
                )}
                <EsimPackageResults query={query} onNavigate={() => setSearchOpen(false)} />
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  void nav({ to: "/explore" });
                }}
                className="tap mt-4 h-12 w-full rounded-2xl bg-brand-red text-[16px] font-semibold text-primary-foreground"
              >
                Lihat semua destinasi
              </button>
            </section>
          </div>
        </FixedLayer>
      )}

      <div className="flex flex-col gap-3.5 pb-2">
        {homeConfig.contextCardEnabled ? (
          <HomeContextCard
            context={homeContext}
            onQuickEsim={openQuickEsim}
            onBuy={setCheckoutCode}
          />
        ) : (
          <div className="-mt-6" />
        )}

        {((!loading && !user && orders !== null && orders.length > 0) || promo) && (
          <div className="flex flex-col gap-2">
            {!loading && !user && orders !== null && orders.length > 0 && (
              <Link
                to="/profile"
                search={{
                  admin: undefined,
                  returnTo: undefined,
                  calendar: undefined,
                  calendarSync: undefined,
                }}
                data-testid="home-sync-prompt"
                className="tap flex min-h-11 w-full items-center gap-2 rounded-2xl bg-surface px-3 text-left text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Masuk agar eSIM tersimpan di akunmu</span>
                  <span className="block text-[11px] text-muted-foreground">
                    eSIM ini baru ada di browser ini. Masuk untuk melihatnya di perangkat lain.
                  </span>
                </span>
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </Link>
            )}
            {promo && (
              <button
                type="button"
                onClick={openPromo}
                data-testid="home-promo-banner"
                className="tap flex min-h-11 w-full items-center gap-2 rounded-2xl bg-surface px-3 text-left text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="min-w-0 flex-1 truncate">{promo.text}</span>
                <ChevronRight
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
              </button>
            )}
          </div>
        )}

        <section aria-labelledby="home-services-title">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 id="home-services-title" className="text-[15px] font-bold tracking-[-0.01em]">
              Kebutuhan perjalanan
            </h2>
            <Link to="/explore" className="tap text-xs font-semibold text-brand-red">
              Semua
            </Link>
          </div>
          <HomeServiceBento
            mode={heroTab}
            esimQuick={homeConfig.quickBuyEnabled}
            onOpenEsim={() => openQuickEsim(null)}
          />
        </section>

        <HomeEsimPasses
          orders={orders}
          lowQuotaPercent={homeConfig.lowQuotaPercent}
          onBuy={setCheckoutCode}
        />

        {homeConfig.myTripsWidgetEnabled && (
          <section aria-labelledby="home-trips-title">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="home-trips-title" className="text-[15px] font-bold tracking-[-0.01em]">
                Perjalananmu
              </h2>
              <Link to="/my-trips" className="tap text-xs font-semibold text-brand-red">
                Buka ›
              </Link>
            </div>
            <HomeMyTripsWidget signedIn={Boolean(user)} view={tripView} />
          </section>
        )}

        {homeConfig.japanBundleEnabled && <HomeJapanBundle onOpenEsim={openQuickEsim} />}

        {homeConfig.destinationMosaicEnabled && (
          <HomeDestinationMosaic destinations={railDestinations} onOpenEsim={openQuickEsim} />
        )}

        {homeConfig.guidesEnabled && (
          <section aria-labelledby="home-guides-title">
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <h2 id="home-guides-title" className="text-[15px] font-bold tracking-[-0.01em]">
                Baca sebelum berangkat
              </h2>
              <Link to="/panduan" className="tap text-xs font-semibold text-brand-red">
                Semua panduan
              </Link>
            </div>
            <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-2 overflow-x-auto scroll-px-4 px-4">
              {featuredGuides.map((guide) => (
                <Link
                  key={guide.slug}
                  to="/panduan/$slug"
                  params={{ slug: guide.slug }}
                  aria-label={`Baca panduan: ${guide.title}`}
                  className="tap flex min-h-[104px] w-[210px] shrink-0 snap-start flex-col justify-between rounded-2xl bg-surface p-3"
                >
                  <span>
                    <span className="block text-[10px] font-bold uppercase tracking-wide text-brand-red">
                      {guide.eyebrow}
                    </span>
                    <span className="mt-0.5 line-clamp-3 block text-[14px] font-semibold leading-snug">
                      {guide.title}
                    </span>
                  </span>
                  <time dateTime={guide.publishedAt} className="text-[11px] text-muted-foreground">
                    Terbit {formatTravelGuideDate(guide.publishedAt)}
                  </time>
                </Link>
              ))}
            </div>
          </section>
        )}

        <InstallAppCard />
      </div>
      <RecentPurchaseToast paused={searchOpen || sheetDestination !== null || quick.open} />
      <EsimDestinationSheet
        destination={sheetDestination}
        onClose={() => setSheetDestination(null)}
      />
      <HomeEsimQuickSheet
        open={quick.open}
        initialCode={quick.code}
        destinations={railDestinations}
        bundleChip={bundleChip}
        onClose={() => setQuick((value) => ({ ...value, open: false }))}
        onBuy={setCheckoutCode}
      />
      <EsimCheckoutSheet packageCode={checkoutCode} onClose={() => setCheckoutCode(null)} />
      <HomeDock
        hint={searchHint}
        unread={unread}
        signedIn={Boolean(user)}
        onOpenSearch={() => setSearchOpen(true)}
      />
      {travoTab && <HomeTravoFab />}
      <GeoAnswer heading="Pertanyaan umum eSIM" faqs={HOME_FAQS} />
    </Page>
  );
}
