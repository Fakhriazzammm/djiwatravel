import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { BackBar, Page, SectionTitle } from "@/components/shell";
import { formatTravelGuideDate, getTravelGuide } from "@/lib/travel-guides";
import { faqPageJsonLd, howToJsonLd } from "@/lib/geo";
import { DEFAULT_OG_IMAGE, pageTitle } from "@/lib/seo";
import { GuideShareActions } from "@/components/guide-share-actions";

const BASE_URL = "https://djiwatravel.com";

export const Route = createFileRoute("/panduan/$slug")({
  loader: ({ params }) => {
    const guide = getTravelGuide(params.slug);
    if (!guide) throw notFound();
    return guide;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ name: "robots", content: "noindex" }] };
    const url = `${BASE_URL}/panduan/${loaderData.slug}`;
    const wordCount = [...loaderData.paragraphs, ...loaderData.steps.map((s) => s.body)]
      .join(" ")
      .split(/\s+/).length;
    // Strip the call-to-action wording so the Place name is the destination itself,
    // e.g. "Lihat paket eSIM Jepang" -> "Jepang".
    const relatedPlaces = loaderData.relatedDestinations
      .map((destination) => ({
        "@type": "Place" as const,
        name: destination.label
          .replace(
            /^(?:Lihat paket eSIM|Lihat paket|Lihat|Paket eSIM|Paket|Bandingkan paket|Bandingkan)\s*/i,
            "",
          )
          .trim(),
      }))
      .filter((place) => place.name.length > 0);
    const articleSchema = {
      "@context": "https://schema.org",
      "@type": "Article",
      "@id": url + "#article",
      headline: loaderData.title,
      description: loaderData.description,
      ...(loaderData.summary ? { abstract: loaderData.summary } : {}),
      image: loaderData.image ? `${BASE_URL}${loaderData.image}` : undefined,
      datePublished: loaderData.publishedAt,
      dateModified: loaderData.updatedAt,
      inLanguage: "id-ID",
      wordCount,
      isAccessibleForFree: true,
      articleSection: loaderData.eyebrow,
      ...(relatedPlaces.length ? { about: relatedPlaces } : {}),
      ...(loaderData.keywords?.length ? { keywords: loaderData.keywords.join(", ") } : {}),
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      isPartOf: { "@type": "CollectionPage", name: "Panduan Travel", url: `${BASE_URL}/panduan` },
      speakable: { "@type": "SpeakableSpecification", cssSelector: ["h1", "[data-speakable]"] },
      ...(loaderData.sources?.length
        ? {
            citation: loaderData.sources.map((source) => ({
              "@type": "CreativeWork",
              name: source.label,
              url: source.url,
            })),
          }
        : {}),
      author: { "@type": "Organization", name: "Tim Djiwa Travel", url: BASE_URL },
      publisher: {
        "@type": "Organization",
        "@id": "https://djiwatravel.com/#organization",
        name: "Djiwa Travel",
        url: BASE_URL,
        logo: { "@type": "ImageObject", url: `${BASE_URL}/icon-512.png` },
      },
    };
    const faqSchema = loaderData.faqs?.length
      ? { "@context": "https://schema.org", ...faqPageJsonLd([...loaderData.faqs]) }
      : null;
    const howToSchema =
      loaderData.howTo === true && loaderData.steps.length >= 3
        ? {
            "@context": "https://schema.org",
            ...howToJsonLd({
              name: loaderData.heading,
              description: loaderData.description,
              steps: loaderData.steps,
            }),
          }
        : null;
    const breadcrumbSchema = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Beranda", item: BASE_URL },
        { "@type": "ListItem", position: 2, name: "Panduan Travel", item: `${BASE_URL}/panduan` },
        { "@type": "ListItem", position: 3, name: loaderData.title, item: url },
      ],
    };
    return {
      meta: [
        { title: pageTitle(loaderData.title) },
        { name: "description", content: loaderData.description },
        { property: "og:title", content: loaderData.title },
        { property: "og:description", content: loaderData.description },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { property: "og:locale", content: "id_ID" },
        {
          property: "og:image",
          content: loaderData.image ? `${BASE_URL}${loaderData.image}` : DEFAULT_OG_IMAGE,
        },
        { property: "article:published_time", content: loaderData.publishedAt },
        { property: "article:modified_time", content: loaderData.updatedAt },
        { property: "article:section", content: loaderData.eyebrow },
        { name: "robots", content: "index, follow, max-snippet:-1, max-image-preview:large" },
        { name: "twitter:card", content: "summary_large_image" },
        {
          name: "twitter:image",
          content: loaderData.image ? `${BASE_URL}${loaderData.image}` : DEFAULT_OG_IMAGE,
        },
        {
          property: "og:image:alt",
          content: loaderData.imageAlt ?? loaderData.title,
        },
        {
          name: "twitter:image:alt",
          content: loaderData.imageAlt ?? loaderData.title,
        },
      ],
      links: [
        { rel: "canonical", href: url },
        {
          rel: "alternate",
          type: "application/rss+xml",
          title: "Panduan Djiwa Travel",
          href: `${BASE_URL}/panduan/feed.xml`,
        },
      ],
      scripts: [
        { type: "application/ld+json", children: JSON.stringify(articleSchema) },
        { type: "application/ld+json", children: JSON.stringify(breadcrumbSchema) },
        ...(faqSchema
          ? [{ type: "application/ld+json", children: JSON.stringify(faqSchema) }]
          : []),
        ...(howToSchema
          ? [{ type: "application/ld+json", children: JSON.stringify(howToSchema) }]
          : []),
      ],
    };
  },
  component: TravelGuideDetail,
});

