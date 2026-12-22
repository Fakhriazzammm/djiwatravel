import { useEffect, useRef, useState } from "react";
import { ChevronRight, Loader2, TicketPercent, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { checkVoucher, listCheckoutVouchers } from "@/lib/voucher.fn";
import { rupiah } from "@/lib/pricing";
import type { CheckoutVoucher } from "@/lib/voucher";
import { group, label } from "@/components/shell";

const endLabel = (iso: string | null) =>
  iso
    ? `Berlaku s.d. ${new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}`
    : null;

/**
 * "Voucher diskon" on checkout: the best voucher for this package up front, the rest in a sheet,
 * and a field for a typed code. The server re-checks everything when the order is created, so
 * this only previews the discount.
 */
export function CheckoutVoucherPicker({
  packageCode,
  email,
  applied,
  onApply,
}: {
  packageCode: string;
  email: string;
  applied: CheckoutVoucher | null;
  onApply: (voucher: CheckoutVoucher | null) => void;
}) {
  const [vouchers, setVouchers] = useState<CheckoutVoucher[] | null>(null);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [codeError, setCodeError] = useState("");
  // Best voucher is applied once per package; after the customer removes it, it stays removed.
  const autoApplied = useRef(false);
  const onApplyRef = useRef(onApply);
  onApplyRef.current = onApply;

  useEffect(() => {
    let cancelled = false;
    autoApplied.current = false;
    listCheckoutVouchers({ data: { packageCode } })
      .then((res) => {
        if (cancelled) return;
        setVouchers(res.vouchers);
        const best = res.vouchers.find((v) => !v.blockedReason);
        if (best && !autoApplied.current) {
          autoApplied.current = true;
          onApplyRef.current(best);
        }
      })
      .catch(() => !cancelled && setVouchers([]));
    return () => {
      cancelled = true;
    };
  }, [packageCode]);

  const pick = (voucher: CheckoutVoucher) => {
    onApply(voucher);
    setOpen(false);
    setCodeError("");
  };

  const submitCode = async () => {
    if (!code.trim() || checking) return;
    setChecking(true);
    setCodeError("");
    try {
      const res = await checkVoucher({ data: { code, packageCode, email: email.trim() } });
      if (res.ok) {
        pick(res.voucher);
        setCode("");
      } else setCodeError(res.message);
    } catch {
      setCodeError("Voucher belum bisa dicek. Coba lagi.");
    } finally {
      setChecking(false);
    }
  };

  const best = vouchers?.find((v) => !v.blockedReason) ?? null;
  // Nothing to offer and nothing applied: still allow a typed code, but keep it to one quiet row.
  return (
    <>
      <h2 className={`${label} mt-4`}>Voucher diskon</h2>
      {applied ? (
        <div className="mt-2 flex items-center gap-3 rounded-2xl border border-primary/40 bg-primary/5 p-3">
          <TicketPercent className="size-5 shrink-0 text-primary" strokeWidth={1.7} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{applied.title}</p>
            <p className="text-xs font-semibold text-primary">
              Hemat {rupiah(applied.discountIdr)} · {applied.code}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              autoApplied.current = true;
              onApply(null);
            }}
            aria-label="Lepas voucher"
            className="flex size-8 items-center justify-center rounded-full bg-background text-muted-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <div className={`${group} mt-2`}>
          {best && (
            <div className="flex items-center gap-3 p-3">
              <TicketPercent className="size-5 shrink-0 text-primary" strokeWidth={1.7} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">Voucher terbaik untukmu</p>
                <p className="truncate text-xs font-semibold text-primary">
                  {best.title} · hemat {rupiah(best.discountIdr)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => pick(best)}
                className="shrink-0 rounded-full border border-primary px-3.5 py-1 text-xs font-semibold text-primary"
              >
                Pakai
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex w-full items-center justify-between p-3 text-left text-sm"
          >
            <span className={best ? "" : "text-muted-foreground"}>
              {vouchers === null
                ? "Memuat voucher…"
                : vouchers.length > 1 || (vouchers.length === 1 && !best)
                  ? "Lihat voucher lainnya"
                  : "Punya kode voucher?"}
            </span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
        </div>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3 sm:rounded-t-[28px]"
        >
          <div
            className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-muted-foreground/25"
            aria-hidden="true"
          />
          <SheetTitle className="text-base">Voucher diskon</SheetTitle>
          <SheetDescription className="sr-only">Pilih voucher atau masukkan kode.</SheetDescription>

          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void submitCode();
            }}
          >
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Masukkan kode voucher"
              aria-label="Kode voucher"
              autoCapitalize="characters"
              className="h-10 min-w-0 flex-1 rounded-xl bg-secondary px-3 text-sm outline-none"
            />
            <button
              type="submit"
              disabled={!code.trim() || checking}
              className="inline-flex h-10 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-40"
            >
              {checking ? <Loader2 className="size-4 animate-spin" /> : "Pakai"}
            </button>
          </form>
          {codeError && (
            <p role="alert" className="mt-2 px-1 text-xs text-destructive">
              {codeError}
            </p>
          )}

          <ul className="mt-3 space-y-2">
            {(vouchers ?? []).map((v) => (
              <li key={v.code}>
                <button
                  type="button"
                  disabled={Boolean(v.blockedReason)}
                  onClick={() => pick(v)}
                  className="flex w-full items-start gap-3 rounded-2xl border border-border p-3 text-left disabled:opacity-55"
                >
                  <TicketPercent
                    className="mt-0.5 size-5 shrink-0 text-primary"
                    strokeWidth={1.7}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{v.title}</span>
                    <span className="block text-xs font-semibold text-primary">{v.valueLabel}</span>
                    {v.description && (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {v.description}
                      </span>
                    )}
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {[
                        v.minSpendIdr > 0 ? `Min. ${rupiah(v.minSpendIdr)}` : null,
                        endLabel(v.endsAt),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {v.blockedReason && (
                      <span className="mt-1 block text-xs font-medium text-destructive">
                        {v.blockedReason}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
            {vouchers?.length === 0 && (
              <li className="px-1 py-4 text-center text-sm text-muted-foreground">
                Belum ada voucher untuk paket ini.
              </li>
            )}
          </ul>
        </SheetContent>
      </Sheet>
    </>
  );
}
