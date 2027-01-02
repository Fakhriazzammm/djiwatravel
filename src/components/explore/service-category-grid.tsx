import { ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { TravelWaitlistCard } from "@/components/travel-waitlist-card";
import { useFlightsStatus } from "@/hooks/use-flights-config";
import { useTemplatesStatus } from "@/hooks/use-templates-status";
import { useShippingStatus } from "@/hooks/use-shipping-status";
import { useShopperStatus } from "@/hooks/use-shopper-status";
import { showFlightsTile } from "@/lib/flights";
import { assetForService } from "@/lib/explore-assets";
import { serviceHref, serviceStatusLabel, visibleTravelServices } from "@/lib/travel-services";

const tileClass =
  "group relative flex min-h-[108px] flex-col items-center rounded-2xl px-0.5 pb-2 pt-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const tileVariants = {
  hidden: { opacity: 0, y: 10, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring" as const, stiffness: 360, damping: 30, mass: 0.8 },
  },
};

const gridVariants = {
  hidden: {},
  show: {
    transition: {
      // All tiles enter as one coordinated group; the assets must not appear one-by-one.
      staggerChildren: 0,
      delayChildren: 0,
    },
  },
};

const WAITLIST_FEATURE: Record<string, "shipping" | "shopper"> = {
  shipping: "shipping",
  "personal-shopper": "shopper",
};

export function useExploreServices() {
  const flights = useFlightsStatus();
  const flightsTile = flights.available && showFlightsTile(flights.config);
  const templatesTile = useTemplatesStatus().showTile;
  const shopper = useShopperStatus();
  const shopperOpen = shopper.available && shopper.config.enabled;
  const shipping = useShippingStatus();
  const shippingOpen = shipping.available && shipping.config.enabled;
  return useMemo(
    () =>
      visibleTravelServices()
        .filter((service) => service.id !== "flights" || flightsTile)
        .filter((service) => service.id !== "templates" || templatesTile)
        // Admin turns Titip Belanja on: the waitlist tile becomes a live entry point.
        .map((service) =>
          service.id === "personal-shopper" && shopperOpen
            ? { ...service, status: "ACTIVE" as const, href: "/titip-belanja" as const }
            : service.id === "shipping" && shippingOpen
              ? { ...service, status: "ACTIVE" as const, href: "/kirim-barang" as const }
              : service,
        ),
    [flightsTile, templatesTile, shopperOpen, shippingOpen],
  );
}
/** On Explore the eSIM tile opens the traveller's own eSIM page; buying is a tab there. */
const exploreHref = (service: Parameters<typeof serviceHref>[0]) =>
  service.id === "esim" ? "/my-esim" : serviceHref(service);

