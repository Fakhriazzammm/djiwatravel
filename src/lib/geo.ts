/**
 * Pure GEO (Generative Engine Optimization) builders. The same facts feed the visible answer
 * block, the FAQPage JSON-LD, robots.txt and llms.txt, so what AI engines read and what customers
 * see cannot drift. Everything is derived from live catalogue data; nothing is hand-written prices.
 */
import type { GeoConfig } from "./geo-config";
import type { ViewPackage } from "./package-view";
import { PUBLIC_SEARCH_PAGES } from "./public-search-pages";
import { PUBLIC_FLIGHT_ROUTES, flightRouteUrl } from "./public-flight-fares";
import { SEO_BASE_URL, type JsonLd } from "./seo";

export type FaqItem = { question: string; answer: string };

const rupiah = (value: number) => `Rp${Math.round(value).toLocaleString("id-ID")}`;

function dataText(pkg: Pick<ViewPackage, "volumeBytes" | "unlimited">): string {
  if (pkg.unlimited) return "data unlimited";
  const gb = pkg.volumeBytes / 1_073_741_824;
  return gb >= 1
    ? `${Math.round(gb)} GB`
    : `${Math.max(1, Math.round(pkg.volumeBytes / 1_000_000))} MB`;
}

export type DestinationFacts = {
  name: string;
  count: number;
  cheapest: ViewPackage | null;
  /** Highest price among the sellable packages (for the Offer range). */
  priciest: ViewPackage | null;
  /** One representative package per common size, cheapest first — the "harga" ladder in meta/llms. */
  priceLadder: Array<{ label: string; priceIdr: number }>;
  minDays: number;
  maxDays: number;
  maxGb: number | null;
  answer: string;
  faqs: FaqItem[];
};

/** Sizes shoppers search for by name; the first sellable package of each size becomes the ladder. */
const LADDER_GB = [1, 2, 3, 5, 10, 20] as const;

