import { createFileRoute } from "@tanstack/react-router";
import { BackBar, Page } from "@/components/shell";
import { TopupFlow } from "@/components/topup-flow";

const title = "Top up eSIM — Djiwa Travel";
const description =
  "Isi ulang kuota eSIM Djiwa Travel lewat nomor ICCID, tanpa scan QR atau pasang ulang.";

export const Route = createFileRoute("/topup")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
    ],
  }),
  component: Topup,
});

function Topup() {
  return (
    <Page>
      <BackBar title="Top up eSIM" fallbackTo="/" />
      <p className="text-[12px] text-muted-foreground">Isi ulang kuota tanpa pasang eSIM baru.</p>
      <TopupFlow />
    </Page>
  );
}
