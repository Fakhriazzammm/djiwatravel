/**
 * Admin-controlled settings for the Home eSIM card.
 *
 * One record (`admin_settings.homeEsim`) is read by the customer Home card, the package sheet,
 * the low-quota threshold and the promo banner, and written only by the Admin console. Keeping the
 * shape, defaults and validation here means the two surfaces cannot drift apart.
 */

import { isHeroSkyMode, type HeroSkyMode } from "./home-hero";
import { LOW_QUOTA_PERCENT } from "./travel-journey";

export type HomePromo = {
  enabled: boolean;
  text: string;
  /** Opens this destination's package sheet; when omitted the banner opens the Home search. */
  destinationCode?: string | undefined;
  startsAt?: string | undefined;
  endsAt?: string | undefined;
};

export type PromoSlide = {
  id: string;
  enabled: boolean;
  title: string;
  subtitle: string;
  ctaLabel: string;
  /** Internal path only ("/esim/finder", "/destination/JP"); never an external URL. */
  href: string;
  /** Optional site-local image (`/assets/...`); without one the slide is a brand gradient. */
  imageUrl?: string | undefined;
  /** Optional site-local mascot cut-out (`/assets/...`), drawn at the right edge. */
  mascotUrl?: string | undefined;
  startsAt?: string | undefined;
  endsAt?: string | undefined;
};

/** Admin pin for one destination's quick-buy picks; an unset field falls back to the automatic pick. */
export type PackageHighlight = {
  bestSellerPackageCode?: string | undefined;
  bestDealPackageCode?: string | undefined;
};

export type HomeEsimConfig = {
  quickBuyEnabled: boolean;
  /** Shows the My Trips widget on Home. Admin-controlled; defaults on. */
  myTripsWidgetEnabled: boolean;
  /**
   * The slot under the hero. It used to hold the "Langkah berikutnya" card; it now holds the promo
   * slider. The field keeps its old name so saved records stay valid.
   */
  contextCardEnabled: boolean;
  /** Promo slider slides, in display order. */
  promoSlides: PromoSlide[];
  /** "Paket Jepang" bundle card (eSIM, Titip Belanja, Kirim Barang, panduan). Defaults on. */
  japanBundleEnabled: boolean;
  /** Photo mosaic of other destinations under the Japan bundle. Defaults on. */
  destinationMosaicEnabled: boolean;
  /** "Baca sebelum berangkat" guide strip. Defaults on. */
  guidesEnabled: boolean;
  /** Shows provider multi-country bundles (Asia, Eropa, Global…) on Home, Finder and destination pages. */
  multiCountryEnabled: boolean;
  /** Destination pages pick the trip length with a day slider (1–60); off falls back to the range tabs. */
  daySliderEnabled: boolean;
  /** Home hero sky: `auto` follows the device clock; a phase name pins that sky for everyone. */
  heroSky: HeroSkyMode;
  /** Shows the small "pembelian terbaru" toast above the tab bar on Home. Admin-controlled; defaults on. */
  recentPurchasesEnabled: boolean;
  /** Destination codes pinned first in the Home rail; unknown codes are ignored. */
  destinationOrder: string[];
  lowQuotaPercent: number;
  promo: HomePromo;
  /** Per-destination overrides of the automatic Terlaris / Best Deal picks, keyed by upper-case code. */
  packageHighlights: Record<string, PackageHighlight>;
};

export const LOW_QUOTA_MIN = 5;
export const LOW_QUOTA_MAX = 40;
export const DEFAULT_LOW_QUOTA_PERCENT = LOW_QUOTA_PERCENT;
export const PROMO_TEXT_MAX = 80;
export const DESTINATION_ORDER_MAX = 12;
export const PROMO_SLIDES_MAX = 6;

export const DEFAULT_PROMO_SLIDES: PromoSlide[] = [
  {
    id: "natal-2026",
    enabled: true,
    title: "Liburan Natal & Tahun Baru: diskon 10%",
    subtitle: "Pakai kode NATAL10 untuk eSIM internasional. Berlaku sampai 4 Januari.",
    ctaLabel: "Cari eSIM",
    href: "/esim/finder",
    imageUrl: "/assets/promo/natal-tahun-baru-2026.jpg",
    mascotUrl: "/assets/promo/mascot-gift-v1.png",
    endsAt: "2027-01-04T16:59:59.000Z",
  },
  {
    id: "aktif-sebelum-mendarat",
    enabled: true,
    title: "eSIM aktif sebelum kamu mendarat",
    subtitle: "Pasang di rumah lewat QR, langsung online di negara tujuan.",
    ctaLabel: "Lihat destinasi",
    href: "/esim/finder",
    imageUrl: "/assets/promo/scene-sunset.jpg",
    mascotUrl: "/assets/promo/mascot-suitcase-v1.png",
  },
  {
    id: "bayar-mudah",
    enabled: true,
    title: "Bayar QRIS atau Djiwa Pay",
    subtitle: "Tanpa kartu kredit, tanpa roaming mahal.",
    ctaLabel: "Mulai pesan",
    href: "/esim/finder",
    imageUrl: "/assets/promo/scene-fuji.jpg",
    mascotUrl: "/assets/promo/mascot-qr-v1.png",
  },
];

