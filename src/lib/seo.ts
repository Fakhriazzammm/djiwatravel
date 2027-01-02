import { SUPPORT_WHATSAPP_URL } from "@/lib/support-contact";

export const SEO_BASE_URL = "https://djiwatravel.com";

/** Social share image for pages without their own artwork (1200x630). */
export const DEFAULT_OG_IMAGE = `${SEO_BASE_URL}/og/default.png`;

/** Appends the brand only while the title still fits a search result (about 60 characters). */
export function pageTitle(title: string): string {
  const branded = `${title} | Djiwa Travel`;
  return branded.length <= 60 ? branded : title;
}

export type JsonLd = Record<string, unknown>;

export function jsonLdScript(value: JsonLd | JsonLd[]) {
  return {
    type: "application/ld+json" as const,
    children: JSON.stringify(value),
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; url: string }>): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function productJsonLd(input: {
  name: string;
  description: string;
  sku: string;
  url: string;
  priceIdr: number;
  available?: boolean;
  image?: string;
  /** Use only when the merchant actually guarantees an expiry date. */
  priceValidUntil?: string;
  durationDays?: number;
  dataLabel?: string;
  coverage?: string;
}): JsonLd {
  const props = [
    input.dataLabel && { "@type": "PropertyValue", name: "Kuota data", value: input.dataLabel },
    input.durationDays && {
      "@type": "PropertyValue",
      name: "Masa aktif",
      value: `${input.durationDays} hari`,
    },
    input.coverage && { "@type": "PropertyValue", name: "Cakupan", value: input.coverage },
  ].filter(Boolean);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    description: input.description,
    sku: input.sku,
    category: "eSIM",
    inLanguage: "id-ID",
    ...(input.image ? { image: input.image } : {}),
    brand: { "@type": "Brand", name: "Djiwa Travel" },
    ...(props.length ? { additionalProperty: props } : {}),
    offers: {
      "@type": "Offer",
      url: input.url,
      priceCurrency: "IDR",
      price: input.priceIdr,
      ...(input.priceValidUntil ? { priceValidUntil: input.priceValidUntil } : {}),
      itemCondition: "https://schema.org/NewCondition",
      availability:
        input.available === false ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      seller: { "@type": "Organization", name: "Djiwa Travel", url: `${SEO_BASE_URL}/` },
      // eSIM is delivered digitally (QR/activation link), so shipping is free and has no transit.
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingRate: { "@type": "MonetaryAmount", value: 0, currency: "IDR" },
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "ID" },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
          transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
        },
      },
    },
  };
}

export function organizationJsonLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SEO_BASE_URL}/#organization`,
    name: "Djiwa Travel",
    alternateName: ["Djiwa", "DjiwaTravel", "djiwatravel.com"],
    url: `${SEO_BASE_URL}/`,
    logo: { "@type": "ImageObject", url: `${SEO_BASE_URL}/icon-512.png` },
    description:
      "Layanan eSIM internasional untuk traveler Indonesia: bayar Rupiah lewat QRIS atau virtual account, eSIM dikirim digital.",
    areaServed: "ID",
    // The site serves Indonesian pages only (no /en locale or hreflang alternates).
    knowsLanguage: ["id"],
    // Official Instagram profile and support email supplied by the owner (2026-12-24).
    sameAs: ["https://www.instagram.com/djiwa.travel"],
    email: "support@mail.djiwatravel.com",
    // Two verified public contact channels: the WhatsApp support line and support email.
    // No address/foundingDate (no data for them).
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        url: SUPPORT_WHATSAPP_URL,
        availableLanguage: ["id"],
        areaServed: "ID",
      },
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        email: "support@mail.djiwatravel.com",
        availableLanguage: ["id"],
        areaServed: "ID",
      },
    ],
    knowsAbout: [
      "eSIM",
      "eSIM traveling",
      "paket data roaming internasional",
      "itinerary perjalanan",
      "template itinerary",
      "titip belanja luar negeri",
      "transportasi bandara",
      "travel",
    ],
  };
}

export function websiteJsonLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Djiwa Travel",
    alternateName: ["Djiwa", "djiwatravel.com"],
    url: `${SEO_BASE_URL}/`,
    inLanguage: "id-ID",
  };
}