function TravelGuideDetail() {
  const guide = Route.useLoaderData();
  return (
    <Page>
      <BackBar title="Panduan Travel" />
      <article>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-red">
          {guide.eyebrow}
        </p>
        <h1 className="text-[22px] font-bold leading-tight tracking-tight mt-2">{guide.heading}</h1>
        <p className="mt-3 text-[15px] leading-7 text-muted-foreground">{guide.description}</p>
        {guide.image && (
          <figure className="mt-4 overflow-hidden rounded-2xl bg-secondary">
            <img
              src={guide.image}
              alt={guide.imageAlt ?? "Ilustrasi panduan perjalanan Djiwa Travel"}
              width={1200}
              height={800}
              fetchPriority="high"
              className="aspect-[3/2] w-full object-cover"
            />
          </figure>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          <time dateTime={guide.publishedAt}>
            Terbit {formatTravelGuideDate(guide.publishedAt)}
          </time>
          {guide.updatedAt !== guide.publishedAt && (
            <> · Diperbarui {formatTravelGuideDate(guide.updatedAt)}</>
          )}
          {` · ${guide.readTime}`}
        </p>
        <GuideShareActions title={guide.title} url={`${BASE_URL}/panduan/${guide.slug}`} />
        {guide.summary && (
          <section
            className="mt-4 rounded-2xl bg-secondary p-4"
            aria-labelledby="guide-summary-title"
          >
            <h2 id="guide-summary-title" className="text-sm font-bold">
              Jawaban singkat
            </h2>
            <p data-speakable className="mt-1 text-[15px] leading-7">
              {guide.summary}
            </p>
          </section>
        )}
        {guide.relatedDestinations[0] && (
          <Link
            to="/destination/$code"
            params={{ code: guide.relatedDestinations[0].code }}
            className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-brand-red px-4 py-3 text-white"
          >
            <span className="text-sm font-semibold leading-snug">
              Perlu internet saat di sana? {guide.relatedDestinations[0].label}
            </span>
            <span className="shrink-0 text-xs font-bold">Pilih paket ›</span>
          </Link>
        )}
        <div className="mt-4 space-y-3 text-[15px] leading-7 text-foreground">
          {guide.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        {guide.sources && guide.sources.length > 0 && (
          <section className="mt-4" aria-labelledby="guide-sources-title">
            <SectionTitle>Sumber resmi</SectionTitle>
            <ul className="mt-3 list-inside list-disc space-y-2 text-sm leading-6 text-muted-foreground">
              {guide.sources.map((source) => (
                <li key={source.url}>
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-foreground underline underline-offset-4"
                  >
                    {source.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="mt-4" aria-labelledby="guide-steps-title">
          <SectionTitle>Yang perlu disiapkan</SectionTitle>
          <ol className="divide-y divide-border overflow-hidden rounded-2xl bg-surface">
            {guide.steps.map((step, index) => (
              <li key={step.title} className="p-4">
                <h2 className="font-bold">
                  <span className="mr-2 text-brand-red">{index + 1}.</span>
                  {step.title}
                </h2>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>
        {guide.faqs && guide.faqs.length > 0 && (
          <section className="mt-4" aria-labelledby="guide-faq-title">
            <SectionTitle>Pertanyaan yang sering diajukan</SectionTitle>
            <div className="divide-y divide-border overflow-hidden rounded-2xl bg-surface">
              {guide.faqs.map((faq) => (
                <div key={faq.question} className="p-4">
                  <h3 className="font-bold">{faq.question}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{faq.answer}</p>
                </div>
              ))}
            </div>
          </section>
        )}
        <section className="mt-4" aria-labelledby="related-destinations-title">
          <SectionTitle>Tujuan terkait</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {guide.relatedDestinations.map((destination) => (
              <Link
                key={destination.code}
                to="/destination/$code"
                params={{ code: destination.code }}
                className="rounded-xl bg-secondary px-3.5 py-2.5 text-sm font-semibold"
              >
                {destination.label}
              </Link>
            ))}
          </div>
        </section>
        {guide.relatedLinks && guide.relatedLinks.length > 0 && (
          <section className="mt-4" aria-labelledby="related-links-title">
            <SectionTitle>Baca dan coba juga</SectionTitle>
            <div className="flex flex-wrap gap-2">
              {guide.relatedLinks.map((link) =>
                "guide" in link ? (
                  <Link
                    key={link.guide}
                    to="/panduan/$slug"
                    params={{ slug: link.guide }}
                    className="rounded-xl bg-secondary px-3.5 py-2.5 text-sm font-semibold"
                  >
                    {link.label}
                  </Link>
                ) : "template" in link ? (
                  <Link
                    key={link.template}
                    to="/template/$slug"
                    params={{ slug: link.template }}
                    className="rounded-xl bg-brand-red px-3.5 py-2.5 text-sm font-semibold text-white"
                  >
                    {link.label}
                  </Link>
                ) : (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="rounded-xl bg-secondary px-3.5 py-2.5 text-sm font-semibold"
                  >
                    {link.label}
                  </Link>
                ),
              )}
            </div>
          </section>
        )}
        <section className="mt-4 rounded-2xl bg-primary p-4 text-primary-foreground">
          <h2 className="text-lg font-bold">Siap tetap terhubung?</h2>
          <p className="mt-2 text-sm leading-6 text-primary-foreground/85">
            Pilih tujuanmu dan siapkan eSIM sebelum berangkat.
          </p>
          <Link
            to="/explore"
            className="mt-4 inline-flex rounded-xl bg-background px-4 py-2.5 text-sm font-bold text-foreground"
          >
            Lihat semua destinasi
          </Link>
        </section>
      </article>
    </Page>
  );
}