export const DEFAULT_HOME_ESIM_CONFIG: HomeEsimConfig = {
  quickBuyEnabled: true,
  myTripsWidgetEnabled: true,
  contextCardEnabled: true,
  promoSlides: DEFAULT_PROMO_SLIDES,
  japanBundleEnabled: true,
  destinationMosaicEnabled: true,
  guidesEnabled: true,
  multiCountryEnabled: true,
  daySliderEnabled: true,
  heroSky: "auto",
  recentPurchasesEnabled: true,
  destinationOrder: [],
  lowQuotaPercent: DEFAULT_LOW_QUOTA_PERCENT,
  promo: { enabled: false, text: "" },
  packageHighlights: {},
};

const CODE = /^[A-Z0-9]{2,8}$/;
const PACKAGE_CODE = /^[A-Za-z0-9._:-]{1,160}$/;
export const PACKAGE_HIGHLIGHTS_MAX = 60;

function parsePackageHighlights(value: unknown): Record<string, PackageHighlight> {
  if (value === undefined || value === null) return {};
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new Error("packageHighlights harus berupa objek");
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > PACKAGE_HIGHLIGHTS_MAX) {
    throw new Error(`packageHighlights maksimal ${PACKAGE_HIGHLIGHTS_MAX} destinasi`);
  }
  const result: Record<string, PackageHighlight> = {};
  for (const [rawCode, rawPin] of entries) {
    const code = rawCode.trim().toUpperCase();
    if (!CODE.test(code)) throw new Error("Kode destinasi highlight tidak valid");
    if (!rawPin || typeof rawPin !== "object" || Array.isArray(rawPin)) {
      throw new Error("Highlight paket tidak valid");
    }
    const pin = rawPin as { bestSellerPackageCode?: unknown; bestDealPackageCode?: unknown };
    const read = (field: unknown, label: string): string | undefined => {
      if (field === undefined || field === null || field === "") return undefined;
      if (typeof field !== "string" || !PACKAGE_CODE.test(field.trim())) {
        throw new Error(`${label} tidak valid`);
      }
      return field.trim();
    };
    const bestSellerPackageCode = read(pin.bestSellerPackageCode, "Kode paket Terlaris");
    const bestDealPackageCode = read(pin.bestDealPackageCode, "Kode paket Best Deal");
    if (bestSellerPackageCode && bestSellerPackageCode === bestDealPackageCode) {
      throw new Error("Terlaris dan Best Deal harus paket yang berbeda");
    }
    if (bestSellerPackageCode || bestDealPackageCode) {
      result[code] = { bestSellerPackageCode, bestDealPackageCode };
    }
  }
  return result;
}

function isoOrUndefined(value: unknown, label: string): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    throw new Error(`${label} bukan tanggal yang valid`);
  }
  return new Date(value).toISOString();
}

