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
    const cls = `tap inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full bg-white px-3.5 text-[12px] font-bold text-[#1b1d33] shadow-[0_4px_10px_rgb(0_0_0/0.2)] ${FOCUS}`;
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
                marginTop: index === 0 ? 0 : fanned ? 8 : -100,
              }}
              transition={{ type: "spring", stiffness: 320, damping: 28, delay: index * 0.06 }}
              whileTap={{ scale: 0.985 }}
              className={`relative block min-h-[150px] w-full overflow-hidden rounded-3xl bg-gradient-to-br p-3.5 text-left text-white shadow-[0_-4px_14px_rgb(0_0_0/0.18)] ${SKIN[card.kind]}`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full bg-white/15 blur-2xl"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.12] [background:radial-gradient(circle_at_1px_1px,#fff_1px,transparent_0)_0_0/10px_10px]"
              />
              <motion.img
                src={mascotArt(card.kind)}
                alt=""
                aria-hidden="true"
                draggable={false}
                animate={{ y: [0, -7, 0], rotate: [-4, 3, -4] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute -bottom-2 -right-3 h-[112px] w-[124px] select-none object-contain drop-shadow-[0_10px_12px_rgb(0_0_0/0.35)]"
              />
              <div className="relative flex items-center gap-2 pr-1">
                <span className="grid size-7 place-items-center rounded-full bg-white/20 text-[15px] backdrop-blur">
                  <span aria-hidden="true">{card.flag}</span>
                </span>
                <span className="min-w-0 truncate text-[14px] font-bold">{card.location}</span>
                <span className="ml-auto shrink-0 rounded-full bg-black/20 px-2 py-0.5 text-[11px] font-semibold backdrop-blur">
                  {STATUS[card.kind]}
                  {card.timeLabel ? ` · ${card.timeLabel}` : ""}
                </span>
              </div>
              <div className="relative mt-2.5 pr-[112px]">
                <b className="block text-[22px] font-extrabold leading-none tracking-tight tabular-nums">
                  {card.headline}
                </b>
                <span className="mt-1 block truncate text-xs opacity-90">{card.caption}</span>
              </div>
              {card.percent !== null && (
                <div
                  role="progressbar"
                  aria-valuenow={card.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Sisa kuota eSIM ${card.location}`}
                  className="relative mr-[112px] mt-2.5 h-1.5 overflow-hidden rounded-full bg-black/20"
                >
                  <motion.i
                    className="block h-full rounded-full bg-white shadow-[0_0_8px_rgb(255_255_255/0.7)]"
                    initial={{ width: 0 }}
                    animate={{ width: `${card.percent}%` }}
                    transition={{ duration: 0.9, ease: "easeOut", delay: 0.2 }}
                  />
                </div>
              )}
              <div className="relative mt-3">{action(card)}</div>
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
