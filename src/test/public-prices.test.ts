import {
  JAPAN_SHIPPING,
  JAPAN_SHOPPING,
  japanParcelRate,
  japanShoppingEstimate,
  japanServiceJsonLd,
} from "@/lib/japan-services-seo";
import { DEFAULT_SHOPPER_CONFIG } from "@/lib/personal-shopper";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { DEFAULT_SHIPPING_CONFIG, publicShippingConfig } from "@/lib/shipping";
import type { FlightOffer } from "@/lib/flights";
import {
  FLIGHT_PRICE_NOTE,
  PUBLIC_FLIGHT_ROUTES,
  publicFlightMonths,
  selectPublicFares,
} from "@/lib/public-flight-fares";
import { getPublicFlightFares } from "@/lib/public-flight-fares.server";
import { buildPublicPricesText } from "@/lib/public-prices-text";
import { PUBLIC_SEARCH_PAGES, isNonSearchPage } from "@/lib/public-search-pages";

const { status, read } = vi.hoisted(() => ({ status: vi.fn(), read: vi.fn() }));
vi.mock("@/lib/flights.server", () => ({
  getFlightsStatusHandler: status,
  readMonthOffers: read,
}));

const now = new Date("2026-11-27T09:00:00Z");
const offer = (overrides: Partial<FlightOffer> = {}): FlightOffer => ({
  id: "fare-1",
  origin: "CGK",
  destination: "SIN",
  airlineName: "Test Airline",
  airline: "TA",
  flightNumber: "1",
  departureAt: "2026-12-01T10:00:00+07:00",
  priceIdr: 620_000,
  returnAt: null,
  transfers: 0,
  durationMinutes: 75,
  bookingUrl: "https://www.aviasales.com/search/example?marker=broker",
  ...overrides,
});

describe("public prices", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now });
    read.mockReset();
    status.mockResolvedValue({ available: true, config: { guestSearch: true } });
  });
  afterEach(() => vi.useRealTimers());

  it("keeps the cheapest future one-way fare per day without provider booking details", () => {
    const fares = selectPublicFares(
      [
        {
          at: +now,
          offers: [
            offer({ id: "expired", priceIdr: 5, expiresAt: now.toISOString() }),
            offer({ id: "departed", priceIdr: 10, departureAt: "2026-11-26T10:00:00Z" }),
            offer({ id: "return", priceIdr: 20, returnAt: "2026-12-10T09:00:00Z" }),
            offer({ id: "duplicate", priceIdr: 800_000 }),
            offer(),
          ],
        },
      ],
      +now,
    );
    expect(fares).toHaveLength(1);
    expect(fares[0]).toMatchObject({
      id: "fare-1",
      priceIdr: 620_000,
      checkedAt: now.toISOString(),
    });
    expect(fares[0]).not.toHaveProperty("bookingUrl");
    expect(publicFlightMonths(new Date("2026-12-31T00:00:00Z"))).toEqual(["2026-12", "2027-01"]);
  });

  it("names the flight data vendor generically in the public price note", () => {
    expect(FLIGHT_PRICE_NOTE).not.toContain("Aviasales");
    expect(FLIGHT_PRICE_NOTE).toMatch(/harga indikatif/i);
  });

  it("honors Admin guest and service policy without querying Aviasales", async () => {
    status.mockResolvedValueOnce({ available: true, config: { guestSearch: false } });
    status.mockResolvedValueOnce({ available: false, config: { guestSearch: true } });
    await expect(getPublicFlightFares()).resolves.toEqual([]);
    await expect(getPublicFlightFares()).resolves.toEqual([]);
    await expect(getPublicFlightFares("unknown")).resolves.toEqual([]);
    expect(read).not.toHaveBeenCalled();
  });

  it("keeps the available month on an upstream failure and cites its public canonical URL", async () => {
    read.mockRejectedValueOnce(new Error("provider timeout"));
    read.mockResolvedValueOnce({ at: +now, offers: [offer()] });
    const fares = await getPublicFlightFares("jakarta-singapura");
    expect(read).toHaveBeenCalledTimes(2);
    const text = buildPublicPricesText(fares, null, { priceIdr: 150_000, minKg: 1 });
    expect(text).toContain("Rp 620.000 IDR");
    expect(text).toContain("https://djiwatravel.com/tiket/jakarta-singapura");
    expect(text).toContain(now.toISOString());
    expect(text).toContain("Rp 150.000 per kg");
    expect(text).toContain("Harga paket belum tersedia.");
    expect(text).not.toContain("marker");
  });

  it("publishes the configured Japan service terms before the long catalogs", () => {
    const config = {
      ...DEFAULT_SHOPPER_CONFIG,
      enabled: true,
      feePercent: 12.5,
      shippingIdr: 73_500,
    };
    const estimate = japanShoppingEstimate({ available: true, config });
    const shipping = {
      ...publicShippingConfig(DEFAULT_SHIPPING_CONFIG),
      enabled: true,
      minKg: 2,
      countries: { JP: { rateIdrPerKg: 179_000 } },
    };
    const rate = japanParcelRate({ available: true, config: shipping });
    const text = buildPublicPricesText([], null, rate, estimate);
    expect(text).toContain("Rp 179.000 per kg, minimum 2 kg");
    expect(text).toContain("12,5% dari subtotal barang");
    expect(text).toContain("Rp 73.500 untuk Pulau Jawa");
    expect(text.indexOf(JAPAN_SHOPPING.name)).toBeLessThan(text.indexOf("## Paket eSIM"));
    expect(japanServiceJsonLd(JAPAN_SHIPPING, rate).offers?.priceSpecification).toMatchObject({
      price: 179_000,
      priceCurrency: "IDR",
      unitCode: "KGM",
      eligibleQuantity: { minValue: 2 },
    });
    expect(japanServiceJsonLd(JAPAN_SHOPPING)).not.toHaveProperty("offers");

    expect(
      japanShoppingEstimate({
        available: true,
        config: { ...config, countries: { ...config.countries, JP: false } },
      }),
    ).toBeNull();
    expect(japanShoppingEstimate({ available: false, config })).toBeNull();
    expect(japanParcelRate({ available: false, config: shipping })).toBeNull();
    expect(japanServiceJsonLd(JAPAN_SHIPPING)).not.toHaveProperty("offers");
    expect(buildPublicPricesText([], null, null)).not.toMatch(/Rp [0-9]/);
  });

  it("projects only the customer tariff and shipping terms", () => {
    const config = publicShippingConfig(DEFAULT_SHIPPING_CONFIG);
    expect(config.countries.JP).toEqual({
      rateIdrPerKg: DEFAULT_SHIPPING_CONFIG.countries.JP.rateIdrPerKg,
    });
    expect(config).not.toHaveProperty("hubs");
    expect(config).not.toHaveProperty("transport");
  });

  it("keeps commercial pages reachable and excludes private or tokenized routes", () => {
    const publicPaths = [
      ...PUBLIC_SEARCH_PAGES.map(({ path }) => path),
      ...PUBLIC_FLIGHT_ROUTES.map(({ slug }) => `/tiket/${slug}`),
      "/plan/sku",
      "/template/jepang-1",
    ];
    expect(publicPaths.every((path) => !isNonSearchPage(path))).toBe(true);
    for (const path of [
      "/admin",
      "/my-trips/a/agenda",
      "/order-status",
      "/share/a",
      "/titip-belanja/pesan/123",
      "/kirim-barang/a",
    ]) {
      expect(isNonSearchPage(path)).toBe(true);
    }
  });
});
