import { validityLabelFor } from "@/lib/package-view";
import { AffiliateShareButton } from "@/components/affiliate-share-button";
import { ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getHomeQuickPackages } from "@/lib/home-quick-packages.fn";
import type { QuickPackagePick, QuickPackageTag } from "@/lib/home-quick-packages";
import { packageDataLabel } from "@/lib/package-copy";
import { pricePerDay } from "@/lib/package-picker";
import type { ViewPackage } from "@/lib/package-view";

function StockPill({ pkg }: { pkg: ViewPackage }) {
  return pkg.sellable ? (
    <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
      Ready
    </span>
  ) : (
    <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
      Dikirim 24 jam
    </span>
  );
}

const rupiah = (value: number) => `Rp${value.toLocaleString("id-ID")}`;

const TAG: Record<QuickPackageTag, { label: string; className: string }> = {
  best_seller: { label: "Terlaris", className: "text-[#A86400]" },
  best_deal: { label: "Favorit", className: "text-[#1B7A3D]" },
};

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | {
      kind: "ready";
      code: string;
      picks: QuickPackagePick[];
      preorderPicks: ViewPackage[];
      morePicks: ViewPackage[];
      stockPending: boolean;
      total: number;
      fromPriceIdr: number | null;
    };

/**
 * The two packages offered right under the destination chips: Terlaris (10 GB) and Favorit
 * (20 GB) — the same curated picks the destination page badges use — with sales/value as fallback. Chosen by
 * the server (Admin pins first, then sales and price per day). Selecting one and tapping "Beli"
 * opens the checkout sheet; the full catalogue stays on the destination page.
 */
