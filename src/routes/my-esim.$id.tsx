import { createFileRoute } from "@tanstack/react-router";
import { EsimDetailView } from "@/components/esim-detail-view";

export const Route = createFileRoute("/my-esim/$id")({
  head: () => ({
    meta: [
      { title: "Detail eSIM — Djiwa Travel" },
      { name: "description", content: "Kuota, masa berlaku, dan cara pasang eSIM-mu." },
      { property: "og:title", content: "Detail eSIM — Djiwa Travel" },
      { property: "og:description", content: "Kuota, masa berlaku, dan cara pasang eSIM-mu." },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): { topup?: "1" } =>
    search["topup"] === "1" || search["topup"] === 1 ? { topup: "1" } : {},
  component: Detail,
});

function Detail() {
  const { id } = Route.useParams();
  const openTopup = Route.useSearch().topup === "1";
  return <EsimDetailView id={id} openTopup={openTopup} />;
}
