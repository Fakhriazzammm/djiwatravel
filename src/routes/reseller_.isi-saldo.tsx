import { errorMessage } from "@/lib/error-message";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BackBar, Page } from "@/components/shell";
import { beginDjiwaPayTopup, resetDjiwaPayTopupIdempotency } from "@/lib/djiwa-pay-topup-client";
import { getCustomerWallet } from "@/lib/customer-wallet.fn";
import { useBetterAuthUser } from "@/lib/use-better-auth-user";
import { rupiah } from "@/lib/pricing";

export const Route = createFileRoute("/reseller_/isi-saldo")({
  head: () => ({
    meta: [{ title: "Isi saldo deposit — Djiwa Travel" }, { name: "robots", content: "noindex" }],
  }),
  component: TopupPage,
});

const MIN = 100_000;
const CHIPS = [100_000, 250_000, 500_000, 1_000_000];

function TopupPage() {
  const { user } = useBetterAuthUser();
  const [amount, setAmount] = useState(250_000);
  const [balance, setBalance] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getCustomerWallet({ data: { scope: "all" } } as never)
      .then((w) =>
        setBalance(
          Number((w as { wallet?: { available_balance?: number } }).wallet?.available_balance ?? 0),
        ),
      )
      .catch(() => undefined);
  }, []);
  const low = amount < MIN;
  const pay = async () => {
    if (!user || low || busy) return;
    setBusy(true);
    setError(null);
    try {
      // Every click is a new invoice; a stored key from an earlier attempt is rejected as a duplicate.
      resetDjiwaPayTopupIdempotency(user.id);
      const t = await beginDjiwaPayTopup(amount, user.id);
      window.location.href = t.invoice_url;
    } catch (e) {
      setError(errorMessage(e, "Top up gagal. Coba lagi."));
      setBusy(false);
    }
  };
  return (
    <Page>
      <BackBar title="Isi saldo deposit" fallbackTo="/reseller" />
      <p className="mb-3 text-[12px] text-muted-foreground">
        Minimal {rupiah(MIN)}. Saldo dipakai untuk pesanan eSIM dan domain.
      </p>
      <div className="space-y-3">
        <section className="space-y-2.5 rounded-2xl bg-card p-3">
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Nominal
          </p>
          <div className="grid grid-cols-2 gap-2">
            {CHIPS.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setAmount(v)}
                className={`min-h-11 rounded-xl border-[1.5px] text-[14px] font-semibold ${amount === v ? "border-brand-red bg-red-50 text-brand-red" : "border-border bg-background"}`}
              >
                {rupiah(v)}
              </button>
            ))}
          </div>
          <label htmlFor="amt" className="text-[12px] font-semibold text-muted-foreground">
            Atau ketik nominal
          </label>
          <div
            className={`flex min-h-11 items-center gap-1.5 rounded-xl border-[1.5px] px-3 ${low ? "border-red-600" : "border-border"}`}
          >
            <span className="text-[15px] text-muted-foreground">Rp</span>
            <input
              id="amt"
              inputMode="numeric"
              className="min-w-0 flex-1 bg-transparent text-[16px] font-semibold outline-none"
              value={amount ? amount.toLocaleString("id-ID") : ""}
              onChange={(e) => setAmount(Number(e.target.value.replace(/[^0-9]/g, "")) || 0)}
            />
          </div>
          {low && <p className="text-[12px] text-red-700">Nominal minimal {rupiah(MIN)}.</p>}
        </section>
        <section className="space-y-1.5 rounded-2xl bg-card p-3 text-[13px]">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Saldo sekarang</span>
            <span>{balance === null ? "—" : rupiah(balance)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Top-up</span>
            <span>{rupiah(amount)}</span>
          </div>
          <div className="h-px bg-border/60" />
          <div className="flex justify-between font-bold">
            <span>Saldo setelah top-up</span>
            <span>{rupiah((balance ?? 0) + (low ? 0 : amount))}</span>
          </div>
        </section>
        <p className="rounded-xl bg-amber-50 p-3 text-[12px] leading-snug text-amber-900">
          Saldo deposit dipakai untuk membeli eSIM dan domain, dan tidak bisa ditarik. Hanya Saldo
          penjualan yang bisa ditarik.
        </p>
        {error && (
          <p role="alert" className="text-[13px] text-red-700">
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={low || busy || !user}
          onClick={pay}
          className="min-h-12 w-full rounded-xl bg-brand-red text-[15px] font-semibold text-white disabled:opacity-50"
        >
          {busy ? "Membuka pembayaran…" : "Bayar dengan QRIS"}
        </button>
        <p className="text-center text-[11px] text-muted-foreground">
          Saldo masuk otomatis setelah pembayaran terkonfirmasi.
        </p>
      </div>
    </Page>
  );
}
