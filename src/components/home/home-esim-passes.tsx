import { ChevronRight, Plus, QrCode } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { destinationArt } from "@/lib/destination-art";
import { buildEsimWalletCards, type EsimWalletKind } from "@/lib/esim-home-wallet";
import { canTopup } from "@/lib/esim-topup";
import type { Order } from "@/lib/orders";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const PRIMARY = `tap flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-red text-[13px] font-semibold text-white ${FOCUS}`;

const STATUS: Record<EsimWalletKind, [string, string]> = {
  low: ["Kuota menipis", "bg-brand-red-soft text-brand-red"],
  active: ["Aktif", "bg-success/15 text-success"],
  ready: ["Siap dipasang", "bg-brand-red-soft text-brand-red"],
  pending: ["Diproses", "bg-amber-100 text-amber-800"],
  expired: ["Berakhir", "bg-secondary text-muted-foreground"],
};

/**
 * "eSIM kamu" on Home: the most urgent eSIM as one quota card with its next action and QR. The
 * rest of the list lives in /my-esim. Renders nothing without eSIMs, so Home needs no empty state.
 */
export function HomeEsimPasses({
  orders,
  lowQuotaPercent,
}: {
  orders: Order[] | null;
  lowQuotaPercent: number;
}) {
  if (orders === null) return null;
  // A top-up is data on an eSIM already counted, never an eSIM of its own.
  const own = orders.filter((o) => !o.topupForOrderId);
  const all = buildEsimWalletCards(own, Date.now(), lowQuotaPercent);
  const top = all[0];
  if (!top) return null;
  const order = own.find((o) => o.id === top.id)!;
  const [statusText, statusTone] = STATUS[top.kind];
  const art = destinationArt(order.locationCodes?.[0]).src;
  const usable = top.kind === "active" || top.kind === "low" || top.kind === "ready";
  const waiting = all.filter((card) => card.kind === "pending" && card.id !== top.id).length;

  return (
    <section aria-labelledby="home-esim-title" data-testid="home-esim-passes">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="home-esim-title" className="text-[15px] font-bold tracking-[-0.01em]">
          eSIM kamu
        </h2>
        <Link
          to="/my-esim"
          className={`tap flex min-h-8 items-center gap-0.5 text-[13px] font-semibold text-brand-red ${FOCUS}`}
        >
          {all.length > 1 ? `Semua (${all.length})` : "Kelola"}
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="rounded-[20px] bg-surface p-3">
        <Link to="/my-esim" className={`tap block ${FOCUS}`}>
          <div className="flex items-center gap-2.5">
            {art ? (
              <img src={art} alt="" className="size-9 shrink-0 object-contain" />
            ) : (
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center text-lg">
                {top.flag}
              </span>
            )}
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">
              {top.flag} {top.location}
            </span>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusTone}`}
            >
              {statusText}
            </span>
          </div>
          <p className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[22px] font-bold leading-none tracking-tight tabular-nums">
              {top.headline}
            </span>
            <span className="truncate text-[12px] text-muted-foreground">{top.caption}</span>
          </p>
          {usable && top.percent !== null && (
            <div
              aria-hidden="true"
              className="mt-2 h-1.5 overflow-hidden rounded-full bg-foreground/10"
            >
              <span
                className={`block h-full ${top.tone === "low" ? "bg-brand-red" : "bg-success"}`}
                style={{ width: `${Math.min(100, Math.max(0, top.percent))}%` }}
              />
            </div>
          )}
          {top.timeLabel && (
            <p className="mt-1 text-[11px] text-muted-foreground">{top.timeLabel}</p>
          )}
        </Link>

        <div className="mt-2.5 flex gap-2">
          {top.kind === "pending" ? (
            <Link to="/order/$id" params={{ id: top.id }} className={PRIMARY}>
              {top.action.label}
            </Link>
          ) : top.kind === "ready" ? (
            <Link
              to="/my-esim/$id"
              params={{ id: top.id }}
              search={{ tab: "guide" }}
              className={PRIMARY}
            >
              <QrCode className="size-4" aria-hidden="true" /> Pasang eSIM
            </Link>
          ) : canTopup(order, order.status) ? (
            <Link
              to="/my-esim/$id"
              params={{ id: top.id }}
              search={{ topup: "1" }}
              className={PRIMARY}
            >
              <Plus className="size-4" aria-hidden="true" /> Tambah kuota
            </Link>
          ) : (
            <Link to="/my-esim" search={{ tab: "topup" }} className={PRIMARY}>
              <Plus className="size-4" aria-hidden="true" /> Isi ulang
            </Link>
          )}
          {(top.kind === "active" || top.kind === "low") && (
            <Link
              to="/my-esim/$id"
              params={{ id: top.id }}
              search={{ tab: "guide" }}
              className={`tap flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-secondary px-4 text-[13px] font-semibold ${FOCUS}`}
            >
              <QrCode className="size-4" aria-hidden="true" /> QR
            </Link>
          )}
        </div>
      </div>
      {waiting > 0 && (
        <Link
          to="/my-esim"
          className={`tap mt-2 flex min-h-10 items-center justify-between rounded-xl bg-surface px-3 text-[12px] font-medium ${FOCUS}`}
        >
          <span>{waiting} eSIM lagi sedang disiapkan</span>
          <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}
