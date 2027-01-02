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
  validateSearch: (search: Record<string, unknown>): { topup?: "1"; tab?: "guide" } => ({
    ...(search["topup"] === "1" || search["topup"] === 1 ? { topup: "1" as const } : {}),
    ...(search["tab"] === "guide" ? { tab: "guide" as const } : {}),
  }),
  component: Detail,
});

function Detail() {
  const { id } = Route.useParams();
  const { topup, tab } = Route.useSearch();
  return <EsimDetailView id={id} openTopup={topup === "1"} openGuide={tab === "guide"} />;
}
