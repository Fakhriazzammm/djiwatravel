import {
  countryEnabled,
  formatIdr,
  type ShopperBrandId,
  type ShopperConfig,
} from "./personal-shopper";
import type { FaqItem } from "./geo";
import { SEO_BASE_URL } from "./seo";
import type { PublicShippingConfig } from "./shipping";

export const JAPAN_SHIPPING = {
  path: "/kirim-barang",
  name: "Kirim Barang ke Jepang",
  description:
    "Kirim paket dari Tasikmalaya ke Jepang. Antar ke drop point Djiwa Travel, cek tarif per kilogram, lalu lacak pengiriman.",
} as const;

export const JAPAN_SHOPPING = {
  path: "/titip-belanja",
  name: "Titip Belanja dari Jepang",
  description:
    "Jasa titip belanja dari Jepang ke Indonesia. Cari barang di katalog atau ajukan permintaan, lalu cek rincian biaya sebelum memesan.",
} as const;

export type JapanParcelRate = { priceIdr: number; minKg: number };

export function japanParcelRate(status: {
  available: boolean;
  config: PublicShippingConfig;
}): JapanParcelRate | null {
  return status.available && status.config.enabled
    ? { priceIdr: status.config.countries.JP.rateIdrPerKg, minKg: status.config.minKg }
    : null;
}

export function japanShoppingEstimate(status: { available: boolean; config: ShopperConfig }) {
  if (!status.available || !countryEnabled(status.config, "JP")) return null;
  const { feePercent, shippingIdr, shippingOutsideJavaIdr } = status.config;
  return `Jasa titip ${feePercent.toLocaleString("id-ID")}% dari subtotal barang dan ongkir flat ke Indonesia ${formatIdr(shippingIdr)} untuk Pulau Jawa dan ${formatIdr(shippingOutsideJavaIdr)} untuk luar Jawa per pesanan. Total mengikuti harga barang, kurs, dan biaya lokal bila berlaku.`;
}

export function buildJapanServicesText(shipping: JapanParcelRate | null, shopping: string | null) {
  const services = [
    {
      service: JAPAN_SHIPPING,
      summary: shipping
        ? `Tarif publik ${formatIdr(shipping.priceIdr)} per kg, minimum ${shipping.minKg.toLocaleString("id-ID")} kg. Ongkir akhir dihitung dari berat yang ditagihkan.`
        : "Tarif publik belum tersedia.",
    },
    { service: JAPAN_SHOPPING, summary: shopping ?? "Estimasi biaya saat ini belum tersedia." },
  ];
  return services
    .flatMap(({ service, summary }) => [
      `## ${service.name}`,
      service.description,
      summary,
      `Sumber: ${SEO_BASE_URL}${service.path}`,
      "",
    ])
    .join("\n");
}

export function japanServiceJsonLd(
  service: { path: string; name: string; description: string },
  rate?: JapanParcelRate | null,
) {
  const url = SEO_BASE_URL + service.path;
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${url}#service`,
    name: service.name,
    description: service.description,
    url,
    speakable: {
      "@type": "SpeakableSpecification",
      cssSelector: ["h1", "[data-speakable]"],
    },
    provider: { "@type": "Organization", name: "Djiwa Travel", url: SEO_BASE_URL },
    ...(rate
      ? {
          offers: {
            "@type": "Offer",
            url,
            priceSpecification: {
              "@type": "UnitPriceSpecification",
              price: rate.priceIdr,
              priceCurrency: "IDR",
              unitCode: "KGM",
              eligibleQuantity: {
                "@type": "QuantitativeValue",
                minValue: rate.minKg,
                unitCode: "KGM",
              },
            },
          },
        }
      : {}),
  };
}

/** Visible FAQ facts for the Kirim Barang page; the same list feeds the FAQPage JSON-LD. */
export const JAPAN_SHIPPING_FAQS: FaqItem[] = [
  {
    question: "Berapa tarif kirim barang ke Jepang?",
    answer:
      "Tarif dihitung per kilogram dari berat timbang di drop point, dengan berat minimum per paket dan pembulatan berat ke atas sesuai ketentuan. Tarif per kilogram, minimum, dan cara pembulatan tampil di halaman Kirim Barang sebelum kamu memesan.",
  },
  {
    question: "Bagaimana cara mengirim barang ke Jepang?",
    answer:
      "Ajukan pengiriman dan isi data penerima serta barang, lalu antar paket ke drop point Djiwa Travel di Tasikmalaya. Barang ditimbang, kamu membayar sesuai berat yang ditagihkan, lalu pengiriman diproses dan bisa kamu lacak dari halaman pengiriman.",
  },
  {
    question: "Siapa yang menangani bea cukai?",
    answer:
      "Saat mengajukan pengiriman, kamu mengisi nilai barang untuk deklarasi bea cukai. Pemeriksaan serta ketentuan bea masuk dan pajak ditangani oleh petugas bea cukai di negara tujuan sesuai aturan yang berlaku.",
  },
];

/** Visible FAQ facts for the Titip Belanja page; the same list feeds the FAQPage JSON-LD. */
export const JAPAN_SHOPPING_FAQS: FaqItem[] = [
  {
    question: "Berapa biaya titip belanja dari Jepang?",
    answer:
      "Biaya jasa titip dihitung dari persentase subtotal barang, ditambah ongkir flat ke Indonesia per pesanan: satu tarif untuk Pulau Jawa dan tarif berbeda untuk luar Jawa. Jasa titip dan ongkir yang berlaku tampil di halaman ini, dan rincian akhirnya dihitung di keranjang.",
  },
  {
    question: "Bagaimana cara titip belanja dari Jepang?",
    answer:
      "Pilih barang di katalog atau ajukan barang lewat link atau foto, lalu bayar di aplikasi. Tim berbelanja langsung di Jepang dan memeriksa barangnya, lalu barang dikirim ke Indonesia dengan nomor resi dan sampai di alamatmu.",
  },
  {
    question: "Siapa yang menangani bea cukai?",
    answer:
      "Jenis dan nilai barang harus sesuai ketentuan bea cukai; barang yang dilarang bea cukai tidak bisa dititip. Pemeriksaan serta bea masuk dan pajak yang mungkin timbul ditangani petugas bea cukai sesuai aturan yang berlaku di Jepang dan Indonesia.",
  },
];

export function japanServiceMetadata(service: { path: string; name: string; description: string }) {
  const title = `${service.name} | Djiwa Travel`;
  return [
    { title },
    { name: "description", content: service.description },
    { property: "og:title", content: title },
    { property: "og:description", content: service.description },
    { property: "og:url", content: SEO_BASE_URL + service.path },
  ];
}

/** Search-facing copy for one brand's catalogue page, derived from the brand so no list drifts. */
export function japanBrandService(brand: { id: ShopperBrandId; name: string }) {
  return {
    path: `${JAPAN_SHOPPING.path}/${brand.id}`,
    name: `Titip Belanja ${brand.name} dari Jepang`,
    description: `Jasa titip ${brand.name} dari Jepang ke Indonesia. Lihat katalog dan harga dalam yen dan rupiah, lalu cek rincian biaya sebelum memesan.`,
  };
}

export const japanBrandMetadata = (brand: { id: ShopperBrandId; name: string }) =>
  japanServiceMetadata(japanBrandService(brand));

export const japanBrandJsonLd = (brand: { id: ShopperBrandId; name: string }) =>
  japanServiceJsonLd(japanBrandService(brand));
