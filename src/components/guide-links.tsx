import { Link } from "@tanstack/react-router";
import { travelGuides } from "@/lib/travel-guides";

export type GuideLinksItem = {
  slug: string;
  title: string;
  description: string;
};

/**
 * Resolves known guide slugs into the display fields `GuideLinks` needs.
 * Unknown slugs drop out, so a renamed guide never renders a broken link.
 */
export function guideLinksForSlugs(slugs: readonly string[]): GuideLinksItem[] {
  return slugs
    .map((slug) => travelGuides.find((guide) => guide.slug === slug))
    .filter((guide): guide is (typeof travelGuides)[number] => guide !== undefined)
    .map(({ slug, title, description }) => ({ slug, title, description }));
}

/** Compact internal-linking block: guide links (title + one-line description) plus the guide index. */
export function GuideLinks({
  heading,
  guides,
}: {
  /** Optional section heading; rendered only when at least one guide is listed. */
  heading?: string;
  guides: readonly GuideLinksItem[];
}) {
  return (
    <section className="mt-3" aria-label={heading ?? "Panduan Travel"}>
      {heading && guides.length > 0 ? (
        <h2 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {heading}
        </h2>
      ) : null}
      {guides.length > 0 ? (
        <ul className="mt-1.5 divide-y divide-border/70 overflow-hidden rounded-xl bg-surface">
          {guides.map((guide) => (
            <li key={guide.slug}>
              <Link
                to="/panduan/$slug"
                params={{ slug: guide.slug }}
                className="tap block px-3 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <span className="block text-sm font-semibold leading-snug">{guide.title}</span>
                <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-muted-foreground">
                  {guide.description}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <Link
        to="/panduan"
        className="tap mt-1.5 inline-flex min-h-10 items-center text-xs font-semibold text-brand-red"
      >
        Semua panduan ›
      </Link>
    </section>
  );
}