export function EsimQuickBuyPanel({
  destination,
  onBuy,
}: {
  destination: { code: string; nameId: string };
  onBuy: (packageCode: string) => void;
}) {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [selected, setSelected] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const code = destination.code;

  useEffect(() => {
    let live = true;
    setState({ kind: "loading" });
    setSelected(null);
    getHomeQuickPackages({ data: code }).then(
      (data) => {
        if (!live) return;
        if (!data) {
          setState({ kind: "error" });
          return;
        }
        setState({
          kind: "ready",
          code,
          picks: data.picks,
          preorderPicks: data.preorderPicks ?? [],
          morePicks: data.morePicks ?? [],
          stockPending: data.stockPending,
          total: data.total,
          fromPriceIdr: data.fromPriceIdr,
        });
        setSelected(data.picks[0]?.pkg.packageCode ?? data.preorderPicks?.[0]?.packageCode ?? null);
      },
      () => {
        if (live) setState({ kind: "error" });
      },
    );
    return () => {
      live = false;
    };
  }, [code, attempt]);

  const chosen =
    state.kind === "ready"
      ? (state.picks.find((pick) => pick.pkg.packageCode === selected)?.pkg ??
        state.preorderPicks.find((pkg) => pkg.packageCode === selected) ??
        null)
      : null;

  return (
    <div
      data-testid="esim-quick-buy-panel"
      role="region"
      aria-label={`Paket eSIM ${destination.nameId}`}
      className="mt-3"
    >
      {state.kind === "loading" && (
        <div aria-busy="true" aria-label="Memuat paket" className="flex gap-2">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="h-[92px] flex-1 animate-pulse rounded-2xl bg-secondary motion-reduce:animate-none"
            />
          ))}
        </div>
      )}

      {state.kind === "error" && (
        <div
          role="alert"
          className="rounded-2xl bg-secondary p-3 text-[13px] text-muted-foreground"
        >
          <p>Paket belum dapat dimuat. Tidak ada pesanan yang dibuat.</p>
          <button
            type="button"
            onClick={() => setAttempt((value) => value + 1)}
            className="tap mt-2 min-h-11 rounded-xl bg-brand-red px-4 font-semibold text-white"
          >
            Coba lagi
          </button>
        </div>
      )}

      {state.kind === "ready" && state.picks.length === 0 && state.preorderPicks.length === 0 && (
        <div className="rounded-2xl bg-secondary p-3 text-[13px] text-muted-foreground">
          <p>
            {state.stockPending
              ? "Stok sedang diperiksa. Coba lagi sebentar."
              : "Belum ada paket yang bisa dibeli untuk destinasi ini."}
          </p>
          <Link
            to="/destination/$code"
            params={{ code: state.code.toLowerCase() }}
            search={{ availability: "all" }}
            className="tap mt-1 flex min-h-11 items-center font-semibold text-brand-red"
          >
            Lihat halaman destinasi
          </Link>
        </div>
      )}

      {state.kind === "ready" && (state.picks.length > 0 || state.preorderPicks.length > 0) && (
        <>
          {state.picks.length > 0 && (
            <div role="radiogroup" aria-label="Pilih paket" className="flex gap-2">
              {state.picks.map((pick) => {
                const checked = pick.pkg.packageCode === selected;
                const tag = TAG[pick.tag];
                return (
                  <button
                    key={pick.pkg.packageCode}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => setSelected(pick.pkg.packageCode)}
                    className={`tap min-w-0 flex-1 rounded-2xl border-2 px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      checked
                        ? "border-brand-red bg-brand-red-soft/40"
                        : "border-border/60 bg-secondary/60"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-1">
                      <span className={`text-[11px] font-extrabold ${tag.className}`}>
                        {tag.label}
                      </span>
                      <StockPill pkg={pick.pkg} />
                    </span>
                    <span className="mt-1.5 block truncate text-[22px] font-extrabold leading-none tracking-[-0.03em]">
                      {packageDataLabel(pick.pkg).replace(/ data$/, "")}
                    </span>
                    <span className="mt-1 block text-[12px] text-muted-foreground">
                      {validityLabelFor(pick.pkg)}
                    </span>
                    <span className="mt-1.5 block text-[15px] font-extrabold tabular-nums leading-tight">
                      {rupiah(pick.pkg.priceIdr)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          {[...state.preorderPicks, ...state.morePicks].length > 0 && (
            <div className="mt-2 space-y-1.5" role="radiogroup" aria-label="Pilihan lain">
              {[...state.preorderPicks, ...state.morePicks].map((pkg) => (
                <button
                  key={pkg.packageCode}
                  type="button"
                  role="radio"
                  aria-checked={pkg.packageCode === selected}
                  onClick={() => setSelected(pkg.packageCode)}
                  className={`tap flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${pkg.packageCode === selected ? "border-brand-red bg-brand-red-soft/40" : "border-border/60 bg-secondary/60"}`}
                >
                  <span className="min-w-0 truncate font-semibold">
                    <span className="mr-1.5">
                      <StockPill pkg={pkg} />
                    </span>
                    {packageDataLabel(pkg)} · {validityLabelFor(pkg)}
                  </span>
                  <span className="shrink-0 font-bold tabular-nums">{rupiah(pkg.priceIdr)}</span>
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            disabled={!chosen}
            aria-haspopup="dialog"
            onClick={() => chosen && onBuy(chosen.packageCode)}
            className="tap mt-3 flex min-h-12 w-full items-center justify-between rounded-2xl bg-brand-red px-4 text-[14px] font-bold text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span>
              {chosen?.preorderAvailable && !chosen.sellable ? "Lanjut pre-order" : "Beli sekarang"}
            </span>
            <span className="tabular-nums">{chosen ? rupiah(chosen.priceIdr) : ""}</span>
          </button>
          {chosen ? (
            <AffiliateShareButton
              packageCode={chosen.packageCode}
              label="Bagikan & dapat komisi"
              path={`/plan/${chosen.packageCode}`}
              title={`eSIM ${destination.nameId} ${packageDataLabel(chosen)}`}
              className="tap mt-1 flex min-h-11 w-full items-center justify-center gap-1.5 text-[13px] font-semibold text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          ) : null}
          <Link
            to="/destination/$code"
            params={{ code: destination.code.toLowerCase() }}
            search={{ availability: "all" }}
            aria-label={`Lihat semua paket eSIM ${destination.nameId}: harga dan kuota`}
            className="tap mt-1 flex min-h-11 w-full items-center justify-between px-1 text-[13px] font-semibold text-brand-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>
              {(state.total ?? 0) > 0
                ? `Lihat ${state.total} paket eSIM ${destination.nameId}`
                : `Lihat paket eSIM ${destination.nameId}`}
              {state.fromPriceIdr != null && (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · mulai {rupiah(state.fromPriceIdr)}
                </span>
              )}
            </span>
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </>
      )}
    </div>
  );
}
