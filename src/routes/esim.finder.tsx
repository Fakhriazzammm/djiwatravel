import { createFileRoute } from "@tanstack/react-router";
import { EsimCatalog } from "@/components/esim-catalog";
import { GeoAnswer } from "@/components/geo-answer";
import { GuideLinks, guideLinksForSlugs } from "@/components/guide-links";
import { BackBar, Page } from "@/components/shell";
import { getBundleGroups, getListableDestinations } from "@/lib/destination-availability.fn";
import { exploreAvailability, exploreErrorState } from "@/lib/explore-availability";
import { faqPageJsonLd, type FaqItem } from "@/lib/geo";
import { jsonLdScript } from "@/lib/seo";

export const FINDER_GUIDE_SLUGS = [
  "apa-itu-esim-panduan-lengkap-traveler",
  "cara-cek-hp-kompatibel-esim",
  "cara-memasang-esim-sebelum-berangkat",
  "esim-tidak-ada-sinyal-cara-mengatasi",
  "cara-isi-ulang-dan-perpanjang-esim",
] as const;

/** Facts already shown on /esim/finder: the destination search, the package list, and the multi-country bundles. */
export const FINDER_FAQS: FaqItem[] = [
  {
    question: "Apa fungsi halaman eSIM Finder?",
    answer:
      "eSIM Finder membantu kamu memilih tujuan perjalanan. Setelah destinasi dipilih, semua paket eSIM yang tersedia untuk tujuan itu ditampilkan agar bisa kamu bandingkan.",
  },
  {
    question: "Bagaimana cara memilih destinasi di eSIM Finder?",
    answer:
      "Ketik nama negara atau kawasan pada kolom pencarian, lalu pilih destinasi yang muncul untuk melihat paket eSIM-nya. Kamu juga bisa menelusuri daftar destinasi yang tersedia.",
  },
  {
    question: "Apakah tersedia paket eSIM untuk beberapa negara sekaligus?",
    answer:
      "Ya, saat tersedia, bagian “Satu eSIM, banyak negara” menampilkan paket regional atau multi-negara yang mencakup beberapa negara dalam satu eSIM.",
  },
  {
    question: "Bagaimana saya memilih paket eSIM yang sesuai perjalanan?",
    answer:
      "Setiap paket menampilkan kuota dan masa aktif. Sesuaikan pilihan dengan lama perjalanan dan kebutuhan datamu, lalu lanjutkan ke pembelian dari halaman destinasi.",
  },
];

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
    scripts: [
      jsonLdScript({
        "@context": "https://schema.org",
        "@type": "WebPage",
        url: "https://djiwatravel.com/esim/finder",
        name: "Pilih destinasi eSIM — Djiwa Travel",
        inLanguage: "id-ID",
        speakable: { "@type": "SpeakableSpecification", cssSelector: ["h1", "[data-speakable]"] },
      }),
      jsonLdScript({ "@context": "https://schema.org", ...faqPageJsonLd(FINDER_FAQS) }),
    ],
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
        <GeoAnswer heading="Pertanyaan umum eSIM Finder" faqs={FINDER_FAQS} />
        <GuideLinks heading="Panduan eSIM" guides={guideLinksForSlugs(FINDER_GUIDE_SLUGS)} />
      </Page>
    </>
  );
}