/** `waitlist` turns the Kirim Barang / Titip Belanja tiles into waitlist sign-ups (Home); Explore omits it. */
export function ServiceCategoryGrid({ waitlist = false }: { waitlist?: boolean } = {}) {
  const reduceMotion = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  const services = useExploreServices();

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (typeof document === "undefined") return;

    // Start all SVG requests together instead of waiting for lazy image observation.
    const links = services
      .map((service) => assetForService(service.icon).src)
      .filter(Boolean)
      .map((href) => {
        const link = document.createElement("link");
        link.rel = "preload";
        link.as = "image";
        link.href = href;
        document.head.appendChild(link);
        return link;
      });

    return () => links.forEach((link) => link.remove());
  }, [reduceMotion, services]);

  return (
    <motion.div
      className="grid grid-cols-4 gap-x-1.5 gap-y-1"
      variants={gridVariants}
      initial={mounted && !reduceMotion ? "hidden" : false}
      animate="show"
      role="list"
    >
      {services.map((service) => {
        const asset = assetForService(service.icon);
        const Icon = asset.fallback;
        const href = exploreHref(service);
        const content = (
          <>
            <span className="relative flex size-[56px] items-center justify-center">
              {asset.src ? (
                <img
                  src={asset.src}
                  alt={asset.alt}
                  className="relative size-[54px] object-contain"
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                />
              ) : (
                <Icon className="relative size-6 text-brand-red" aria-hidden="true" />
              )}
            </span>
            <span className="mt-1.5 line-clamp-1 text-[10px] font-bold leading-tight">
              {service.label}
            </span>
            {service.status === "ACTIVE" ? (
              <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-brand-red-soft px-1.5 py-0.5 text-[8px] font-bold text-brand-red">
                <span className="size-1.5 rounded-full bg-brand-red" aria-hidden="true" />
                Tersedia
              </span>
            ) : (
              <span className="mt-0.5 line-clamp-1 text-[8px] font-medium text-muted-foreground">
                {serviceStatusLabel[service.status]}
              </span>
            )}
          </>
        );
        return (
          <motion.div key={service.id} variants={tileVariants} role="listitem">
            {href ? (
              <Link
                to={href}
                aria-label={`${service.label}: buka halaman layanan`}
                className={`${tileClass} tap`}
              >
                {content}
                <ChevronRight
                  className="absolute right-1.5 top-1.5 size-3.5 text-muted-foreground/70"
                  aria-hidden="true"
                />
              </Link>
            ) : waitlist && WAITLIST_FEATURE[service.id] ? (
              <TravelWaitlistCard
                feature={WAITLIST_FEATURE[service.id]!}
                label={service.label}
                sub={serviceStatusLabel[service.status]}
                icon={asset.fallback}
                trigger={(open) => (
                  <button
                    type="button"
                    onClick={open}
                    aria-label={`${service.label}: ${serviceStatusLabel[service.status]}, daftar waitlist`}
                    className={`${tileClass} tap w-full`}
                  >
                    {content}
                  </button>
                )}
              />
            ) : (
              <div
                aria-label={`${service.label}: ${serviceStatusLabel[service.status]}`}
                className={`${tileClass} opacity-80`}
              >
                {content}
              </div>
            )}
          </motion.div>
        );
      })}
    </motion.div>
  );
}

export function ServiceSectionHeading({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-[18px] font-bold">{title}</h2>
      {detail && <span className="text-xs text-muted-foreground">{detail}</span>}
    </div>
  );
}

export function ServiceCardArrow() {
  return <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />;
}

/** One horizontal row of the service icons (Explore with Feeds): sits under the search and stays in view. */
export function ServiceShelf() {
  const services = useExploreServices();
  return (
    <div
      role="list"
      aria-label="Kebutuhan perjalanan"
      className="-mx-4 mt-2 flex gap-0.5 overflow-x-auto px-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {services.map((service) => {
        const asset = assetForService(service.icon);
        const Icon = asset.fallback;
        const href = exploreHref(service);
        const content = (
          <>
            {asset.src ? (
              <img
                src={asset.src}
                alt=""
                className="mx-auto size-[30px] object-contain"
                loading="eager"
                decoding="async"
              />
            ) : (
              <Icon className="mx-auto size-[26px] text-brand-red" aria-hidden="true" />
            )}
            <span className="mt-0.5 block whitespace-nowrap text-[10.5px] font-semibold leading-tight">
              {service.label}
            </span>
            {!href && (
              <span className="mt-0.5 inline-block rounded-full bg-secondary px-1.5 py-px text-[8px] font-bold uppercase tracking-wide text-muted-foreground">
                Soon
              </span>
            )}
          </>
        );
        const cell = "min-w-[62px] shrink-0 rounded-xl px-1.5 py-1 text-center";
        return (
          <div key={service.id} role="listitem">
            {href ? (
              <Link
                to={href}
                aria-label={`${service.label}: buka halaman layanan`}
                className={`${cell} tap block`}
              >
                {content}
              </Link>
            ) : (
              <div
                aria-label={`${service.label}: ${serviceStatusLabel[service.status]}`}
                className={`${cell} [&>img]:opacity-50 [&>svg]:opacity-50`}
              >
                {content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
