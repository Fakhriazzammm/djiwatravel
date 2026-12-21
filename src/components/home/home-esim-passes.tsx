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
              initial={{ opacity: 0, y: 24, rotateX: -12 }}
              animate={{
                opacity: 1,
                y: 0,
                rotateX: 0,
                marginTop: index === 0 ? 0 : fanned ? 12 : -142,
              }}
              transition={{ type: "spring", stiffness: 300, damping: 28, delay: index * 0.07 }}
              whileTap={{ scale: 0.985 }}
              style={{ transformPerspective: 900 }}
              className={`relative block h-[196px] w-full overflow-hidden rounded-[20px] bg-gradient-to-br p-4 text-left text-white shadow-[0_-6px_18px_rgb(0_0_0/0.22)] ring-1 ring-inset ring-white/25 ${SKIN[card.kind]}`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_30%,rgb(255_255_255/0.22)_45%,transparent_60%)]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full border-[28px] border-white/10"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-4 -top-8 size-40 rounded-full border-[18px] border-white/10"
              />
              <motion.img
                src={mascotArt(card.kind)}
                alt=""
                aria-hidden="true"
                draggable={false}
                animate={{ y: [0, -5, 0], rotate: [-3, 3, -3] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute right-3 top-[58px] h-[84px] w-[92px] select-none object-contain drop-shadow-[0_8px_10px_rgb(0_0_0/0.35)]"
              />
              <div className="relative flex h-7 items-center gap-2">
                <span aria-hidden="true" className="text-[18px] leading-none">
                  {card.flag}
                </span>
                <span className="min-w-0 truncate text-[13px] font-bold uppercase tracking-[0.08em]">
                  {card.location}
                </span>
                <span className="ml-auto shrink-0 rounded-full bg-black/25 px-2.5 py-0.5 text-[11px] font-semibold">
                  {STATUS[card.kind]}
                  {card.timeLabel ? ` · ${card.timeLabel}` : ""}
                </span>
              </div>
              <div className="relative mt-3 flex items-center gap-2.5" aria-hidden="true">
                <span className="relative grid h-[30px] w-[42px] place-items-center overflow-hidden rounded-md bg-gradient-to-br from-[#f6e3a1] to-[#c9a24a] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.2)]">
                  <i className="absolute inset-x-0 top-1/2 h-px bg-black/25" />
                  <i className="absolute inset-y-0 left-1/3 w-px bg-black/25" />
                  <i className="absolute inset-y-0 left-2/3 w-px bg-black/25" />
                  <i className="size-3 rounded-[3px] border border-black/30" />
                </span>
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] opacity-80">
                  eSIM
                </span>
              </div>
              <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <b className="block text-[26px] font-extrabold leading-none tracking-[0.04em] tabular-nums [text-shadow:0_1px_0_rgb(0_0_0/0.25)]">
                    {card.headline}
                  </b>
                  <span className="mt-1 block truncate text-[11px] font-medium uppercase tracking-[0.12em] opacity-85">
                    {card.caption}
                  </span>
                  {card.percent !== null && (
                    <div
                      role="progressbar"
                      aria-valuenow={card.percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Sisa kuota eSIM ${card.location}`}
                      className="mt-2 h-1 w-32 overflow-hidden rounded-full bg-black/25"
                    >
                      <motion.i
                        className="block h-full rounded-full bg-white"
                        initial={{ width: 0 }}
                        animate={{ width: `${card.percent}%` }}
                        transition={{ duration: 0.9, ease: "easeOut", delay: 0.2 }}
                      />
                    </div>
                  )}
                </div>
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
