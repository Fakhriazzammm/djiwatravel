import { createFileRoute } from "@tanstack/react-router";
import { BackBar, Page } from "@/components/shell";
import { getMyReseller } from "@/lib/reseller.fn";
import { DomainCard } from "./reseller";

export const Route = createFileRoute("/reseller_/domain")({
  head: () => ({
    meta: [{ title: "Domain toko — Djiwa Travel" }, { name: "robots", content: "noindex" }],
  }),
  loader: () => getMyReseller().catch(() => ({ reseller: null })),
  component: DomainPage,
});

function DomainPage() {
  const d = Route.useLoaderData() as {
    reseller?: { customDomain: string | null; customDomainStatus: string } | null;
  };
  return (
    <Page>
      <BackBar title="Domain toko" fallbackTo="/reseller" />
      <DomainCard
        current={d.reseller?.customDomain ?? null}
        status={d.reseller?.customDomainStatus ?? "none"}
      />
    </Page>
  );
}
