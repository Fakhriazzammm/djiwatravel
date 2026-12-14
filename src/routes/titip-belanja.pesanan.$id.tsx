import { CommunityCta } from "@/components/shopper/community-cta";
import { ShopperNav } from "@/components/shopper/shopper-nav";
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { Check, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { BackBar, Page, btnPrimary } from "@/components/shell";
import { ProductImage } from "@/components/shopper/shopper-ui";
import {
  confirmShoppingDelivered,
  getMyShoppingOrder,
  payShoppingOrder,
  verifyShoppingPayment,
} from "@/lib/personal-shopper.fn";
import { openOrderChatThread } from "@/lib/shopper-chat.fn";
import {
  ORDER_STATUS_LABEL,
  formatIdr,
  orderEstimate,
  type ShopperOrderStatus,
} from "@/lib/personal-shopper";
import { OrderTimeline } from "@/components/shopper/order-timeline";

export const Route = createFileRoute("/titip-belanja/pesanan/$id")({
  head: () => ({
    meta: [
      { title: "Pesanan Titip Belanja — Djiwa Travel" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  loader: ({ params }) => getMyShoppingOrder({ data: { orderId: params.id } }),
  errorComponent: () => (
    <Page tabs={false}>
      <ShopperNav active="orders" />
      <BackBar title="Pesanan" fallbackTo="/titip-belanja/pesanan" />
      <p className="mt-10 text-center text-[13px] text-muted-foreground">
        Pesanan tidak ditemukan atau kamu belum masuk.
      </p>
    </Page>
  ),
  component: ShopperOrder,
});

type Line = {
  name: string;
  size: string;
  color: string | null;
  quantity: number;
  unit_idr: number;
  unit_minor: number;
  image_url: string | null;
  product_url: string;
  variant: string | null;
  market_item_id: string | null;
};

function ShopperOrder() {
  const order = Route.useLoaderData();
  const router = useRouter();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const pending = order.status === "PAYMENT_PENDING";

  // Coming back from Mayar: confirm the payment with the provider, then show the result.
  useEffect(() => {
    if (!pending) return;
    let live = true;
    const check = () =>
      verifyShoppingPayment({ data: { orderId: order.id } })
        .then((r) => {
          if (live && r.status !== "PAYMENT_PENDING") void router.invalidate();
        })
        .catch(() => undefined);
    void check();
    const id = setInterval(check, 8000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [pending, order.id, router]);

  async function pay() {
    setBusy(true);
    try {
      const { paymentUrl } = await payShoppingOrder({ data: { orderId: order.id } });
      window.location.href = paymentUrl;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Pembayaran belum bisa dibuat.");
      setBusy(false);
    }
  }

  async function askTeam() {
    setAsking(true);
    try {
      const r = await openOrderChatThread({ data: { orderId: order.id } });
      await navigate({ to: "/titip-belanja/pesan/$id", params: { id: r.threadId } });
    } catch {
      toast.error("Percakapan belum bisa dibuka. Coba lagi.");
    } finally {
      setAsking(false);
    }
  }
  const paidAt = order.events.find((e) => e.status === "PAID")?.at ?? null;
  const estimate = orderEstimate({ status: order.status, paidAt, events: order.events });
  async function confirmReceived() {
    setBusy(true);
    try {
      await confirmShoppingDelivered({ data: { orderId: order.id } });
      await router.invalidate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Belum bisa menyimpan.");
    } finally {
      setBusy(false);
    }
  }
  const items = order.items as Line[];
  const dead = order.status === "CANCELLED" || order.status === "EXPIRED";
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
      <BackBar title={order.code} fallbackTo="/titip-belanja/pesanan" />
      <div className="ios-card p-3">
        <p className="text-[11px] text-muted-foreground">Status</p>
        <p className="text-[16px] font-bold">{ORDER_STATUS_LABEL[order.status]}</p>
        {pending && (
          <>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Selesaikan pembayaran sebelum {fmt(order.paymentExpiresAt)}.
            </p>
            <button
              type="button"
              onClick={pay}
              disabled={busy}
              className={`${btnPrimary} mt-2 w-full disabled:opacity-60`}
            >
              {busy ? "Membuka pembayaran…" : `Bayar ${formatIdr(order.totalIdr)}`}
            </button>
          </>
        )}
        {order.status === "CANCELLED" && (
          <p className="mt-1 text-[12px] text-muted-foreground">
            Bila sudah membayar, refund diproses tim kami.
          </p>
        )}
        {(order.status === "ARRIVED" ||
          order.status === "DISPATCHED" ||
          order.status === "DELIVERED") && (
          <Link to="/explore" search={{ tulis: "titip" }} className={`${btnPrimary} mt-2 w-full`}>
            Bagikan ke Feeds
          </Link>
        )}
        {order.status === "EXPIRED" && (
          <Link to="/titip-belanja" className={`${btnPrimary} mt-2 w-full`}>
            Belanja lagi
          </Link>
        )}
      </div>

      {!dead && !pending && (
        <section className="ios-group mt-3 p-3" aria-label="Pelacakan pesanan">
          {estimate && (
            <div className="mb-3">
              <p className="text-[11px] font-semibold text-muted-foreground">{estimate.caption}</p>
              <p
                className={`text-[22px] font-extrabold leading-tight tracking-tight ${
                  order.status === "DELIVERED" ? "text-[#16a34a]" : "text-brand-red"
                }`}
              >
                {estimate.headline}
              </p>
              {estimate.dayOfArrival && (
                <p className="text-[12px] text-muted-foreground">
                  Hari ke-{estimate.dayOfArrival} dari 7–14 hari
                </p>
              )}
              {estimate.late && (
                <button
                  type="button"
                  onClick={askTeam}
                  className="tap ios-btn mt-2 w-full border border-border/70 bg-surface text-[13px]"
                >
                  Tanya tim tentang pesanan
                </button>
              )}
            </div>
          )}
          <OrderTimeline status={order.status} />
          <ul className="mt-3 space-y-2 border-t border-border/60 pt-3 text-[12px]">
            {order.trackingNumber && (
              <li>
                <span className="text-muted-foreground">Resi Jepang</span>{" "}
                <b>
                  {order.courier ? `${order.courier} · ` : ""}
                  {order.trackingNumber}
                </b>
              </li>
            )}
            {order.domesticTracking && (
              <li className="flex items-center justify-between gap-2">
                <span>
                  <span className="text-muted-foreground">Kurir</span>{" "}
                  <b>
                    {order.domesticCourier} · {order.domesticTracking}
                  </b>
                </span>
                <button
                  type="button"
                  onClick={() => void navigator.clipboard?.writeText(order.domesticTracking ?? "")}
                  className="tap ios-btn min-h-8 bg-secondary px-3 text-[12px]"
                >
                  Salin
                </button>
              </li>
            )}
            {[...order.events].reverse().map((e) => (
              <li key={e.status} className="flex gap-2">
                <i className="mt-1.5 size-2 shrink-0 rounded-full bg-border" aria-hidden="true" />
                <span>
                  <span className="font-medium">
                    {ORDER_STATUS_LABEL[e.status as ShopperOrderStatus] ?? e.status}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">{fmt(e.at)}</span>
                </span>
              </li>
            ))}
          </ul>
          {order.status === "DISPATCHED" && (
            <button
              type="button"
              onClick={confirmReceived}
              disabled={busy}
              className={`${btnPrimary} mt-3 w-full disabled:opacity-60`}
            >
              {busy ? "Menyimpan…" : "Paket sudah diterima"}
            </button>
          )}
        </section>
      )}

      <p className="ios-section-label mt-4">Barang</p>
      <ul className="ios-group divide-y divide-border/70">
        {items.map((l, i) => (
          <li key={i} className="ios-row">
            <ProductImage src={l.image_url} alt={l.name} className="size-11 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="line-clamp-1 block text-[13px] font-semibold">{l.name}</span>
              <span className="block text-[11px] text-muted-foreground">
                {l.market_item_id ? (l.variant ?? "") : l.size === "-" ? "" : l.size}
                {l.color ? ` · ${l.color}` : ""} · {l.quantity} ×{" "}
                {order.currency === "JPY" ? "¥" : `${order.currency} `}
                {l.unit_minor.toLocaleString("id-ID")} = {formatIdr(l.unit_idr * l.quantity)}
              </span>
            </span>
            <a
              href={l.product_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-semibold text-brand-red"
            >
              Toko
            </a>
          </li>
        ))}
      </ul>

      <dl className="ios-group mt-3 space-y-1 p-3 text-[12px]">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Harga toko</dt>
          <dd>
            {order.currency === "JPY" ? "¥" : `${order.currency} `}
            {items.reduce((n, l) => n + l.unit_minor * l.quantity, 0).toLocaleString("id-ID")}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Kurs yang dikunci</dt>
          <dd>
            {order.currency === "JPY" ? "¥" : `${order.currency} `}1 = Rp{" "}
            {order.rate.toLocaleString("id-ID")}
          </dd>
        </div>
        <Money label="Barang dalam Rupiah" value={order.subtotalIdr} />
        {order.domesticIdr > 0 && (
          <Money label="Ongkir domestik Jepang" value={order.domesticIdr} />
        )}
        <Money label="Jasa titip" value={order.feeIdr} />
        <Money label="Ongkir" value={order.shippingIdr} />
        <div className="flex justify-between pt-1 text-[14px] font-bold">
          <dt>Total</dt>
          <dd>{formatIdr(order.totalIdr)}</dd>
        </div>
        <p className="pt-1 text-[10px] text-muted-foreground">
          Kurs {order.currency} 1 = Rp {order.rate.toLocaleString("id-ID")}
        </p>
      </dl>

      <button
        type="button"
        disabled={asking}
        onClick={askTeam}
        className="tap ios-btn mt-3 w-full gap-1.5 border border-border/70 bg-surface text-[13px] disabled:opacity-60"
      >
        <MessageCircle className="size-4" aria-hidden="true" />
        Tanya soal pesanan ini
      </button>

      <p className="ios-section-label mt-4">Dikirim ke</p>
      <div className="ios-group p-3 text-[12px]">
        <p className="font-semibold">{order.recipientName}</p>
        <p className="text-muted-foreground">
          {order.addressLine}, {order.city} {order.postalCode}
        </p>
        <p className="text-muted-foreground">WhatsApp {order.whatsapp}</p>
        {order.note && <p className="mt-1">Catatan: {order.note}</p>}
      </div>
      <CommunityCta className="mt-4" />
    </Page>
  );
}

function Money({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{formatIdr(value)}</dd>
    </div>
  );
}
