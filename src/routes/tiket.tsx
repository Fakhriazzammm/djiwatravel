import { createFileRoute, Link } from "@tanstack/react-router";
import { BackBar, Page } from "@/components/shell";
import { GuideLinks, guideLinksForSlugs } from "@/components/guide-links";
import { FlightSearch } from "@/components/flight-search";
import { getFlightsStatus, loadPublicFlightFares } from "@/lib/flights.fn";
import { DEFAULT_FLIGHTS_CONFIG, formatFlightPrice } from "@/lib/flights";
import { getMyTripsHome } from "@/lib/my-trips.fn";
import { FLIGHT_PRICE_NOTE } from "@/lib/public-flight-fares";
import { SEO_BASE_URL } from "@/lib/seo";

type FlightsSearch = {
  dari?: string;
  ke?: string;
  tujuan?: string;
  berangkat?: string;
  pulang?: string;
};

const code = /^[A-Za-z]{3}$/;
const day = /^\d{4}-\d{2}-\d{2}$/;
const clean = (value: unknown, pattern: RegExp) =>
  typeof value === "string" && pattern.test(value) ? value : undefined;
const textParam = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, 60) : undefined;

const TIKET_GUIDE_SLUGS = [
  "cara-memilih-kuota-internet-saat-traveling",
  "esim-regional-atau-per-negara-trip-multi-negara",
] as const;

/**
 * One search page for every entry point: the Home hero tab, the Home/Explore tile and Ringkas.
 * Entry points only differ in what they pass: nothing (the page then uses the traveler's next trip),
 * or `tujuan` / `berangkat` / `pulang` from a trip.
 */
export const Route = createFileRoute("/tiket")({
  validateSearch: (search: Record<string, unknown>): FlightsSearch => {
    const out: FlightsSearch = {};
    const dari = clean(search["dari"], code)?.toUpperCase();
    const ke = clean(search["ke"], code)?.toUpperCase();
    const tujuan = textParam(search["tujuan"]);
    const berangkat = clean(search["berangkat"], day);
    const pulang = clean(search["pulang"], day);
    if (dari) out.dari = dari;
    if (ke) out.ke = ke;
    if (tujuan) out.tujuan = tujuan;
    if (berangkat) out.berangkat = berangkat;
    if (pulang) out.pulang = pulang;
    return out;
  },
  loaderDeps: ({ search }): FlightsSearch => search,
  loader: async ({ deps }) => {
    const [status, routes] = await Promise.all([
      getFlightsStatus().catch(() => ({ config: DEFAULT_FLIGHTS_CONFIG, available: false })),
      !Object.values(deps).some(Boolean)
        ? loadPublicFlightFares({ data: undefined }).catch(() => [])
        : Promise.resolve([]),
    ]);
    // Opened without a trip (the tile): borrow the traveler's next trip, when there is one.
    let prefill = {
      from: deps.dari,
      to: deps.ke,
      toText: deps.tujuan,
      depart: deps.berangkat,
      back: deps.pulang,
      autoSearch: Boolean(deps.ke || deps.tujuan),
    };
    if (!deps.ke && !deps.tujuan) {
      try {
        const home = await getMyTripsHome();
        const trip = home.trips.find((t) => t.status !== "past" && t.departure_date);
        if (trip) {
          prefill = {
            ...prefill,
            toText: trip.destination_name,
            depart: trip.departure_date ?? undefined,
            back: trip.return_date ?? undefined,
            autoSearch: false,
          };
        }
      } catch {
        // No session or no trips: the form simply starts empty.
      }
    }
    return { status, prefill, routes };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: "Cari tiket pesawat — Djiwa Travel" },
      {
        name: "description",
        content:
          "Lihat referensi harga tiket pesawat dari Jakarta dalam Rupiah, dan cek harga terbaru untuk tanggal perjalananmu melalui penyedia data penerbangan.",
      },
      ...(!loaderData?.status.available ? [{ name: "robots", content: "noindex" }] : []),
    ],
    links: [{ rel: "canonical", href: `${SEO_BASE_URL}/tiket` }],
  }),
  component: FlightsPage,
});

function FlightsPage() {
  const { status, prefill, routes } = Route.useLoaderData();
  return (
    <Page>
      <BackBar title="Tiket pesawat" fallbackTo="/" />
      {status.available ? (
        <FlightSearch prefill={prefill} config={status.config} />
      ) : (
        <div role="status" className="rounded-2xl bg-surface p-4 text-center ring-1 ring-border/40">
          <p className="text-[15px] font-semibold">Pencarian tiket belum tersedia</p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Fitur ini sedang disiapkan. Coba lagi nanti.
          </p>
        </div>
      )}
      {routes.length > 0 && (
        <section className="mt-4" aria-labelledby="public-flight-prices">
          <h2 id="public-flight-prices" className="text-sm font-semibold">
            Referensi harga tiket dari Jakarta
          </h2>
          <p className="mt-1 text-[13px] text-muted-foreground">{FLIGHT_PRICE_NOTE}</p>
          <ul className="ios-group mt-2 divide-y divide-border">
            {routes.map(({ route, fares }) => {
              const fare = fares[0];
              return (
                <li key={route.slug}>
                  <Link
                    to="/tiket/$rute"
                    params={{ rute: route.slug }}
                    className="ios-row flex min-h-12 items-center justify-between gap-2"
                  >
                    <span className="text-sm font-semibold">
                      {route.from} ke {route.to}
                    </span>
                    <span className="text-right text-[13px] text-muted-foreground">
                      {fare ? `Mulai ${formatFlightPrice(fare.priceIdr)}` : "Cek rute"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section className="mt-3" aria-labelledby="harga-tiket-indikatif">
        <h2 id="harga-tiket-indikatif" className="text-sm font-semibold">
          Tentang harga tiket indikatif
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
          Angka di halaman ini adalah harga indikatif: hasil pencarian terakhir yang tercatat, bukan
          tarif final atau harga kursi yang terkonfirmasi. Tarif penerbangan berubah mengikuti
          tanggal, jam keberangkatan, dan sisa kursi, jadi gunakan angka di atas sebagai panduan
          membandingkan rute. Pilih tanggal perjalananmu untuk melihat harga terbaru dari penyedia
          data penerbangan.
        </p>
        <GuideLinks guides={guideLinksForSlugs(TIKET_GUIDE_SLUGS)} />
      </section>
    </Page>
  );
}