const INTERNAL_PATH = /^\/[A-Za-z0-9/_\-.?=&%#]{0,200}$/;

function parsePromoSlides(value: unknown): PromoSlide[] {
  // Records saved before the slider existed omit it; they get the default slides.
  if (value === undefined) return DEFAULT_PROMO_SLIDES;
  if (!Array.isArray(value) || value.length > PROMO_SLIDES_MAX) {
    throw new Error(`promoSlides maksimal ${PROMO_SLIDES_MAX} slide`);
  }
  const ids = new Set<string>();
  return value.map((raw, index) => {
    if (!raw || typeof raw !== "object") throw new Error("Slide promo tidak valid");
    const s = raw as Record<string, unknown>;
    const text = (field: unknown, label: string, max: number, required = true) => {
      const v = typeof field === "string" ? field.trim() : "";
      if ((required && !v) || v.length > max || /[<>]/.test(v)) {
        throw new Error(
          `${label} slide ${index + 1} wajib diisi, maks. ${max} karakter tanpa HTML`,
        );
      }
      return v;
    };
    const id = text(s["id"], "ID", 40);
    if (!/^[a-z0-9-]+$/.test(id) || ids.has(id))
      throw new Error("ID slide tidak valid atau duplikat");
    ids.add(id);
    const href = text(s["href"], "Tujuan", 200);
    if (!INTERNAL_PATH.test(href) || href.startsWith("//")) {
      throw new Error(
        `Tujuan slide ${index + 1} harus berupa alamat di situs ini, mis. /esim/finder`,
      );
    }
    const asset = (field: unknown, label: string) => {
      const v = typeof field === "string" ? field.trim() : "";
      if (v && !/^\/assets\/[A-Za-z0-9/_\-.]+$/.test(v)) {
        throw new Error(`${label} slide ${index + 1} harus berada di /assets/`);
      }
      return v || undefined;
    };
    const imageUrl = asset(s["imageUrl"], "Gambar");
    const mascotUrl = asset(s["mascotUrl"], "Maskot");
    const startsAt = isoOrUndefined(s["startsAt"], "startsAt");
    const endsAt = isoOrUndefined(s["endsAt"], "endsAt");
    if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
      throw new Error(`Akhir slide ${index + 1} harus setelah awalnya`);
    }
    return {
      id,
      enabled: s["enabled"] !== false,
      title: text(s["title"], "Judul", 60),
      subtitle: text(s["subtitle"], "Deskripsi", 120, false),
      ctaLabel: text(s["ctaLabel"], "Tombol", 24),
      href,
      imageUrl,
      mascotUrl,
      startsAt,
      endsAt,
    };
  });
}

/** Slides the customer may see right now, judged by the clock the caller passes in. */
export function activePromoSlides(config: HomeEsimConfig, now: number): PromoSlide[] {
  return config.promoSlides.filter(
    (s) =>
      s.enabled &&
      (!s.startsAt || now >= Date.parse(s.startsAt)) &&
      (!s.endsAt || now < Date.parse(s.endsAt)),
  );
}

