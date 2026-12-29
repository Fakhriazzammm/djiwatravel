import type { FaqItem } from "@/lib/geo";
import { packageDataLabel } from "@/lib/package-copy";
import type { ViewPackage } from "@/lib/package-view";

/**
 * Server-rendered plain-text answer + FAQ. AI answer engines quote passages, not interactive UI,
 * so the same facts that feed the FAQPage JSON-LD are also visible, crawlable text for customers.
 */
export function GeoAnswer({
  heading,
  answer,
  faqs,
  updatedLabel,
}: {
  heading: string;
  answer?: string | undefined;
  faqs: FaqItem[];
  updatedLabel?: string | undefined;
}) {
  return (
    <section className="mt-4 space-y-3 pb-6" aria-labelledby="geo-answer-heading">
      <h2 id="geo-answer-heading" className="text-lg font-bold">
        {heading}
      </h2>
      {answer ? (
        <p data-speakable className="text-sm leading-relaxed text-muted-foreground">
          {answer}
        </p>
      ) : null}
      <div className="divide-y divide-border rounded-2xl border border-border/70 bg-surface">
        {faqs.map((faq) => (
          <details key={faq.question} className="group px-4 py-3">
            <summary className="cursor-pointer list-none text-sm font-semibold">
              {faq.question}
            </summary>
            <p data-speakable className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {faq.answer}
            </p>
          </details>
        ))}
      </div>
      {updatedLabel ? <p className="text-xs text-muted-foreground">{updatedLabel}</p> : null}
    </section>
  );
}

/**
 * Server-rendered index of every buyable package, grouped by validity, with plain checkout links.
 * The interactive plan list is client UI; answer engines and crawlers need this text to quote
 * "eSIM Jepang aktif 7 hari" and hand the shopper a checkout link.
 */
export function GeoPlanIndex({ heading, packages }: { heading: string; packages: ViewPackage[] }) {
  const buyable = packages.filter((pkg) => pkg.sellable);
  if (buyable.length === 0) return null;
  const days = [...new Set(buyable.map((pkg) => pkg.durationDays))].sort((a, b) => a - b);
  return (
    <section className="mt-4 space-y-2" aria-labelledby="geo-plan-index-heading">
      <h2 id="geo-plan-index-heading" className="text-lg font-bold">
        {heading}
      </h2>
      {days.map((day) => (
        <div key={day}>
          <h3 className="text-sm font-semibold">Aktif {day} hari</h3>
          <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
            {buyable
              .filter((pkg) => pkg.durationDays === day)
              .sort((a, b) => a.priceIdr - b.priceIdr)
              .map((pkg) => (
                <li key={pkg.packageCode}>
                  <a
                    href={`/checkout/${encodeURIComponent(pkg.packageCode)}`}
                    className="underline"
                  >
                    {pkg.name}
                  </a>{" "}
                  · {packageDataLabel(pkg)} · {day} hari · Rp{pkg.priceIdr.toLocaleString("id-ID")}
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