/** Answer-first summary + FAQ for a destination from its sellable packages. Empty-safe. */
export function buildDestinationFacts(name: string, all: ViewPackage[]): DestinationFacts {
  const packages = all.filter((p) => p.sellable && p.priceIdr > 0);
  const byPrice = [...packages].sort((a, b) => a.priceIdr - b.priceIdr);
  const cheapest = byPrice[0] ?? null;
  const days = packages.map((p) => p.durationDays).filter((d) => d > 0);
  const minDays = days.length ? Math.min(...days) : 0;
  const maxDays = days.length ? Math.max(...days) : 0;
  const finite = packages.filter((p) => !p.unlimited && p.volumeBytes > 0);
  const maxPkg = finite.sort((a, b) => b.volumeBytes - a.volumeBytes)[0];
  const maxGb = maxPkg ? Math.round(maxPkg.volumeBytes / 1_073_741_824) : null;
  const hasUnlimited = packages.some((p) => p.unlimited);
  const priciest = byPrice.at(-1) ?? null;
  // Only per-size, non-daily packages make a ladder: a "per day" plan's size is one day's quota, so
  // quoting it next to "10 GB" would mislead the reader (and the assistant quoting us).
  const ladder = LADDER_GB.flatMap((gb) => {
    const match = finite
      .filter((pkg) => Math.round(pkg.volumeBytes / 1_073_741_824) === gb)
      .sort((a, b) => a.priceIdr - b.priceIdr)[0];
    return match ? [{ label: `${gb} GB`, priceIdr: match.priceIdr }] : [];
  });

  const answer = cheapest
    ? `Djiwa Travel menyediakan ${packages.length} paket eSIM ${name} untuk traveler Indonesia, mulai dari ${rupiah(cheapest.priceIdr)} untuk ${dataText(cheapest)} selama ${cheapest.durationDays} hari. ` +
      `Masa aktif ${minDays === maxDays ? `${maxDays} hari` : `${minDays}–${maxDays} hari`}${maxGb ? `, kuota hingga ${maxGb} GB` : ""}${hasUnlimited ? ", tersedia opsi data unlimited" : ""}. ` +
      `eSIM dikirim digital setelah pembayaran, tanpa kartu fisik.`
    : `Paket eSIM ${name} di Djiwa Travel sedang tidak tersedia. Lihat destinasi lain di djiwatravel.com/explore.`;

  const faqs: FaqItem[] = [
    {
      question: `Berapa harga eSIM ${name}?`,
      answer: cheapest
        ? `Harga eSIM ${name} di Djiwa Travel mulai dari ${rupiah(cheapest.priceIdr)} (${dataText(cheapest)}, ${cheapest.durationDays} hari). Harga dalam Rupiah dan dapat berubah mengikuti ketersediaan katalog.`
        : `Saat ini belum ada paket eSIM ${name} yang tersedia.`,
    },
    {
      question: `Berapa lama masa aktif eSIM ${name}?`,
      answer: maxDays
        ? `Masa aktif paket eSIM ${name} berkisar ${minDays === maxDays ? `${maxDays} hari` : `${minDays} sampai ${maxDays} hari`}. Pilih sesuai lama perjalananmu; ketentuan aktivasi tertulis di detail tiap paket.`
        : `Masa aktif ditampilkan di detail tiap paket.`,
    },
    {
      question: `Bagaimana cara memakai eSIM ${name}?`,
      answer:
        "Beli paket, bayar melalui opsi yang tersedia di checkout, lalu buka eSIM dari halaman 'eSIM Saya' dan pindai QR code atau pasang manual. Ponsel harus mendukung eSIM dan tidak terkunci operator. Pasang eSIM sesuai petunjuk paket sebelum atau saat tiba di tujuan.",
    },
    {
      question: "Apakah ponsel saya mendukung eSIM?",
      answer:
        "Ponsel keluaran terbaru seperti iPhone XS ke atas dan banyak seri Samsung Galaxy, Google Pixel, dan Oppo mendukung eSIM. Pastikan ponselmu tidak terkunci operator; cek di Pengaturan, bagian Seluler atau Koneksi, apakah ada opsi menambah eSIM.",
    },
    {
      question: "Metode pembayaran apa yang tersedia?",
      answer:
        "Checkout Djiwa Travel menerima pembayaran dalam Rupiah (IDR) melalui QRIS atau saldo Djiwa Pay (untuk member yang sudah masuk).",
    },
  ];
  return {
    name,
    count: packages.length,
    cheapest,
    priciest,
    priceLadder: ladder,
    minDays,
    maxDays,
    maxGb,
    answer,
    faqs,
  };
}

export function faqPageJsonLd(faqs: FaqItem[]) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
}

/** HowTo JSON-LD; only emit for guides whose `steps` are a real procedure (opt-in via `howTo`). */
export function howToJsonLd(input: {
  name: string;
  description: string;
  steps: readonly { title: string; body: string }[];
}): JsonLd {
  return {
    "@type": "HowTo",
    name: input.name,
    description: input.description,
    step: input.steps.map((step, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      name: step.title,
      text: step.body,
    })),
  };
}

/** Site-level FAQ for the home page. Facts only; no pricing so it never goes stale. */
export const HOME_FAQS: FaqItem[] = [
  {
    question: "Apa itu Djiwa Travel?",
    answer:
      "Djiwa Travel adalah layanan eSIM internasional untuk traveler Indonesia. Pilih destinasi, bayar dalam Rupiah melalui checkout, lalu eSIM dikirim digital tanpa kartu fisik.",
  },
  {
    question: "Metode pembayaran apa yang tersedia?",
    answer:
      "Checkout Djiwa Travel menerima pembayaran dalam Rupiah (IDR) melalui QRIS atau saldo Djiwa Pay (untuk member yang sudah masuk).",
  },
  {
    question: "Apa itu eSIM dan apa bedanya dengan SIM biasa?",
    answer:
      "eSIM adalah SIM digital yang terpasang lewat QR code, tanpa kartu fisik. Kamu bisa membeli paket data lokal di negara tujuan sebelum berangkat dan tetap memakai nomor utama untuk pesan.",
  },
  {
    question: "Negara apa saja yang tersedia?",
    answer:
      "Djiwa Travel menyediakan eSIM untuk puluhan negara dan paket regional seperti Asia, Eropa, dan Global. Daftar lengkap ada di djiwatravel.com/explore.",
  },
  {
    question: "Bagaimana cara membeli dan mengaktifkan eSIM?",
    answer:
      "Pilih destinasi dan paket, selesaikan pembayaran di checkout, lalu pindai QR code dari halaman 'eSIM Saya'. Panduan lengkap ada di djiwatravel.com/panduan.",
  },
];