/** Strict parser used for admin writes: any invalid field rejects the whole save. */
export function parseHomeEsimConfig(value: unknown): HomeEsimConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("homeEsim harus berupa objek");
  }
  const input = value as {
    quickBuyEnabled?: unknown;
    myTripsWidgetEnabled?: unknown;
    contextCardEnabled?: unknown;
    japanBundleEnabled?: unknown;
    destinationMosaicEnabled?: unknown;
    guidesEnabled?: unknown;
    multiCountryEnabled?: unknown;
    daySliderEnabled?: unknown;
    heroSky?: unknown;
    recentPurchasesEnabled?: unknown;
    destinationOrder?: unknown;
    lowQuotaPercent?: unknown;
    promo?: unknown;
    promoSlides?: unknown;
    packageHighlights?: unknown;
  };
  if (typeof input.quickBuyEnabled !== "boolean") {
    throw new Error("quickBuyEnabled harus boolean");
  }
  // Records saved before the widget existed omit the flag; treat that as enabled.
  if (input.myTripsWidgetEnabled !== undefined && typeof input.myTripsWidgetEnabled !== "boolean") {
    throw new Error("myTripsWidgetEnabled harus boolean");
  }
  // Home layout blocks (added with the 2026-12 redesign): records saved earlier omit them, so on.
  for (const key of [
    "contextCardEnabled",
    "japanBundleEnabled",
    "destinationMosaicEnabled",
    "guidesEnabled",
  ] as const) {
    if (input[key] !== undefined && typeof input[key] !== "boolean") {
      throw new Error(`${key} harus boolean`);
    }
  }
  if (input.multiCountryEnabled !== undefined && typeof input.multiCountryEnabled !== "boolean") {
    throw new Error("multiCountryEnabled harus boolean");
  }
  // Records saved before the day slider existed omit the flag; treat that as enabled.
  if (input.daySliderEnabled !== undefined && typeof input.daySliderEnabled !== "boolean") {
    throw new Error("daySliderEnabled harus boolean");
  }
  if (
    input.recentPurchasesEnabled !== undefined &&
    typeof input.recentPurchasesEnabled !== "boolean"
  ) {
    throw new Error("recentPurchasesEnabled harus boolean");
  }
  // Records saved before the hero existed omit the field; treat that as `auto`.
  if (input.heroSky !== undefined && !isHeroSkyMode(input.heroSky)) {
    throw new Error("heroSky tidak valid");
  }
  const order = Array.isArray(input.destinationOrder) ? input.destinationOrder : null;
  if (!order || order.length > DESTINATION_ORDER_MAX) {
    throw new Error(`destinationOrder maksimal ${DESTINATION_ORDER_MAX} kode`);
  }
  const destinationOrder = order.map((code) => {
    const normalized = typeof code === "string" ? code.trim().toUpperCase() : "";
    if (!CODE.test(normalized)) throw new Error("Kode destinasi tidak valid");
    return normalized;
  });
  if (new Set(destinationOrder).size !== destinationOrder.length) {
    throw new Error("Kode destinasi tidak boleh duplikat");
  }
  const lowQuotaPercent = Number(input.lowQuotaPercent);
  if (
    !Number.isInteger(lowQuotaPercent) ||
    lowQuotaPercent < LOW_QUOTA_MIN ||
    lowQuotaPercent > LOW_QUOTA_MAX
  ) {
    throw new Error(`lowQuotaPercent harus ${LOW_QUOTA_MIN}-${LOW_QUOTA_MAX}`);
  }
  const promoInput = input.promo as
    | {
        enabled?: unknown;
        text?: unknown;
        destinationCode?: unknown;
        startsAt?: unknown;
        endsAt?: unknown;
      }
    | undefined;
  if (!promoInput || typeof promoInput !== "object") throw new Error("promo wajib diisi");
  const enabled = promoInput.enabled === true;
  const text = typeof promoInput.text === "string" ? promoInput.text.trim() : "";
  if (text.length > PROMO_TEXT_MAX || /[<>]/.test(text)) {
    throw new Error(`Teks promo maksimal ${PROMO_TEXT_MAX} karakter tanpa HTML`);
  }
  if (enabled && !text) throw new Error("Banner promo aktif membutuhkan teks");
  const rawCode =
    typeof promoInput.destinationCode === "string" ? promoInput.destinationCode.trim() : "";
  const destinationCode = rawCode ? rawCode.toUpperCase() : undefined;
  if (destinationCode && !CODE.test(destinationCode)) {
    throw new Error("Kode destinasi promo tidak valid");
  }
  const startsAt = isoOrUndefined(promoInput.startsAt, "startsAt");
  const endsAt = isoOrUndefined(promoInput.endsAt, "endsAt");
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    throw new Error("Akhir promo harus setelah awal promo");
  }
  return {
    quickBuyEnabled: input.quickBuyEnabled,
    myTripsWidgetEnabled: input.myTripsWidgetEnabled ?? true,
    contextCardEnabled: (input.contextCardEnabled as boolean | undefined) ?? true,
    promoSlides: parsePromoSlides(input.promoSlides),
    japanBundleEnabled: (input.japanBundleEnabled as boolean | undefined) ?? true,
    destinationMosaicEnabled: (input.destinationMosaicEnabled as boolean | undefined) ?? true,
    guidesEnabled: (input.guidesEnabled as boolean | undefined) ?? true,
    multiCountryEnabled: input.multiCountryEnabled ?? true,
    daySliderEnabled: input.daySliderEnabled ?? true,
    heroSky: input.heroSky ?? "auto",
    recentPurchasesEnabled: input.recentPurchasesEnabled ?? true,
    destinationOrder,
    lowQuotaPercent,
    promo: { enabled, text, destinationCode, startsAt, endsAt },
    packageHighlights: parsePackageHighlights(input.packageHighlights),
  };
}

/** Lenient reader for customers: a bad or missing record never blocks the Home card. */
export function normalizeHomeEsimConfig(value: unknown): HomeEsimConfig {
  try {
    return parseHomeEsimConfig(value);
  } catch {
    return DEFAULT_HOME_ESIM_CONFIG;
  }
}

/** The promo the customer may see right now, judged by the server clock the caller passes in. */
export function activeHomePromo(config: HomeEsimConfig, now: number): HomePromo | null {
  const { promo } = config;
  if (!promo.enabled || !promo.text) return null;
  if (promo.startsAt && now < Date.parse(promo.startsAt)) return null;
  if (promo.endsAt && now >= Date.parse(promo.endsAt)) return null;
  return promo;
}

/** Admin-pinned codes first (in their saved order), then the remaining destinations as given. */
export function orderHomeDestinations<T extends { code: string }>(
  destinations: readonly T[],
  order: readonly string[],
): T[] {
  const byCode = new Map(destinations.map((item) => [item.code.toUpperCase(), item]));
  const pinned = order.flatMap((code) => {
    const found = byCode.get(code.toUpperCase());
    return found ? [found] : [];
  });
  const pinnedSet = new Set(pinned);
  return [...pinned, ...destinations.filter((item) => !pinnedSet.has(item))];
}

export function resolveLowQuotaPercent(config: Pick<HomeEsimConfig, "lowQuotaPercent">): number {
  return config.lowQuotaPercent;
}
