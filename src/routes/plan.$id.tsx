import { isDailyPlanName, validityLabelFor } from "@/lib/package-view";
import {
  DAILY_PLAN_FUNDED_DAYS,
  dailyPlanOfferNote,
  dailyPlanShortLabel,
} from "@/lib/daily-plan-cap";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Page, BackBar } from "@/components/shell";
import { getDest } from "@/lib/catalog";
import {
  packageCoverageLabel,
  packageDataLabel,
  packageDestinationLabel,
} from "@/lib/package-copy";
import {
  breadcrumbJsonLd,
  jsonLdScript,
  productJsonLd,
  SEO_BASE_URL,
  DEFAULT_OG_IMAGE,
  pageTitle,
} from "@/lib/seo";
import { destinationOgImage } from "@/lib/destination-artwork";
import { loadCheckout } from "@/lib/checkout-load.fn";

export const Route = createFileRoute("/plan/$id")({
  loader: async ({ params }) => {
    const checkout = await loadCheckout({ data: params.id }).catch(() => null);
    if (!checkout) throw notFound();
    const plan = checkout.pkg;
    const destination =
      plan.locationCodes.map((code) => getDest(code)).find(Boolean) ?? getDest("ASIA");
    if (!destination) throw notFound();
    return { plan, destination, priceCurrent: checkout.priceCurrent && plan.priceIdr > 0 };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ name: "robots", content: "noindex" }] };
    const { plan, destination, priceCurrent } = loaderData;
    const id = encodeURIComponent(plan.packageCode);
    const url = `${SEO_BASE_URL}/plan/${id}`;
    const planName = packageDestinationLabel(plan) ?? plan.name;
    // A "per day" plan must not be titled "Aktif 365 Hari": that is what search results and share
    // previews promise, and it reads as a year of daily data.
    const validityTitle = isDailyPlanName(plan.name)
      ? `Kuota Harian · ${DAILY_PLAN_FUNDED_DAYS} Hari`
      : plan.durationDays >= 180
        ? `Aktif ${plan.durationDays} Hari`
        : `${plan.durationDays} Hari`;
    const title = pageTitle(`eSIM ${planName} ${packageDataLabel(plan)}, ${validityTitle}`);
    const coverage = packageCoverageLabel(plan);
    const description = isDailyPlanName(plan.name)
      ? `eSIM ${planName}: ${dailyPlanShortLabel(plan.volumeBytes)}, dibiayai untuk ${DAILY_PLAN_FUNDED_DAYS} hari masa pakai saja. Kuota diisi ulang tiap hari, koneksi dihentikan otomatis setelah ${DAILY_PLAN_FUNDED_DAYS} hari — bukan paket setahun${coverage !== planName ? `, cakupan ${coverage}` : ""}.${plan.sellable && priceCurrent ? ` Harga ${rupiah(plan.priceIdr)}.` : ""} Tanpa SIM fisik, pasang lewat checkout Djiwa Travel.`
      : `eSIM ${planName}: ${packageDataLabel(plan)} selama ${plan.durationDays} hari${plan.durationDays >= 180 ? " (bonus masa aktif panjang, kuota tidak cepat hangus)" : ""}${coverage !== planName ? `, cakupan ${coverage}` : ""}.${plan.sellable && priceCurrent ? ` Harga ${rupiah(plan.priceIdr)}.` : ""} Tanpa SIM fisik, pasang lewat checkout Djiwa Travel.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "product" },
        { property: "og:url", content: url },
        { property: "og:image", content: DEFAULT_OG_IMAGE },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: DEFAULT_OG_IMAGE },
        ...(!plan.sellable ? [{ name: "robots", content: "noindex, nofollow" }] : []),
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        ...(priceCurrent
          ? [
              jsonLdScript(
                productJsonLd({
                  name: planName,
                  description,
                  sku: plan.packageCode,
                  url,
                  priceIdr: plan.priceIdr,
                  available: plan.sellable,
                  image: destinationOgImage(destination.code, SEO_BASE_URL),
                  durationDays: plan.durationDays,
                  dataLabel: packageDataLabel(plan),
                  coverage: packageCoverageLabel(plan),
                }),
              ),
            ]
          : []),
        jsonLdScript(
          breadcrumbJsonLd([
            { name: "Beranda", url: `${SEO_BASE_URL}/` },
            { name: "Explore", url: `${SEO_BASE_URL}/explore` },
            {
              name: destination.nameId,
              url: `${SEO_BASE_URL}/destination/${destination.code.toLowerCase()}`,
            },
            { name: planName, url },
          ]),
        ),
      ],
    };
  },
  component: Plan,
});

function rupiah(value: number) {
  return `Rp${value.toLocaleString("id-ID")}`;
}

function Plan() {
  const { plan, destination, priceCurrent } = Route.useLoaderData();
  return (
    <Page>
      <BackBar title={`${destination.flag} ${destination.nameId}`} />
      <article>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-red">Paket eSIM</p>
        <h1 className="text-[22px] font-bold leading-tight tracking-tight mt-2">
          {packageDestinationLabel(plan)}
        </h1>
        <p className="mt-3 text-[15px] leading-7 text-muted-foreground">
          {isDailyPlanName(plan.name)
            ? `Paket eSIM untuk ${packageCoverageLabel(plan)} dengan ${dailyPlanShortLabel(plan.volumeBytes)}.`
            : `Paket eSIM untuk ${packageCoverageLabel(plan)} dengan masa aktif ${plan.durationDays} hari${
                plan.durationDays >= 180 ? " (bonus dari Djiwa)" : ""
              }.`}
        </p>
        {isDailyPlanName(plan.name) && (
          <p className="mt-2 rounded-xl bg-brand-red-soft px-3 py-2 text-[12.5px] font-semibold leading-snug text-brand-red">
            {dailyPlanOfferNote(plan.volumeBytes)}
          </p>
        )}
        <dl className="mt-4 divide-y divide-border/70 overflow-hidden rounded-2xl bg-surface px-4">
          <div className="flex min-h-12 items-center justify-between gap-3 py-3">
            <dt className="text-xs text-muted-foreground">Kuota</dt>
            <dd className="text-right text-sm font-semibold">{packageDataLabel(plan)}</dd>
          </div>
          <div className="flex min-h-12 items-center justify-between gap-3 py-3">
            <dt className="text-xs text-muted-foreground">
              {isDailyPlanName(plan.name) ? "Masa pakai yang dibiayai" : "Masa aktif"}
            </dt>
            <dd className="text-right text-sm font-semibold">{validityLabelFor(plan)}</dd>
          </div>
          <div className="flex min-h-12 items-center justify-between gap-3 py-3">
            <dt className="text-xs text-muted-foreground">Kompatibilitas</dt>
            <dd className="max-w-[60%] text-right text-sm font-semibold">
              Ponsel yang mendukung eSIM
            </dd>
          </div>
          <div className="flex min-h-12 items-center justify-between gap-3 py-3">
            <dt className="text-xs text-muted-foreground">Harga</dt>
            <dd className="text-right text-sm font-bold text-brand-red">
              {priceCurrent ? rupiah(plan.priceIdr) : "Perlu cek ulang"}
            </dd>
          </div>
        </dl>
        <section className="mt-4" aria-labelledby="activation-title">
          <h2 id="activation-title" className="text-lg font-bold">
            Cara aktivasi
          </h2>
          <ol className="mt-3 divide-y divide-border/70 rounded-2xl bg-surface px-4 text-sm leading-6 text-muted-foreground">
            <li className="py-3">
              1. Pastikan perangkat mendukung eSIM dan tidak terkunci operator.
            </li>
            <li className="py-3">2. Selesaikan pembelian melalui checkout Djiwa Travel.</li>
            <li className="py-3">
              3. Pasang profil eSIM saat memakai Wi-Fi, lalu aktifkan data eSIM saat tiba.
            </li>
          </ol>
        </section>
        {plan.sellable || plan.preorderAvailable ? (
          <Link
            to="/checkout/$id"
            params={{ id: plan.packageCode }}
            className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-brand-red px-4 py-3 font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red focus-visible:ring-offset-2"
          >
            {plan.preorderAvailable && !plan.sellable ? "Pre-order paket ini" : "Pilih paket ini"}
          </Link>
        ) : (
          <p
            role="status"
            className="mt-4 rounded-xl bg-secondary px-4 py-3 text-center text-sm text-muted-foreground"
          >
            Stok paket belum dapat dipastikan.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
          <Link
            to="/destination/$code"
            params={{ code: destination.code.toLowerCase() }}
            className="rounded-xl bg-secondary px-3 py-2"
          >
            Paket {destination.nameId} lainnya
          </Link>
          <Link to="/panduan" className="rounded-xl bg-secondary px-3 py-2">
            Baca panduan eSIM
          </Link>
        </div>
      </article>
    </Page>
  );
}