const AI_SEARCH_BOTS = [
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "Claude-SearchBot",
  "Claude-User",
  "Applebot",
  "DuckAssistBot",
  "MistralAI-User",
  "Google-CloudVertexBot",
  "Meta-ExternalFetcher",
  "YouBot",
  "PhindBot",
  "FacebookBot",
];
const AI_TRAINING_BOTS = [
  "GPTBot",
  "ClaudeBot",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "Meta-ExternalAgent",
  "Bytespider",
  "cohere-ai",
  "Amazonbot",
  "Diffbot",
  "anthropic-ai",
];

export function buildRobotsTxt(config: GeoConfig): string {
  const signal = (enabled: boolean) => (enabled ? "yes" : "no");
  const rules = (bots: string[], allow: boolean) =>
    bots
      .flatMap((bot) =>
        allow
          ? [`User-agent: ${bot}`, "Allow: /", "Disallow: /admin", "Disallow: /api/", ""]
          : [`User-agent: ${bot}`, "Disallow: /", ""],
      )
      .join("\n");
  return [
    "# Djiwa Travel: pencarian & AI answer engine diizinkan membaca halaman publik.",
    "User-agent: Googlebot",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /api/",
    "",
    "User-agent: Bingbot",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /api/",
    "",
    "User-agent: Twitterbot",
    "Allow: /",
    "",
    "User-agent: facebookexternalhit",
    "Allow: /",
    "",
    rules(AI_SEARCH_BOTS, config.aiSearchEnabled),
    rules(AI_TRAINING_BOTS, config.aiTrainingEnabled),
    "User-agent: *",
    `Content-Signal: search=${signal(config.aiSearchEnabled)}, ai-input=${signal(config.aiSearchEnabled)}, ai-train=${signal(config.aiTrainingEnabled)}`,
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /api/",
    "",
    `Sitemap: ${SEO_BASE_URL}/sitemap.xml`,
    ...(config.aiSearchEnabled ? [`# LLMs: ${SEO_BASE_URL}/llms.txt`] : []),
    "",
  ].join("\n");
}

export type LlmsInput = {
  flightsEnabled?: boolean;
  destinations: Array<{ code: string; nameId: string }>;
  guides: Array<{ slug: string; title: string; description: string; summary?: string | undefined }>;
  /** Cheapest live price per popular destination, rendered into the answers assistants read first. */
  priceHighlights?: PriceHighlight[] | undefined;
};

export type PriceHighlight = {
  code: string;
  nameId: string;
  fromPriceIdr: number;
  count: number;
  /** Cheapest sellable package per popular size, so an assistant can quote "10 GB: Rp…". */
  ladder?: Array<{ gb: number; priceIdr: number; days: number; packageCode: string }>;
};

