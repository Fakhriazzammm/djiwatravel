import { AlertTriangle, Check, LoaderCircle, RefreshCw } from "lucide-react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  ProviderPill,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";
import { requireAdmin } from "@/lib/admin-guard";
import { formatAdminDateTime, humanizeAdminStatus } from "@/lib/admin-display";
import { AdminFirstyPanel } from "@/components/admin-firsty-panel";
import {
  readAdminFirstyOps,
  readAdminPreorders,
  runAdminPreorderAction,
  startAdminWalletTopUp,
} from "@/lib/admin-preorders.fn";

export const Route = createFileRoute("/admin/preorders")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: async () => {
    const [preorders, firsty] = await Promise.all([readAdminPreorders(), readAdminFirstyOps()]);
    return { ...preorders, firsty };
  },
  component: AdminPreorders,
});

const idr = (amount: number) => `Rp${Math.round(amount).toLocaleString("id-ID")}`;
const rupiah = (amount: number | null) => (amount === null ? "Belum diketahui" : idr(amount));

function AdminPreorders() {
  const data = Route.useLoaderData();
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [topUpUsd, setTopUpUsd] = useState("50");
  const openTopUp = async () => {
    const amountUsd = Number(topUpUsd);
    if (!Number.isInteger(amountUsd) || amountUsd < 1) {
      setNotice({ error: true, text: "Isi nominal dolar bulat, minimal 1." });
      return;
    }
    setBusy("topup");
    try {
      const { checkoutUrl } = await startAdminWalletTopUp({ data: { amountUsd } });
      window.open(checkoutUrl, "_blank", "noopener,noreferrer");
      setNotice({
        error: false,
        text: "Checkout pembayaran dibuka. Saldo bertambah setelah bayar.",
      });
    } catch (error) {
      setNotice({
        error: true,
        text: error instanceof Error ? error.message : "Checkout isi saldo gagal dibuka.",
      });
    } finally {
      setBusy(null);
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      await router.invalidate();
    } finally {
      setRefreshing(false);
    }
  };

  const act = async (orderId: string, action: "buy" | "check_provider") => {
    setBusy(orderId);
    setNotice(null);
    try {
      const result = await runAdminPreorderAction({ data: { orderId, action } });
      const status = (result.result as { status?: string } | undefined)?.status;
      setNotice({
        error: false,
        text:
          status === "PREORDER_WAITING_BALANCE"
            ? "Saldo masih belum cukup untuk membeli paket ini. Pre-order tetap berada di antrean."
            : status === "PREORDER_REFUND_REVIEW"
              ? "Batas 3 hari terlewati. Pesanan tetap menunggu keputusan Admin."
              : action === "check_provider"
                ? "Status terbaru provider sudah diperiksa."
                : "Percobaan pembelian eSIM dikirim ke eSIM Access.",
      });
      await router.invalidate();
    } catch (error) {
      setNotice({
        error: true,
        text: error instanceof Error ? error.message : "Tindakan preorder gagal.",
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <AdminShell
      title="Pre-order eSIM"
      subtitle="Pesanan berbayar yang menunggu saldo provider atau tindak lanjut Admin."
    >
      <div className="space-y-3">
        <AdminSurface className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SectionHeading
              title={`Saldo ${data.providerLabel}`}
              detail="Saldo dibaca ulang saat halaman dimuat."
            />
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={refreshing}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-xs font-semibold disabled:opacity-50"
            >
              <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} />
              Perbarui saldo
            </button>
          </div>
          {data.canTopUp ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="text-[11px] text-muted-foreground" htmlFor="topup-usd">
                Isi saldo (US$)
              </label>
              <input
                id="topup-usd"
                inputMode="numeric"
                value={topUpUsd}
                onChange={(event) => setTopUpUsd(event.target.value.replace(/[^0-9]/g, ""))}
                className="min-h-11 w-24 rounded-xl border border-border bg-background px-3 text-xs"
              />
              <button
                type="button"
                onClick={() => void openTopUp()}
                disabled={busy === "topup"}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-foreground px-3 text-xs font-semibold text-background disabled:opacity-50"
              >
                {busy === "topup" ? <LoaderCircle className="size-4 animate-spin" /> : null}
                Isi saldo lewat kartu
              </button>
            </div>
          ) : null}
          <AdminFirstyPanel ops={data.firsty} />
          <AdminStatStrip
            className="mt-3"
            items={[
              {
                label: "Saldo tersedia",
                value: rupiah(data.balance.idr),
                detail: data.balance.capturedAt
                  ? formatAdminDateTime(data.balance.capturedAt)
                  : "Pembacaan gagal",
                tone: data.balance.known ? "neutral" : "danger",
              },
              {
                label: "Kebutuhan antrean otomatis",
                value: rupiah(data.queueSummary.providerCostIdr),
                detail: `Kekurangan untuk seluruh antrean: ${rupiah(data.queueSummary.shortfallIdr)}`,
                tone: data.queueSummary.shortfallUnits ? "warn" : "neutral",
              },
              {
                label: "Antrean aktif / review Admin",
                value: `${data.queueSummary.count} / ${data.queueSummary.reviewCount}`,
                detail: `Provider refresh: ${data.balance.source} · Email ${data.email.configured ? "terhubung" : "belum dikonfigurasi"} · ${data.email.undeliveredCount} menunggu.`,
                tone: data.queueSummary.reviewCount ? "warn" : "neutral",
              },
            ]}
          />
          {data.email.configured && (
            <p className="mt-2 text-[11px] text-muted-foreground">
              {data.email.webhookConfigured
                ? `Email 30 hari: ${data.email.delivery["delivered"] ?? 0} sampai · ${data.email.delivery["bounced"] ?? 0} bounce · ${data.email.delivery["complained"] ?? 0} spam · ${data.email.delivery["unknown"] ?? 0} belum ada kabar`
                : "Pelacakan hasil kirim (bounce, spam) belum aktif: pasang HELIPOD_EMAIL_WEBHOOK_SECRET."}
            </p>
          )}
        </AdminSurface>

        {!data.email.configured && (
          <div
            role="status"
            className="flex gap-2 rounded-xl border border-[#f1d9a8] bg-[#fffaf0] p-3 text-xs text-[#78520b]"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <p>
              Notifikasi dalam aplikasi tetap berjalan. Pengiriman email aktif setelah secret
              <code className="mx-1">HELIPOD_EMAIL_API_KEY</code> dan sender
              <code className="mx-1">HELIPOD_EMAIL_FROM</code> dipasang di runtime Travel.
            </p>
          </div>
        )}

        {notice && (
          <p
            role={notice.error ? "alert" : "status"}
            className={`rounded-xl p-3 text-sm ${notice.error ? "bg-destructive/10 text-destructive" : "bg-secondary"}`}
          >
            {notice.text}
          </p>
        )}

        <AdminSurface className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SectionHeading
              title="Pesanan menunggu"
              detail="Paket pending dicoba otomatis setelah saldo bertambah. Yang lewat 3 hari perlu tindakan Admin."
            />
            <StatusPill
              tone={
                data.rows.some((row) => row.preorderStatus === "refund_review") ? "warn" : "neutral"
              }
            >
              {data.rows.length} preorder
            </StatusPill>
          </div>
          {!data.rows.length ? (
            <div className="mt-4 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Belum ada preorder yang menunggu.
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {data.rows.map((row) => {
                const review = row.preorderStatus === "refund_review";
                const processing = row.preorderStatus === "processing";
                const action = row.providerOrderNo ? "check_provider" : "buy";
                const isBusy = busy === row.id;
                return (
                  <article
                    key={row.id}
                    className="rounded-xl border border-border/70 bg-surface p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/admin/orders/${row.id}` as never}
                          className="font-semibold text-brand-red"
                        >
                          {row.orderCode}
                        </Link>
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium">
                          <span className="truncate">{row.packageName}</span>
                          <ProviderPill provider={row.provider} />
                        </p>
                        <p className="mt-0.5 break-all font-mono text-[10px] text-muted-foreground">
                          {row.packageCode}
                        </p>
                      </div>
                      <StatusPill tone={review ? "danger" : processing ? "warn" : "neutral"}>
                        {review
                          ? "Antrean Admin"
                          : processing
                            ? "Sedang diproses"
                            : "Menunggu saldo"}
                      </StatusPill>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs sm:grid-cols-4">
                      <div>
                        <p className="text-muted-foreground">Pembayaran customer</p>
                        <p className="mt-0.5 font-semibold">
                          {idr(row.amountIdr)}{" "}
                          <span className={row.paidInFull ? "text-[#0b7a3b]" : "text-destructive"}>
                            {row.paidInFull ? "Lunas" : "Belum lunas"}
                          </span>
                        </p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Estimasi biaya provider</p>
                        <p className="mt-0.5 font-semibold">{rupiah(row.providerCostIdr)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Kekurangan saldo</p>
                        <p className="mt-0.5 font-semibold">{rupiah(row.shortfallIdr)}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Tenggat preorder</p>
                        <p className="mt-0.5 font-semibold">
                          {formatAdminDateTime(row.deadlineAt)}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      Dibayar {formatAdminDateTime(row.paidAt)} ·{" "}
                      {row.customerEmail ?? "Email tidak tersedia"}
                      {row.customerWhatsapp ? ` · ${row.customerWhatsapp}` : ""}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {action === "buy" && (
                        <button
                          type="button"
                          onClick={() => void act(row.id, "buy")}
                          disabled={isBusy || !data.balance.known}
                          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand-red px-3 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          {isBusy ? (
                            <LoaderCircle className="size-4 animate-spin" />
                          ) : (
                            <Check className="size-4" />
                          )}
                          {review
                            ? "Coba beli sekarang"
                            : processing
                              ? "Coba ulang pembelian"
                              : "Coba beli setelah top-up"}
                        </button>
                      )}
                      {action === "check_provider" && (
                        <button
                          type="button"
                          onClick={() => void act(row.id, "check_provider")}
                          disabled={isBusy}
                          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand-red px-3 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          {isBusy ? (
                            <LoaderCircle className="size-4 animate-spin" />
                          ) : (
                            <RefreshCw className="size-4" />
                          )}
                          Periksa status eSIM
                        </button>
                      )}
                      <Link
                        to={`/admin/orders/${row.id}` as never}
                        className="inline-flex min-h-10 items-center rounded-xl border border-border px-3 text-xs font-semibold"
                      >
                        Buka pesanan
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </AdminSurface>

        <AdminSurface className="p-4">
          <SectionHeading
            title="Aktivitas selesai (14 hari)"
            detail="Preorder yang sudah dibeli dari provider dan diterbitkan ke pelanggan."
          />
          {!data.activity.length ? (
            <p className="mt-3 text-xs text-muted-foreground">Belum ada preorder selesai.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border/60">
              {data.activity.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <Link to={`/admin/orders/${item.id}` as never} className="font-semibold">
                      {item.orderCode}
                    </Link>
                    <span className="ml-2">{item.packageName}</span>{" "}
                    <ProviderPill provider={item.provider} />
                  </div>
                  <span className="text-muted-foreground">
                    {idr(item.amountIdr)} · dibayar {formatAdminDateTime(item.paidAt)} · selesai{" "}
                    {formatAdminDateTime(item.fulfilledAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </AdminSurface>
      </div>
    </AdminShell>
  );
}
