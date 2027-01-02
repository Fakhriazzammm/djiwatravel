import { createFileRoute, Link } from "@tanstack/react-router";
import { BackBar, Page } from "@/components/shell";
import { canonicalSearchPage } from "@/lib/public-search-pages";
import { jsonLdScript, organizationJsonLd } from "@/lib/seo";
import { SUPPORT_WHATSAPP_URL } from "@/lib/support-contact";

const DESCRIPTION =
  "Djiwa Travel menjual eSIM internasional untuk traveler Indonesia dengan harga Rupiah. Kontak resmi: WhatsApp, email, dan Instagram.";
const LINK = "font-semibold text-brand-red";

export const Route = createFileRoute("/tentang")({
  head: () => ({
    links: canonicalSearchPage("/tentang"),
    meta: [
      { title: "Tentang Djiwa Travel: eSIM & Kontak Resmi" },
      { name: "description", content: DESCRIPTION },
    ],
    scripts: [jsonLdScript(organizationJsonLd())],
  }),
  component: About,
});

function About() {
  return (
    <Page tabs={false}>
      <BackBar title="Tentang" />
      <article className="mt-4 divide-y divide-border overflow-hidden rounded-2xl bg-surface text-sm leading-6">
        <section className="px-4 py-3">
          <h1 className="font-bold">Tentang Djiwa Travel</h1>
          <p className="mt-1 text-muted-foreground">
            Djiwa Travel menjual eSIM internasional untuk traveler Indonesia. Harga ditampilkan
            dalam Rupiah, dibayar lewat QRIS atau virtual account, dan eSIM dikirim secara digital
            tanpa kartu fisik.
          </p>
        </section>
        <section className="px-4 py-3">
          <h2 className="font-bold">Layanan</h2>
          <ul className="mt-1">
            <li>
              <Link className={LINK} to="/esim/finder">
                Paket eSIM per negara
              </Link>
            </li>
            <li>
              <Link className={LINK} to="/titip-belanja">
                Titip belanja dari Jepang
              </Link>
            </li>
            <li>
              <Link className={LINK} to="/kirim-barang">
                Kirim barang ke Jepang
              </Link>
            </li>
            <li>
              <Link className={LINK} to="/panduan">
                Panduan perjalanan
              </Link>
            </li>
          </ul>
        </section>
        <section className="px-4 py-3">
          <h2 className="font-bold">Kontak resmi</h2>
          <ul className="mt-1">
            <li>
              <a className={LINK} href={SUPPORT_WHATSAPP_URL} rel="noopener">
                WhatsApp
              </a>
            </li>
            <li>
              <a className={LINK} href="mailto:support@mail.djiwatravel.com">
                support@mail.djiwatravel.com
              </a>
            </li>
            <li>
              <a className={LINK} href="https://www.instagram.com/djiwa.travel" rel="noopener">
                Instagram @djiwa.travel
              </a>
            </li>
          </ul>
        </section>
      </article>
    </Page>
  );
}
