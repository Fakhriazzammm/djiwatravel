import { useEffect, useState } from "react";
import {
  getMemberFirstySubscription,
  stopMemberFirstySubscription,
} from "@/lib/firsty-subscriptions.fn";

type Sub = Awaited<ReturnType<typeof getMemberFirstySubscription>>;
const LABEL: Record<string, string> = {
  pending: "Menunggu eSIM dipakai",
  active: "Aktif",
  suspended: "Dijeda",
  terminated: "Berhenti",
};
const day = (iso: string) =>
  new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });

/** Customer's own data subscription on this eSIM: status, next renewal, the open invoice, and a stop button. */
export function EsimSubscriptionNote({ orderId }: { orderId: string }) {
  const [sub, setSub] = useState<Sub>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = () =>
    getMemberFirstySubscription({ data: { orderId } }).then(setSub, () => setSub(null));
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);
  if (!sub) return null;
  const stop = async () => {
    if (
      !window.confirm(
        "Hentikan perpanjangan? Kuota tetap bisa dipakai sampai periode ini berakhir.",
      )
    )
      return;
    setBusy(true);
    setError(null);
    try {
      await stopMemberFirstySubscription({ data: { orderId } });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menghentikan langganan");
    } finally {
      setBusy(false);
    }
  };
  const ending = sub.status === "terminated";
  return (
    <section
      className="mt-2.5 rounded-2xl bg-surface px-4 py-3 text-[13px]"
      data-testid="esim-subscription"
    >
      <div className="font-medium">{sub.planName}</div>
      <div className="text-muted-foreground">
        {LABEL[sub.status] ?? sub.status}
        {sub.nextRenewalAt && !ending ? ` · perpanjang ${day(sub.nextRenewalAt)}` : ""}
        {ending && sub.periodEndsAt ? ` · kuota sampai ${day(sub.periodEndsAt)}` : ""}
      </div>
      {sub.invoice && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-secondary px-3 py-2">
          <span>
            Tagihan Rp{sub.invoice.amountIdr.toLocaleString("id-ID")} · jatuh tempo{" "}
            {day(sub.invoice.dueAt)}
          </span>
          <a
            href={sub.invoice.paymentUrl}
            className="min-h-9 shrink-0 rounded-lg bg-brand-red px-3 py-2 text-xs font-semibold text-white"
          >
            Bayar
          </a>
        </div>
      )}
      {!ending && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void stop()}
          className="mt-2 text-xs text-muted-foreground underline disabled:opacity-50"
        >
          Hentikan perpanjangan
        </button>
      )}
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </section>
  );
}
