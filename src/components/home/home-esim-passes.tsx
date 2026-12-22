import { ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { buildEsimWalletCards, type EsimWalletKind } from "@/lib/esim-home-wallet";
import type { Order } from "@/lib/orders";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const TILE: Record<EsimWalletKind, string> = {
  low: "from-[#d6342f] to-[#f08a3a]",
  active: "from-[#3b5bdb] to-[#6d3fc4]",
  ready: "from-[#c4262e] to-[#e8683a]",
  pending: "from-[#b7791f] to-[#d69e2e]",
  expired: "from-[#59606d] to-[#3a3f4a]",
};
const STATUS: Record<EsimWalletKind, string> = {
  low: "Kuota menipis",
  active: "Aktif",
  ready: "Siap dipasang",
  pending: "Diproses",
  expired: "Berakhir",
};

/**
 * "eSIM kamu" as one compact row. The eSIM list, detail, top-up and receipt all live in /my-esim,
 * so Home only shows the most urgent eSIM (lowest quota first) and opens that page. Renders
 * nothing without eSIMs, so Home needs no empty state here.
 */
export function HomeEsimPasses({
  orders,
  lowQuotaPercent,
}: {
  orders: Order[] | null;
  lowQuotaPercent: number;
}) {
  if (orders === null) return null;
  const all = buildEsimWalletCards(orders, Date.now(), lowQuotaPercent);
  const top = all[0];
  if (!top) return null;
  const more = all.length - 1;
  return (
    <section aria-labelledby="home-esim-title" data-testid="home-esim-passes">
      <h2 id="home-esim-title" className="mb-2 text-[15px] font-bold tracking-[-0.01em]">
        eSIM kamu
      </h2>
      <Link
        to="/my-esim"
        className={`tap flex min-h-12 items-center gap-3 rounded-2xl bg-surface px-3 py-2 ${FOCUS}`}
      >
        <span
          aria-hidden="true"
          className={`grid size-9 shrink-0 place-items-center rounded-[10px] bg-gradient-to-br text-[18px] leading-none ${TILE[top.kind]}`}
        >
          {top.flag}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold leading-tight">
            {top.location}
            <span className="ml-1.5 text-[11px] font-medium text-muted-foreground">
              {STATUS[top.kind]}
            </span>
          </span>
          <span className="block truncate text-[12px] leading-4 text-muted-foreground">
            {top.headline} {top.caption}
            {top.timeLabel ? ` · ${top.timeLabel}` : ""}
            {more > 0 ? ` · +${more} lainnya` : ""}
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      </Link>
    </section>
  );
}
