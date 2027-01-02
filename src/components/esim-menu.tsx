import { Link } from "@tanstack/react-router";
import { Home, Menu, RefreshCw, ShoppingBag, Smartphone } from "lucide-react";
import { FixedLayer } from "@/components/motion-primitives";

export type EsimSection = "saya" | "beli" | "topup" | "lainnya";

const SECTIONS = [
  ["saya", "eSIM Saya", "eSIM", Smartphone],
  ["beli", "Beli eSIM", "Beli", ShoppingBag],
  ["topup", "Top up", "Top up", RefreshCw],
  ["lainnya", "Lainnya", "Lainnya", Menu],
] as const;

const item =
  "tap flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-[20px] text-[11px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Bottom menu of the eSIM area. /my-esim switches sections in place (`onSelect`); pages that hang
 * off it, such as the order status, link back into the same sections.
 */
export function EsimMenu({
  section,
  onSelect,
}: {
  section: EsimSection;
  onSelect?: (section: EsimSection) => void;
}) {
  return (
    <FixedLayer>
      <nav
        aria-label="Menu eSIM"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div
          {...(onSelect ? { role: "tablist", "aria-label": "Bagian eSIM" } : {})}
          className="glass pointer-events-auto mx-auto flex max-w-[406px] items-center justify-around rounded-[26px] border border-white/65 p-1.5 shadow-[0_8px_28px_rgb(40_30_90/0.2),inset_0_1px_0_rgb(255_255_255/0.8)]"
        >
          <Link to="/" aria-label="Beranda" className={`${item} text-muted-foreground`}>
            <Home className="size-5" strokeWidth={1.7} aria-hidden="true" />
            Beranda
          </Link>
          {SECTIONS.map(([key, name, short, Icon]) => {
            const on = section === key;
            const className = `${item} ${on ? "bg-brand-red-soft text-brand-red" : "text-muted-foreground"}`;
            const body = (
              <>
                <Icon className="size-5" strokeWidth={on ? 2.2 : 1.7} aria-hidden="true" />
                {short}
              </>
            );
            return onSelect ? (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={on}
                aria-label={name}
                onClick={() => onSelect(key)}
                className={className}
              >
                {body}
              </button>
            ) : (
              <Link
                key={key}
                to="/my-esim"
                search={key === "saya" ? {} : { tab: key }}
                aria-label={name}
                aria-current={on ? "page" : undefined}
                className={className}
              >
                {body}
              </Link>
            );
          })}
        </div>
      </nav>
    </FixedLayer>
  );
}
