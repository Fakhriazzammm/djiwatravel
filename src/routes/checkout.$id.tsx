import { createFileRoute } from "@tanstack/react-router";
import { Page, BackBar } from "@/components/shell";
import { CheckoutForm } from "@/components/checkout-form";
import { loadCheckout } from "@/lib/checkout-load.fn";

export const Route = createFileRoute("/checkout/$id")({
  validateSearch: (search: Record<string, unknown>): { topup?: string } =>
    typeof search["topup"] === "string" && /^[0-9a-f-]{36}$/i.test(search["topup"])
      ? { topup: search["topup"] }
      : {},
  loader: ({ params }) => loadCheckout({ data: params.id }),
  head: () => ({
    meta: [
      { title: "Checkout — Djiwa Travel" },
      { name: "description", content: "Bayar eSIM lewat QRIS atau saldo Djiwa Pay." },
      { property: "og:title", content: "Checkout — Djiwa Travel" },
      { property: "og:description", content: "Bayar eSIM lewat QRIS atau saldo Djiwa Pay." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Checkout,
});

function Checkout() {
  const data = Route.useLoaderData();
  const { topup } = Route.useSearch();
  return (
    // Checkout is a focused task: no tab bar, so the pay bar can sit at the very bottom.
    <Page tabs={false}>
      <BackBar title={topup ? "Tambah kuota" : "Checkout"} />
      <CheckoutForm {...data} {...(topup ? { topupForOrderId: topup } : {})} />
    </Page>
  );
}
