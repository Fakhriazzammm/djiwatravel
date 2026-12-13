import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { OrderTimeline } from "@/components/shopper/order-timeline";
import { BackBar, Page, btnPrimary } from "@/components/shell";
import { ShopperNav } from "@/components/shopper/shopper-nav";
import { trackShoppingOrder } from "@/lib/personal-shopper.fn";
import { ORDER_STATUS_LABEL, orderEstimate, type ShopperOrderStatus } from "@/lib/personal-shopper";

type Tracked = Awaited<ReturnType<typeof trackShoppingOrder>>;

export const Route = createFileRoute("/titip-belanja/pesanan/lacak")({
  head: () => ({
    meta: [
      { title: "Lacak Pesanan Titip Belanja | Djiwa Travel" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { kode?: string } =>
    typeof s["kode"] === "string" ? { kode: s["kode"].slice(0, 20) } : {},
  component: TrackOrder,
});

const input =
  "min-h-11 w-full rounded-xl border border-border/70 bg-surface px-3 text-[14px] outline-none focus:border-brand-red focus:ring-2 focus:ring-brand-red/15";

function TrackOrder() {
  const { kode } = Route.useSearch();
  const [code, setCode] = useState(kode ?? "");
  const [last4, setLast4] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<Tracked | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setOrder(await trackShoppingOrder({ data: { code, last4 } }));
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : "Pesanan belum bisa dicari.");
    } finally {
      setBusy(false);
    }
  }

  const status = order?.status as ShopperOrderStatus | undefined;
  const estimate =
    order && status ? orderEstimate({ status, paidAt: order.paidAt, events: order.events }) : null;
  const fmt = (iso: string) =>
    new Date(iso).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <Page tabs={false}>
      <ShopperNav active="orders" />
      <BackBar title="Lacak pesanan" fallbackTo="/titip-belanja/pesanan" />
      <form onSubmit={submit} className="ios-group mt-2 space-y-2 p-3">
        <label className="block text-[12px] font-semibold" htmlFor="track-code">
          Kode pesanan
        </label>
        <input
          id="track-code"
          className={input}
          placeholder="TB-000123"
          autoCapitalize="characters"
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          required
        />
        <label className="block text-[12px] font-semibold" htmlFor="track-last4">
          4 digit terakhir WhatsApp penerima
        </label>
        <input
          id="track-last4"
          className={input}
          placeholder="1234"
          inputMode="numeric"
          maxLength={4}
          autoComplete="off"
          value={last4}
          onChange={(e) => setLast4(e.target.value.replace(/\D/g, ""))}
          required
        />
        {error && (
          <p role="alert" className="text-[12px] text-brand-red">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy || last4.length !== 4}
          className={`${btnPrimary} w-full disabled:opacity-60`}
        >
          {busy ? "Mencari…" : "Lacak"}
        </button>
      </form>

      {order && status && (
        <section className="ios-group mt-3 p-3" aria-label="Hasil pelacakan">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] text-muted-foreground">Pesanan</p>
              <p className="text-[16px] font-bold">{order.code}</p>
            </div>
            <span className="rounded-full bg-brand-red/10 px-2.5 py-1 text-[11px] font-bold text-brand-red">
              {ORDER_STATUS_LABEL[status]}
            </span>
          </div>
          {status === "CANCELLED" || status === "EXPIRED" ? (
            <p className="text-[13px] text-muted-foreground">Pesanan ini tidak dilanjutkan.</p>
          ) : status === "PAYMENT_PENDING" ? (
            <p className="text-[13px] text-muted-foreground">
              Menunggu pembayaran. Timeline mulai setelah pesanan dibayar.
            </p>
          ) : (
            <>
              {estimate && (
                <div className="mb-3">
                  <p className="text-[11px] font-semibold text-muted-foreground">
                    {estimate.caption}
                  </p>
                  <p className="text-[22px] font-extrabold leading-tight tracking-tight text-brand-red">
                    {estimate.headline}
                  </p>
                </div>
              )}
              <OrderTimeline status={status} />
              <ul className="mt-3 space-y-2 border-t border-border/60 pt-3 text-[12px]">
                {order.domesticTracking && (
                  <li>
                    <span className="text-muted-foreground">Kurir</span>{" "}
                    <b>
                      {order.domesticCourier} · {order.domesticTracking}
                    </b>
                  </li>
                )}
                {order.trackingNumber && (
                  <li>
                    <span className="text-muted-foreground">Resi Jepang</span>{" "}
                    <b>
                      {order.courier ? `${order.courier} · ` : ""}
                      {order.trackingNumber}
                    </b>
                  </li>
                )}
                {[...order.events].reverse().map((e) => (
                  <li key={e.status}>
                    <span className="font-medium">
                      {ORDER_STATUS_LABEL[e.status as ShopperOrderStatus] ?? e.status}
                    </span>
                    <span className="block text-[11px] text-muted-foreground">{fmt(e.at)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="mt-3 text-[11px] text-muted-foreground">
            {order.items.length} barang · dikirim ke {order.city}
          </p>
        </section>
      )}
    </Page>
  );
}
