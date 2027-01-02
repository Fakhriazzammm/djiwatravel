import { Link } from "@tanstack/react-router";
import { PopularDestinationLinks } from "@/components/popular-destination-links";
import { destinationPhoto } from "@/lib/destination-artwork";

type Item = { code: string; flag: string; nameId: string };
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * "Tujuan lain": the popular destinations (minus Japan, which has its own card) as a photo mosaic.
 * The first tile is tall. Tapping opens the quick eSIM sheet on that destination.
 */
export function HomeDestinationMosaic({
  destinations,
  onOpenEsim,
}: {
  destinations: Item[];
  onOpenEsim: (code: string) => void;
}) {
  const items = destinations.filter((item) => item.code.toUpperCase() !== "JP").slice(0, 3);
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="home-mosaic-title" data-testid="home-destination-mosaic">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="home-mosaic-title" className="text-[15px] font-bold tracking-[-0.01em]">
          Tujuan lain
        </h2>
        <Link to="/explore" className={`tap text-xs font-semibold text-brand-red ${FOCUS}`}>
          Lihat semua
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-2 [grid-auto-rows:92px]">
        {items.map((item, index) => {
          const photo = destinationPhoto(item.code);
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => onOpenEsim(item.code)}
              aria-label={`eSIM ${item.nameId}: lihat paket`}
              style={photo ? { backgroundImage: `url(${photo})` } : undefined}
              className={`tap relative flex flex-col justify-end overflow-hidden rounded-2xl bg-secondary bg-cover bg-center p-2.5 text-left text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.55)] ${FOCUS} ${
                index === 0 ? "row-span-2" : ""
              }`}
            >
              {!photo && (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-primary/15 to-secondary text-[28px]"
                >
                  {item.flag}
                </span>
              )}
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-transparent from-35% to-black/70"
              />
              <b className="relative text-[15px]">{item.nameId}</b>
              <span className="relative text-[11px]">Lihat paket eSIM</span>
            </button>
          );
        })}
      </div>
      <PopularDestinationLinks />
    </section>
  );
}