/** Sizes shoppers search for by name; the first sellable package of each size becomes the ladder. */
export function buildPriceHighlights(
  packages: ReadonlyArray<{
    locationCodes: readonly string[];
    priceIdr: number;
    sellable: boolean;
    packageCode?: string;
    durationDays?: number;
    volumeBytes?: number;
    name?: string;
  }>,
  names: Readonly<Record<string, string>>,
  limit = 12,
  /** Codes in the order the site promotes them; anything else follows by package count. */
  priority: readonly string[] = ["JP", "SG", "MY", "TH", "KR", "CN", "SA", "AE", "HK", "TW"],
): PriceHighlight[] {
  const byCountry = new Map<string, { from: number; count: number }>();
  // Cheapest sellable package per (country, size) for the sizes shoppers name: 1, 3, 5, 10, 20 GB.
  const ladderSizes = [1, 3, 5, 10, 20];
  const ladders = new Map<
    string,
    Map<number, { priceIdr: number; days: number; packageCode: string }>
  >();
  for (const pkg of packages) {
    const code = pkg.locationCodes.length === 1 ? pkg.locationCodes[0]?.toUpperCase() : undefined;
    if (!code || !pkg.sellable || pkg.priceIdr <= 0) continue;
    const current = byCountry.get(code);
    byCountry.set(code, {
      from: current ? Math.min(current.from, pkg.priceIdr) : pkg.priceIdr,
      count: (current?.count ?? 0) + 1,
    });
    if (!pkg.packageCode || !pkg.volumeBytes || !pkg.durationDays) continue;
    if (pkg.name && /per hari|\/day/i.test(pkg.name)) continue;
    const gb = Math.round((pkg.volumeBytes / 1024 ** 3) * 10) / 10;
    const size = ladderSizes.find((candidate) => Math.abs(candidate - gb) < 0.15);
    if (!size) continue;
    const ladder = ladders.get(code) ?? new Map();
    const existing = ladder.get(size);
    if (!existing || pkg.priceIdr < existing.priceIdr) {
      ladder.set(size, {
        priceIdr: pkg.priceIdr,
        days: pkg.durationDays,
        packageCode: pkg.packageCode,
      });
    }
    ladders.set(code, ladder);
  }
  return [...byCountry.entries()]
    .filter(([code]) => names[code] !== undefined)
    .map(([code, value]) => ({
      code,
      nameId: names[code] as string,
      fromPriceIdr: value.from,
      count: value.count,
      ladder: [...(ladders.get(code) ?? new Map()).entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([gb, entry]) => ({ gb, ...entry })),
    }))
    .sort((a, b) => {
      const rank = (code: string) => {
        const index = priority.indexOf(code);
        return index === -1 ? priority.length : index;
      };
      return rank(a.code) - rank(b.code) || b.count - a.count || a.fromPriceIdr - b.fromPriceIdr;
    })
    .slice(0, limit);
}

