import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useTemplatesStatus } from "@/hooks/use-templates-status";
import { useTravoAvailable } from "@/hooks/use-travo-available";
import { assetForService } from "@/lib/explore-assets";
import { ASSISTANT_NAME } from "@/lib/trip-assistant";

export type HubTrip = { id: string; title: string; destination: string; emptyAgenda: boolean };

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const TILE = `tap relative flex min-w-0 flex-col gap-0.5 overflow-hidden rounded-[18px] p-3 text-left ${FOCUS}`;

/**
 * The itinerary creation hub at the top of My Trips: Travo (chat, proposes day plans), ready-made
 * templates, or by hand. The first available way is the tall tile. With a focus trip whose agenda
 * is empty the hub speaks about that trip and each path targets it.
 */
export function ItineraryHub({ trip }: { trip: HubTrip | null }) {
  const travo = useTravoAvailable();
  const templates = useTemplatesStatus().enabled;
  const art = assetForService("itinerary").src;
  const target = trip?.emptyAgenda ? trip : null;

  const tiles: { id: string; node: (tall: boolean) => ReactNode }[] = [];
  if (travo) {
    tiles.push({
      id: "travo",
      node: (tall) => (
        <Link
          key="travo"
          to="/travo"
          search={{
            ...(target ? { trip: target.id } : {}),
            q: target
              ? `Susun itinerary ${target.destination}`
              : "Buatkan itinerary perjalanan saya",
          }}
          data-track="my_trips_itinerary_travo"
          className={`${TILE} bg-brand-red-soft ${tall ? "row-span-2" : ""}`}
        >
          <span className="text-[15px] font-bold leading-tight">Dengan {ASSISTANT_NAME}</span>
          <span className="text-[11px] leading-snug text-muted-foreground">
            Ceritakan rencanamu, hari-harinya disusun otomatis.
          </span>
          {tall && (
            <span className="relative z-[1] mt-auto block text-[11px] font-bold text-brand-red">
              Mulai ngobrol ›
            </span>
          )}
          <img
            src="/assets/home-hero/mascot-ai-v1.png"
            alt=""
            width={96}
            height={96}
            className="pointer-events-none absolute -bottom-2 -right-2 size-20 object-contain"
          />
        </Link>
      ),
    });
  }
  if (templates) {
    tiles.push({
      id: "template",
      node: (tall) => (
        <Link
          key="template"
          to="/template"
          data-track="my_trips_itinerary_template"
          className={`${TILE} bg-[#FDF0D6] ${tall ? "row-span-2" : ""}`}
        >
          <span className="text-[15px] font-bold leading-tight">Pakai template</span>
          <span className="max-w-[70%] text-[11px] leading-snug text-muted-foreground">
            Itinerary siap jalan, tinggal atur tanggal.
          </span>
          {art && (
            <img
              src={art}
              alt=""
              className="pointer-events-none absolute -bottom-1 -right-1 size-14 object-contain"
            />
          )}
        </Link>
      ),
    });
  }
  tiles.push({
    id: "manual",
    node: (tall) => (
      <Link
        key="manual"
        {...(target
          ? {
              to: "/my-trips/$tripId/$section" as const,
              params: { tripId: target.id, section: "itinerary" as const },
            }
          : { to: "/my-trips/new" as const })}
        data-track="my_trips_itinerary_manual"
        className={`${TILE} bg-secondary ${tall ? "row-span-2" : ""}`}
      >
        <span className="text-[15px] font-bold leading-tight">Susun sendiri</span>
        <span className="max-w-[80%] text-[11px] leading-snug text-muted-foreground">
          {target ? `Tambah agenda ${target.title}.` : "Pilih tujuan, tanggal, lalu isi agenda."}
        </span>
      </Link>
    ),
  });

  const single = tiles.length === 1;
  return (
    <section aria-labelledby="itinerary-hub-title" data-testid="itinerary-hub" className="mt-2">
      <h2 id="itinerary-hub-title" className="text-[15px] font-bold tracking-[-0.01em]">
        {target ? `Itinerary ${target.title} masih kosong` : "Buat itinerary"}
      </h2>
      <p className="mb-2 text-[12px] text-muted-foreground">
        {target
          ? "Pilih cara paling cepat untuk mengisinya."
          : "Pilih cara yang paling cepat untukmu."}
      </p>
      <div className={`grid gap-2 [grid-auto-rows:84px] ${single ? "grid-cols-1" : "grid-cols-2"}`}>
        {tiles.map((tile, index) => tile.node(tiles.length === 3 && index === 0))}
      </div>
    </section>
  );
}
