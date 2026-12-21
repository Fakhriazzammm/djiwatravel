import { Link } from "@tanstack/react-router";
import { motion } from "motion/react";
import { CalendarDays, CardSim, MapPin, Zap } from "lucide-react";
import { EsimTargetLink } from "@/components/esim-target-link";
import { mascotArt } from "@/lib/destination-art";
import type { HomeContext, HomeContextAction } from "@/lib/home-context";

const ICON = { esim: CardSim, bolt: Zap, calendar: CalendarDays, pin: MapPin } as const;

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const PRIMARY = `tap relative overflow-hidden shadow-[0_4px_12px_rgb(0_0_0/0.2)] active:scale-[0.98] inline-flex min-h-9 shrink-0 items-center justify-center rounded-full bg-white px-4 text-[13px] font-bold text-brand-red ${FOCUS}`;
const SECONDARY = `tap inline-flex min-h-9 shrink-0 items-center justify-center rounded-full bg-white/20 px-3.5 text-[13px] font-semibold text-white ${FOCUS}`;

/**
 * "Langkah berikutnya": one card under the hero that reads the customer's eSIMs and focus trip and
 * offers a single action. Rules live in `buildHomeContext` so they stay testable.
 */
export function HomeContextCard({
  context,
  onQuickEsim,
  onBuy,
}: {
  context: HomeContext;
  onQuickEsim: (code: string | null) => void;
  onBuy: (packageId: string) => void;
}) {
  const Icon = ICON[context.icon];
  const art = context.id === "esim-ready" ? mascotArt("ready") : undefined;

  const render = (label: string, action: HomeContextAction, className: string) => {
    switch (action.kind) {
      case "wallet": {
        const walletAction = action.card.action;
        return walletAction.kind === "buy" ? (
          <button type="button" className={className} onClick={() => onBuy(walletAction.packageId)}>
            {label}
          </button>
        ) : (
          <EsimTargetLink target={walletAction.target} className={className}>
            {label}
          </EsimTargetLink>
        );
      }
      case "quick-esim":
        return (
          <button type="button" className={className} onClick={() => onQuickEsim(action.code)}>
            {label}
          </button>
        );
      case "itinerary":
        return (
          <Link
            to="/my-trips/$tripId/$section"
            params={{ tripId: action.tripId, section: "itinerary" }}
            className={className}
          >
            {label}
          </Link>
        );
      case "new-trip":
        return (
          <Link to="/my-trips/new" className={className}>
            {label}
          </Link>
        );
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 26 }}
      data-testid="home-context-card"
      data-context={context.id}
      aria-label="Langkah berikutnya"
      className="relative z-[4] -mt-6 overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#c4262e,#e8683a)] p-3.5 text-white shadow-[0_10px_28px_rgb(196_38_46/0.35)]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-8 -top-10 size-40 rounded-full bg-white/20 blur-2xl"
      />
      {art && (
        <motion.img
          src={art}
          alt=""
          aria-hidden="true"
          draggable={false}
          animate={{ y: [0, -5, 0], rotate: [-4, 3, -4] }}
          transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
          className="pointer-events-none absolute -right-2 top-1 h-[92px] w-[104px] select-none object-contain drop-shadow-[0_8px_10px_rgb(0_0_0/0.35)]"
        />
      )}
      <div className="relative flex items-center gap-3">
        <div className={`min-w-0 flex-1 ${art ? "pr-[92px]" : ""}`}>
          <h2 className="line-clamp-2 text-[14px] font-semibold leading-snug">{context.title}</h2>
          <p className="line-clamp-2 text-[12px] leading-snug text-white/85">{context.body}</p>
        </div>
      </div>
      <div className="relative mt-3 flex gap-2">
        {render(context.cta.label, context.cta.action, `${PRIMARY} flex-1`)}
        {context.secondary && render(context.secondary.label, context.secondary.action, SECONDARY)}
      </div>
    </motion.section>
  );
}
