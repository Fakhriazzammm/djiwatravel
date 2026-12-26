import { useEffect, useState } from "react";
import {
  getMemberFirstySubscription,
  startMemberFirstySubscription,
} from "@/lib/firsty-subscriptions.fn";

type Sub = Awaited<ReturnType<typeof getMemberFirstySubscription>>;
const LABEL: Record<string, string> = {
  pending: "Menunggu eSIM aktif",
  active: "Aktif",
  suspended: "Dijeda",
};

/** Customer's own data subscription on this eSIM: status and next renewal, read-only. */
export function EsimSubscriptionNote({ orderId }: { orderId: string }) {
  const [state, setState] = useState<Sub>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getMemberFirstySubscription({ data: { orderId } }).then(setState, () => setState(null));
  }, [orderId]);
  if (!state) return null;
  const sub = state.subscription;
  const start = async (planReference: string) => {
    setBusy(planReference);
    setError(null);
    try {
      const out = await startMemberFirstySubscription({ data: { orderId, planReference } });
      window.location.href = out.paymentUrl;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal membuat tagihan");
      setBusy(null);
    }
  };
  if (!sub) {
    if (state.offers.length === 0) return null;
    return (
      <section
        className="mt-2.5 rounded-2xl bg-surface px-4 py-3 text-[13px]"
        data-testid="esim-subscription-offers"
      >
        <div className="font-medium">Langganan data</div>
        <div className="text-muted-foreground">
          Kuota baru otomatis tiap periode, tanpa beli ulang.
        </div>
        <ul className="mt-2 space-y-2">
          {state.offers.map((o) => (
            <li
              key={o.planReference}
              className="flex items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2"
            >
              <span>
                {o.name}
                <span className="block text-xs text-muted-foreground">
                  Rp{o.priceIdr.toLocaleString("id-ID")} /{" "}
                  {o.renewalUnit === "month" ? "bulan" : `${o.renewalCount} hari`}
                </span>
              </span>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() =>
                  o.paymentUrl ? (window.location.href = o.paymentUrl) : void start(o.planReference)
                }
                className="min-h-9 shrink-0 rounded-lg bg-brand-red px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {busy === o.planReference
                  ? "Memproses…"
                  : o.paymentUrl
                    ? "Lanjut bayar"
                    : "Aktifkan"}
              </button>
            </li>
          ))}
        </ul>
        {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      </section>
    );
  }
  return (
    <section
      className="mt-2.5 rounded-2xl bg-surface px-4 py-3 text-[13px]"
      data-testid="esim-subscription"
    >
      <div className="font-medium">{sub.planName}</div>
      <div className="text-muted-foreground">
        {LABEL[sub.status] ?? sub.status}
        {sub.nextRenewalAt
          ? ` · perpanjang ${new Date(sub.nextRenewalAt).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}`
          : ""}
      </div>
      {sub.invoice && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2">
          <span>
            Tagihan Rp{sub.invoice.amountIdr.toLocaleString("id-ID")} · jatuh tempo{" "}
            {new Date(sub.invoice.dueAt).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "short",
            })}
          </span>
          <a
            href={sub.invoice.paymentUrl}
            className="min-h-9 shrink-0 rounded-lg bg-brand-red px-3 py-2 text-xs font-semibold text-white"
          >
            Bayar
          </a>
        </div>
      )}
    </section>
  );
}
