import { ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { motion, MotionConfig } from "motion/react";
import { useState } from "react";
import { mascotArt } from "@/lib/destination-art";
import { EsimTargetLink } from "@/components/esim-target-link";
import {
  buildEsimWalletCards,
  type EsimWalletCard,
  type EsimWalletKind,
} from "@/lib/esim-home-wallet";
import type { Order } from "@/lib/orders";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const SKIN: Record<EsimWalletKind, string> = {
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

const STACK_LIMIT = 3;

/**
 * "eSIM kamu" as a stack of passes, lowest quota on top (same order as the wallet rail). Tapping
 * the stack fans it out; each pass has one action that follows its status. Shows nothing without
 * eSIMs, so the Home layout needs no empty state here.
 */
export function HomeEsimPasses({
  orders,
  lowQuotaPercent,
  onBuy,
}: {
  orders: Order[] | null;
  lowQuotaPercent: number;
  onBuy: (packageId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  if (orders === null) return null;
  const all = buildEsimWalletCards(orders, Date.now(), lowQuotaPercent);
  if (all.length === 0) return null;
  const cards = all.slice(0, STACK_LIMIT);
  // Lowest quota first means it must sit on top of the stack, i.e. render last.
  const stacked = [...cards].reverse();
  const fanned = open || cards.length === 1;

  const action = (card: EsimWalletCard) => {
    const cls = `tap inline-flex min-h-8 shrink-0 items-center rounded-lg bg-white/95 px-3 text-[12px] font-bold text-[#1b1d33] ${FOCUS}`;
    return card.action.kind === "buy" ? (
      <button
        type="button"
        className={cls}
        onClick={(event) => {
          event.stopPropagation();
          onBuy((card.action as { packageId: string }).packageId);
        }}
      >
        {card.action.label}
      </button>
    ) : (
      <EsimTargetLink target={card.action.target} className={cls}>
        {card.action.label}
      </EsimTargetLink>
    );
  };

  return (
    <section aria-labelledby="home-esim-title" data-testid="home-esim-passes">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="home-esim-title" className="text-[15px] font-bold tracking-[-0.01em]">
          eSIM kamu
        </h2>
        {cards.length > 1 && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className={`tap text-xs font-semibold text-brand-red ${FOCUS}`}
          >
            {open ? "Rapikan" : "Lihat semua"}
          </button>
        )}
      </div>
      <MotionConfig reducedMotion="user">
        <div className="flex flex-col">
          {stacked.map((card, index) => (
            <motion.article
              key={card.id}
              onClick={() => cards.length > 1 && !open && setOpen(true)}
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                marginTop: index === 0 ? 0 : fanned ? 8 : -62,
              }}
              transition={{ type: "spring", stiffness: 320, damping: 28, delay: index * 0.06 }}
              whileTap={{ scale: 0.985 }}
              className={`relative block min-h-[112px] w-full overflow-hidden rounded-2xl bg-gradient-to-br p-3 text-left text-white shadow-[0_-4px_14px_rgb(0_0_0/0.18)] ${SKIN[card.kind]}`}
            >
              <motion.img
                src={mascotArt(card.kind)}
                alt=""
                aria-hidden="true"
                draggable={false}
                animate={{ y: [0, -6, 0], rotate: [-3, 3, -3] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute -right-1 top-1/2 h-[84px] w-[92px] -translate-y-1/2 select-none object-contain drop-shadow-[0_8px_10px_rgb(0_0_0/0.3)]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -left-8 -top-10 size-28 rounded-full bg-white/10 blur-xl"
              />
              <div className="flex h-6 items-center gap-2 pr-[84px] text-[14px] font-bold">
                <span aria-hidden="true">{card.flag}</span>
                <span className="truncate">{card.location}</span>
                <span className="ml-auto min-w-0 truncate text-xs font-semibold opacity-90">
                  {STATUS[card.kind]}
                  {card.timeLabel ? ` · ${card.timeLabel}` : ""}
                </span>
              </div>
              {card.percent !== null && (
                <div
                  role="progressbar"
                  aria-valuenow={card.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Sisa kuota eSIM ${card.location}`}
                  className="relative mr-[84px] mt-3.5 h-[5px] overflow-hidden rounded-full bg-white/30"
                >
                  <motion.i
                    className="block h-full rounded-full bg-white"
                    initial={{ width: 0 }}
                    animate={{ width: `${card.percent}%` }}
                    transition={{ duration: 0.9, ease: "easeOut", delay: 0.2 }}
                  />
                </div>
              )}
              <div
                className={`flex items-center justify-between gap-2 pr-[84px] text-xs ${card.percent === null ? "mt-4" : "mt-1.5"}`}
              >
                <span className="min-w-0 truncate">
                  <b className="text-[14px] font-bold tabular-nums">{card.headline}</b>{" "}
                  {card.caption}
                </span>
                {action(card)}
              </div>
            </motion.article>
          ))}
        </div>
      </MotionConfig>
      {all.length > STACK_LIMIT || cards.length > 1 ? (
        <Link
          to="/my-esim"
          className={`tap mt-1 flex min-h-9 items-center justify-center gap-0.5 text-xs font-semibold text-muted-foreground ${FOCUS}`}
        >
          Lihat semua eSIM
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      ) : null}
    </section>
  );
}
