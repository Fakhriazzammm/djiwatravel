import { ChevronRight } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { EsimQuickBuyPanel } from "@/components/esim-quick-buy-panel";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

export type QuickSheetDestination = { code: string; flag: string; nameId: string };

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Bottom sheet opened from the eSIM tile, the "next step" card and the destination photos. It
 * keeps the quick-buy contract (destination chips, then the two server-chosen picks with Admin
 * pins) and hands "Beli" to the Home checkout sheet. The full catalogue and the trip-length slider
 * stay on the destination page, one tap away.
 */
export function HomeEsimQuickSheet({
  open,
  initialCode,
  destinations,
  bundleChip,
  onClose,
  onBuy,
}: {
  open: boolean;
  initialCode: string | null;
  destinations: QuickSheetDestination[];
  bundleChip: { regionCount: number; fromPriceIdr: number } | null;
  onClose: () => void;
  onBuy: (packageCode: string) => void;
}) {
  const [code, setCode] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCode(initialCode ?? destinations[0]?.code ?? null);
    // Re-seed only when the sheet opens or the requested destination changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialCode]);

  const selected = destinations.find((item) => item.code === code) ?? null;

  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()}>
      <SheetContent
        side="bottom"
        className="mx-auto flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border-border/70 bg-background px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-5"
      >
        <SheetHeader className="mb-3 shrink-0 pr-10 text-left">
          <SheetTitle className="text-[17px]">Mau ke mana berikutnya?</SheetTitle>
          <SheetDescription className="text-[12px]">
            Pilih tujuan, dua paket pilihan langsung muncul.
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div
            role="group"
            aria-label="Pilih tujuan"
            className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {destinations.map((destination) => {
              const active = destination.code === code;
              return (
                <button
                  key={destination.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCode(destination.code)}
                  className={`tap flex min-h-8 shrink-0 items-center gap-1.5 rounded-full py-1 pl-2 pr-3 text-xs font-semibold ${FOCUS} ${
                    active
                      ? "bg-brand-red-soft text-brand-red shadow-[inset_0_0_0_2px_var(--color-brand-red)]"
                      : "bg-secondary"
                  }`}
                >
                  <span className="text-[15px] leading-none" aria-hidden="true">
                    {destination.flag}
                  </span>
                  {destination.nameId}
                </button>
              );
            })}
            {bundleChip && (
              <Link
                to="/esim/finder"
                hash="multi-negara"
                onClick={onClose}
                aria-label={`Paket eSIM multi-negara, mulai Rp${bundleChip.fromPriceIdr.toLocaleString("id-ID")}`}
                className={`tap flex min-h-8 shrink-0 items-center gap-1.5 rounded-full bg-secondary py-1 pl-2 pr-3 text-xs font-semibold ${FOCUS}`}
              >
                <span aria-hidden="true">🌏</span>
                Multi-negara
              </Link>
            )}
          </div>
          {selected ? (
            <>
              <EsimQuickBuyPanel
                key={selected.code}
                destination={selected}
                onBuy={(packageCode) => {
                  onClose();
                  onBuy(packageCode);
                }}
              />
              <Link
                to="/destination/$code"
                params={{ code: selected.code.toLowerCase() }}
                search={{ availability: "all" }}
                onClick={onClose}
                className={`tap mt-2 flex min-h-11 items-center justify-between rounded-xl bg-secondary px-3 text-[13px] font-semibold ${FOCUS}`}
              >
                Pilih sesuai jumlah hari di {selected.nameId}
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            </>
          ) : (
            <p className="py-3 text-center text-[13px] text-muted-foreground">
              Belum ada tujuan yang bisa dibeli cepat.
            </p>
          )}
          <Link
            to="/esim/finder"
            onClick={onClose}
            className={`tap mt-2 flex min-h-11 items-center justify-center text-[13px] font-semibold text-brand-red ${FOCUS}`}
          >
            Semua paket eSIM
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}
