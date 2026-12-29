import { createFileRoute } from "@tanstack/react-router";
import { BackBar, Page } from "@/components/shell";
import { SalesCard } from "./reseller";

export const Route = createFileRoute("/reseller_/tarik")({
  head: () => ({
    meta: [{ title: "Tarik saldo — Djiwa Travel" }, { name: "robots", content: "noindex" }],
  }),
  component: () => (
    <Page>
      <BackBar title="Tarik saldo penjualan" fallbackTo="/reseller" />
      <SalesCard />
    </Page>
  ),
});