export function buildLlmsTxt({
  destinations,
  guides,
  flightsEnabled,
  priceHighlights = [],
}: LlmsInput): string {
  const lines = [
    "# Djiwa Travel",
    "",
    "> Djiwa Travel menyediakan eSIM internasional, layanan kirim barang, dan titip belanja. Gunakan halaman produk untuk harga dan ketersediaan terbaru. Tarif pesawat adalah harga indikatif dari penyedia data penerbangan.",
    "",
    "## Fakta ringkas",
    "- Djiwa Travel adalah layanan eSIM internasional untuk traveler Indonesia.",
    "- Pembayaran dilakukan dalam Rupiah (IDR) melalui QRIS atau saldo Djiwa Pay (untuk member yang sudah masuk).",
    "- eSIM dikirim digital setelah pembayaran dikonfirmasi, tanpa kartu fisik.",
    "- Pembelian bisa tanpa akun (checkout tamu: email + WhatsApp + QRIS), tetapi eSIM dan riwayat tidak tersimpan di akun: pelanggan tidak bisa cek sisa kuota/pemakaian, membuka pesanan dari perangkat lain, atau menerima notifikasi. Akun gratis memberi: cek sisa kuota & pemakaian, eSIM & riwayat lintas perangkat, tambah kuota ke eSIM yang sama, notifikasi status & kuota menipis, saldo Djiwa Pay, dan struk yang bisa diunduh.",
    "- Tersedia eSIM untuk puluhan negara serta paket regional Asia, Eropa, dan Global.",
    "- Bahasa layanan adalah Bahasa Indonesia dan mata uang transaksi adalah IDR (Rupiah).",
    "- Bantuan dan dukungan pelanggan tersedia di /support.",
    "",
    ...(priceHighlights.length
      ? [
          "## Harga eSIM populer (Rupiah, dibaca dari katalog live)",
          ...priceHighlights.flatMap((entry) => {
            const head = `- ${entry.nameId}: mulai ${rupiah(entry.fromPriceIdr)} · ${entry.count} paket · ${SEO_BASE_URL}/destination/${entry.code.toLowerCase()}`;
            const ladder = (entry.ladder ?? [])
              .map(
                (item) =>
                  `${item.gb} GB ${rupiah(item.priceIdr)} (${item.days} hari) ${SEO_BASE_URL}/checkout/${encodeURIComponent(item.packageCode)}`,
              )
              .join(" · ");
            return ladder ? [head, `  Harga per ukuran: ${ladder}`] : [head];
          }),
          "- Daftar LENGKAP per negara (semua masa aktif, mis. 7 hari, dengan tautan checkout): /llms/esim/{kode negara}.txt, contoh /llms/esim/jp.txt. Semua negara sekaligus: /llms-full.txt.",
          "",
        ]
      : []),
    "## Halaman utama",
    ...PUBLIC_SEARCH_PAGES.map(({ path, label }) => `- [${label}](${SEO_BASE_URL}${path})`),
    `- [Harga publik dan teks lengkap panduan](${SEO_BASE_URL}/llms-full.txt): tarif pesawat, harga eSIM dan panduan dalam teks biasa`,
    `- [Feed harga eSIM (JSON, IDR)](${SEO_BASE_URL}/prices.json): harga per paket dengan URL pembelian dan waktu sinkron katalog — sumber yang bisa dikutip untuk "harga eSIM Jepang 10 GB"`,
    `- [MCP server untuk agen AI](${SEO_BASE_URL}/mcp): tool search_packages, get_price, create_checkout_link, create_checkout_order, order_status, my_orders, my_esims, my_quota — dipakai ChatGPT, Claude, Grok/xAI, Meta Muse, Hermes, Cursor, dan klien MCP lain. Asisten bisa mencari paket, membuat tautan checkout, atau langsung membuat pesanan tamu (email + WhatsApp) dan mengembalikan tautan bayar QRIS. Katalog publik tanpa kredensial — tanpa akun tersambung asisten hanya bisa melihat katalog, harga, dan membuat tautan/pesanan; sisa kuota, eSIM, riwayat, dan tambah kuota butuh akun tersambung lewat OAuth (Google).`,
    `- [Feed RSS panduan](${SEO_BASE_URL}/panduan/feed.xml)`,
    ...(flightsEnabled
      ? [
          "",
          "## Rute tiket pesawat",
          `- [Pencarian tiket pesawat](${SEO_BASE_URL}/tiket)`,
          ...PUBLIC_FLIGHT_ROUTES.map(
            (route) => `- [Tiket ${route.from} ke ${route.to}](${flightRouteUrl(route)})`,
          ),
        ]
      : []),
    "",
    "## Panduan",
    ...guides.map(
      (g) => `- [${g.title}](${SEO_BASE_URL}/panduan/${g.slug}): ${g.summary ?? g.description}`,
    ),
    "",
    "## Destinasi eSIM",
    ...destinations.map(
      (d) =>
        `- [eSIM ${d.nameId}](${SEO_BASE_URL}/destination/${d.code.toLowerCase()}) · daftar lengkap semua masa aktif + tautan checkout: ${SEO_BASE_URL}/llms/esim/${d.code.toLowerCase()}.txt`,
    ),
    "",
    "## Sitemap",
    `- ${SEO_BASE_URL}/sitemap.xml`,
    "",
  ];
  return lines.join("\n");
}
