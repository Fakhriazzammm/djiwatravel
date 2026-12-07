import { Link } from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";
import { useExploreServices } from "@/components/explore/service-category-grid";
import { TravelWaitlistCard } from "@/components/travel-waitlist-card";
import { assetForService } from "@/lib/explore-assets";
import { serviceHref, serviceStatusLabel, type TravelServiceCategory } from "@/lib/travel-services";

export type HomeBentoMode = "esim" | "tiket" | "travo";

const WAITLIST_FEATURE: Record<string, "shipping" | "shopper"> = {
  shipping: "shipping",
  "personal-shopper": "shopper",
};

/** Grid area and tint per service; the big tile follows the hero tab. */
const TILE: Record<string, { area: string; tint: string }> = {
  esim: { area: "e", tint: "bg-brand-red-soft" },
  flights: { area: "t", tint: "bg-[#E5EDFC]" },
  templates: { area: "i", tint: "bg-[#FDF0D6]" },
  shipping: { area: "k", tint: "bg-[#E1F3E8]" },
  "personal-shopper": { area: "s", tint: "bg-[#EBE6FB]" },
};

const AREAS: Record<HomeBentoMode, string> = {
  esim: '"e t" "e i" "k s"',
  tiket: '"t e" "t i" "k s"',
  travo: '"i e" "i t" "k s"',
};

const TALL_FOR_MODE: Record<HomeBentoMode, string> = {
  esim: "esim",
  tiket: "flights",
  travo: "templates",
};

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const EXTRA: Record<string, { big: string; link: string }> = {
  esim: { big: "Internet saat tiba", link: "Hitung paket sesuai hari ›" },
  flights: { big: "Tiket pesawat", link: "Cari tiket ›" },
  templates: { big: "Itinerary siap pakai", link: "Pilih template atau susun sendiri ›" },
};

/**
 * Home service grid as a bento. The tall tile follows the hero tab (eSIM, Tiket, Travo ->
 * Itinerary) so the screen answers what the customer is about to do. Availability, hrefs and the
 * waitlist behaviour come from the same source as Explore (`useExploreServices`).
 */
export function HomeServiceBento({
  mode,
  onOpenEsim,
  esimQuick,
}: {
  mode: HomeBentoMode;
  onOpenEsim: () => void;
  /** Quick-buy sheet on (Admin); otherwise the eSIM tile links to the finder. */
  esimQuick: boolean;
}) {
  const services = useExploreServices();
  const byId = new Map(services.map((service) => [service.id, service]));
  const wantedTall = TALL_FOR_MODE[mode];
  const tallId = byId.has(wantedTall) ? wantedTall : "esim";
  const tiles = Object.keys(TILE).flatMap((id) => {
    const service = byId.get(id);
    return service ? [service] : [];
  });
  const more = services.filter((service) => !(service.id in TILE));

  const render = (service: TravelServiceCategory, tall: boolean) => {
    const asset = assetForService(service.icon);
    const Icon = asset.fallback;
    const meta = TILE[service.id]!;
    const href = serviceHref(service);
    const extra = EXTRA[service.id];
    const className = `tap relative flex min-w-0 flex-col gap-0.5 overflow-hidden rounded-[18px] p-3 text-left ${meta.tint} ${FOCUS}`;
    const style: CSSProperties = { gridArea: meta.area };
    const body: ReactNode = (
      <>
        <span className="text-[15px] font-bold leading-tight tracking-[-0.01em]">
          {service.label}
        </span>
        <span
          className={`text-[11px] leading-snug text-muted-foreground ${tall ? "" : "max-w-[62%]"}`}
        >
          {service.status === "ACTIVE" ? service.description : serviceStatusLabel[service.status]}
        </span>
        {tall && extra && (
          <span className="relative z-[1] mt-auto block">
            <span className="block text-[17px] font-extrabold leading-tight tracking-[-0.02em]">
              {extra.big}
            </span>
            <span className="mt-0.5 block text-[11px] font-bold text-brand-red">{extra.link}</span>
          </span>
        )}
        {asset.src ? (
          <img
            src={asset.src}
            alt=""
            loading="eager"
            decoding="async"
            className={`pointer-events-none absolute -bottom-1 -right-1 object-contain ${
              tall ? "size-24" : "size-[60px]"
            }`}
          />
        ) : (
          <Icon className="absolute bottom-2 right-2 size-8 text-brand-red/70" aria-hidden="true" />
        )}
      </>
    );
    if (service.id === "esim") {
      return esimQuick ? (
        <button
          key={service.id}
          type="button"
          onClick={onOpenEsim}
          aria-haspopup="dialog"
          aria-label="eSIM: pilih tujuan dan paket"
          className={className}
          style={style}
        >
          {body}
        </button>
      ) : (
        <Link key={service.id} to="/esim/finder" className={className} style={style}>
          {body}
        </Link>
      );
    }
    if (href) {
      return (
        <Link
          key={service.id}
          to={href}
          aria-label={`${service.label}: buka halaman layanan`}
          className={className}
          style={style}
        >
          {body}
        </Link>
      );
    }
    const feature = WAITLIST_FEATURE[service.id];
    if (feature) {
      return (
        <TravelWaitlistCard
          key={service.id}
          feature={feature}
          label={service.label}
          sub={serviceStatusLabel[service.status]}
          icon={Icon}
          trigger={(open) => (
            <button
              type="button"
              onClick={open}
              aria-label={`${service.label}: ${serviceStatusLabel[service.status]}, daftar waitlist`}
              className={className}
              style={style}
            >
              {body}
            </button>
          )}
        />
      );
    }
    return (
      <div
        key={service.id}
        aria-label={`${service.label}: ${serviceStatusLabel[service.status]}`}
        className={`${className} opacity-80`}
        style={style}
      >
        {body}
      </div>
    );
  };

  return (
    <div data-testid="home-service-bento" data-mode={mode}>
      <div
        className="grid grid-cols-2 gap-2 [grid-auto-rows:88px]"
        style={{ gridTemplateAreas: AREAS[mode] }}
        role="list"
        aria-label="Layanan perjalanan"
      >
        {tiles.map((service) => (
          <div key={service.id} role="listitem" className="contents">
            {render(service, service.id === tallId)}
          </div>
        ))}
      </div>
      {more.length > 0 && (
        <div className="mt-2 grid grid-cols-4 gap-1" role="list" aria-label="Layanan lain">
          {more.map((service) => {
            const asset = assetForService(service.icon);
            const Icon = asset.fallback;
            const href = serviceHref(service);
            const inner = (
              <>
                {asset.src ? (
                  <img src={asset.src} alt="" className="size-9 object-contain" loading="lazy" />
                ) : (
                  <Icon className="size-6 text-brand-red" aria-hidden="true" />
                )}
                <span className="text-[10.5px] font-semibold leading-tight">{service.label}</span>
                {!href && (
                  <span className="text-[9px] text-muted-foreground">
                    {serviceStatusLabel[service.status]}
                  </span>
                )}
              </>
            );
            const cell = `tap flex min-h-[64px] flex-col items-center gap-0.5 rounded-xl py-1 text-center ${FOCUS}`;
            return (
              <div key={service.id} role="listitem">
                {href ? (
                  <Link
                    to={href}
                    className={cell}
                    aria-label={`${service.label}: buka halaman layanan`}
                  >
                    {inner}
                  </Link>
                ) : (
                  <div
                    className={`${cell} opacity-70`}
                    aria-label={`${service.label}: ${serviceStatusLabel[service.status]}`}
                  >
                    {inner}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
