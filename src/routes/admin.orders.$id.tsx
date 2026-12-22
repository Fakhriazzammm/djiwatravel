import { ArrowLeft, CircleCheck, CircleDashed, ShieldAlert } from "lucide-react";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminOrderDetail } from "@/lib/admin-read-model.fn";
import { getAdminEsimShareState } from "@/lib/admin-esim-share.fn";
import { retryAdminProvisioning } from "@/lib/admin-provisioning.fn";
import {
  formatAdminDateTime,
  humanizeAdminStatus,
  projectAdminAmount,
  projectAdminCount,
  projectAdminCustomer,
  projectAdminIdentifier,
  projectAdminPrivacy,
} from "@/lib/admin-display";
import {
  AdminPageState,
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  ProviderPill,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";
import { AdminEsimSharePanel } from "@/components/admin-esim-share-panel";
import { AdminFirstySubscription } from "@/components/admin-firsty-subscription";
import { AdminFirstyEsimActions } from "@/components/admin-firsty-esim-actions";
import { AdminEsimQrPanel } from "@/components/admin-esim-qr-panel";

export const Route = createFileRoute("/admin/orders/$id")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: async ({ params }) => {
    const [order, share] = await Promise.all([
      getAdminOrderDetail({ data: { id: params.id } }),
      getAdminEsimShareState({ data: { orderId: params.id } }).catch(() => null),
    ]);
    return { order, share };
  },
  component: AdminOrderDetail,
});
function AdminOrderDetail() {
  const { id } = Route.useParams();
  const { order, share } = Route.useLoaderData();
  const router = useRouter();
  const [privateMode, setPrivateMode] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const retry = async () => {
    setRetrying(true);
    setNotice(null);
    try {
      await retryAdminProvisioning({ data: { orderId: id } });
      setNotice("Retry provisioning dikirim dan dicatat di audit log.");
      await router.invalidate();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Retry provisioning gagal.");
    } finally {
      setRetrying(false);
    }
  };
  if (!order)
    return (
      <AdminShell title="Detail order">
        <Link
          to="/admin/orders"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-red"
        >
          <ArrowLeft className="size-4" />
          Kembali ke orders
        </Link>
        <AdminPageState
          title="Order tidak ditemukan"
          detail="Tidak ada record dengan ID tersebut pada database Travel."
        />
      </AdminShell>
    );
  const milestones = [
    { label: "Order dibuat", done: true, at: order.createdAt },
    {
      label: "Pembayaran",
      done:
        Boolean(order.paidAt) ||
        ["PAYMENT_CONFIRMED", "PROVISIONING", "READY", "INSTALLED"].includes(order.status),
      at: order.paidAt,
    },
    {
      label: "Provisioning",
      done:
        ["PROVISIONING", "READY", "INSTALLED"].includes(order.status) ||
        Boolean(order.provisioning.status),
      at: order.provisioning.createdAt,
    },
    {
      label: "eSIM siap",
      done: ["READY", "INSTALLED"].includes(order.status),
      at: order.esimActivationExpiresAt,
    },
    { label: "Terpasang", done: order.status === "INSTALLED", at: null },
  ];
  const customer = projectAdminCustomer(order.customer, privateMode);
  const failed = order.provisioning.status === "FAILED" || order.status === "PROVISIONING_FAILED";
  const rowCls = "flex justify-between gap-3";
  const devicePlatformLabels: Record<string, string> = {
    ios: "iOS",
    android: "Android",
    desktop: "Desktop",
    tablet: "Tablet",
    other: "Lainnya",
  };
  const deviceLabel =
    order.device.platform === null
      ? "—"
      : [
          devicePlatformLabels[order.device.platform] ?? order.device.platform,
          order.device.browser,
          order.device.model,
        ]
          .filter(Boolean)
          .join(" · ");
  return (
    <AdminShell
      title="Detail order"
      subtitle={`Order ${projectAdminIdentifier(order.displayIdentifier, privateMode)}`}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/orders"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-[13px] font-semibold text-brand-red"
          >
            <ArrowLeft className="size-4" />
            Kembali ke orders
          </Link>
          <button
            type="button"
            onClick={() => setPrivateMode((value) => !value)}
            aria-pressed={privateMode}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-surface px-3 text-[13px] font-semibold"
          >
            {privateMode ? <EyeOff className="size-4" /> : <Eye className="size-4" />} Privasi
          </button>
        </div>
        <AdminStatStrip
          columns={4}
          items={[
            {
              label: "Status",
              value: humanizeAdminStatus(order.status),
              tone: failed ? "danger" : "neutral",
            },
            {
              label: "Total",
              value: projectAdminAmount(
                order.totalAmount,
                privateMode ? null : order.currencyCode,
                privateMode,
              ),
            },
            { label: "Payment", value: humanizeAdminStatus(order.payment.status) },
            {
              label: "Provisioning",
              value: order.provisioning.status
                ? humanizeAdminStatus(order.provisioning.status)
                : "Belum dimulai",
              tone: failed ? "danger" : "neutral",
            },
          ]}
        />
        <div className="flex flex-col gap-3 xl:flex-row xl:items-start">
          <div className="min-w-0 flex-1 space-y-3">
            <AdminSurface as="article" className="p-4">
              <SectionHeading
                title="Lifecycle timeline"
                detail="Status berasal dari order, payment webhook, provisioning, dan provider webhook yang tersedia."
              />
              <ol className="mt-4 max-h-[42dvh] space-y-3 overflow-y-auto overscroll-contain lg:max-h-none">
                {milestones.map((step) => (
                  <li key={step.label} className="flex items-center gap-3">
                    <span
                      className={`flex size-5 items-center justify-center rounded-full ${step.done ? "text-success" : "text-muted-foreground"}`}
                    >
                      {step.done ? (
                        <CircleCheck className="size-5" />
                      ) : (
                        <CircleDashed className="size-5" />
                      )}
                    </span>
                    <span className="text-[13px] font-medium">{step.label}</span>
                    {step.done && <StatusPill tone="good">Tercatat</StatusPill>}
                    {step.at && (
                      <span className="ml-auto text-[11px] text-muted-foreground">
                        {formatAdminDateTime(step.at)}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            </AdminSurface>
            <AdminSurface className="p-4">
              <h2 className="font-semibold">Pemakaian eSIM</h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[13px]">
                <ProviderPill provider={order.provisioning.esimSupplier} />
                <StatusPill tone={order.usage.tone}>{order.usage.label}</StatusPill>
                {order.usage.detail && <span>{order.usage.detail}</span>}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {order.usage.measuredAt
                  ? `Data terakhir diperbarui ${formatAdminDateTime(order.usage.measuredAt)}.`
                  : "Belum ada sinkronisasi pemakaian dari provider."}{" "}
                Dihitung dari status dan pemakaian data dari provider.
              </p>
              {order.topupForOrderId && (
                <p className="mt-2 text-[13px]">
                  Top-up untuk eSIM order{" "}
                  <Link
                    to="/admin/orders/$id"
                    params={{ id: order.topupForOrderId }}
                    className="underline"
                  >
                    {order.topupForOrderId.slice(0, 8)}
                  </Link>
                </p>
              )}
              {order.topups.length > 0 && (
                <div className="mt-3" data-testid="admin-order-topups">
                  <p className="text-[13px] font-semibold">Tambah kuota ({order.topups.length})</p>
                  <ul className="mt-1 divide-y divide-border/60 rounded-xl border border-border/60">
                    {order.topups.map((t) => (
                      <li key={t.detailHref}>
                        <Link
                          to={t.detailHref as never}
                          className="flex min-h-11 items-center gap-2 px-3 py-2 text-[13px]"
                        >
                          <span className="min-w-0 flex-1 truncate">
                            {t.packageName ?? "Paket"} · {formatAdminDateTime(t.createdAt)}
                          </span>
                          <span className="tabular-nums">
                            {projectAdminAmount(
                              t.totalAmount,
                              privateMode ? null : order.currencyCode,
                              privateMode,
                            )}
                          </span>
                          <StatusPill
                            tone={
                              t.status === "READY"
                                ? "good"
                                : t.status === "PROVISIONING_FAILED"
                                  ? "warn"
                                  : "neutral"
                            }
                          >
                            {t.status}
                          </StatusPill>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {order.provisioning.esimSupplier === "firsty" && (
                <>
                  <AdminFirstyEsimActions orderId={id} packages={order.firstyPackages} />
                  <AdminFirstySubscription orderId={id} />
                </>
              )}
              {order.firstyPackages.length > 0 && (
                <ul className="mt-3 divide-y text-[13px]">
                  {order.firstyPackages.map((pkg) => (
                    <li
                      key={pkg.reference}
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                    >
                      <span className="font-mono text-xs">{pkg.reference}</span>
                      <span className="flex items-center gap-2">
                        <StatusPill
                          tone={
                            pkg.status === "active"
                              ? "good"
                              : pkg.status === "pending"
                                ? "neutral"
                                : "warn"
                          }
                        >
                          {humanizeAdminStatus(pkg.status)}
                        </StatusPill>
                        <span>
                          {pkg.usedMb === null ? "—" : `${Math.round(pkg.usedMb)}`}
                          {pkg.allowanceMb ? ` / ${Math.round(pkg.allowanceMb)}` : ""} MB
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </AdminSurface>
            <AdminEsimQrPanel orderId={id} />
            <AdminEsimSharePanel orderId={id} initial={share} />
            <AdminSurface className="p-4">
              <SectionHeading title="Order items" detail="Snapshot harga dan paket dari order." />
              <div className="mt-3 max-h-56 divide-y overflow-y-auto overscroll-contain lg:max-h-none">
                {order.items.map((item, index) => (
                  <div
                    key={`${item.packageName}-${index}`}
                    className="flex justify-between py-2.5 text-[13px]"
                  >
                    <span>
                      {projectAdminPrivacy(item.packageName, privateMode)} ×{" "}
                      {projectAdminCount(item.quantity, privateMode)}
                    </span>
                    <span className="tabular-nums">
                      {projectAdminAmount(
                        item.lineTotal,
                        privateMode ? null : order.currencyCode,
                        privateMode,
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </AdminSurface>
            <AdminSurface className="p-4">
              <SectionHeading
                title="Payment webhook evidence"
                detail="Intent/reconciliation fields are not assumed; only Travel payment webhook records are shown."
              />
              {order.payment.webhooks.length === 0 ? (
                <p className="mt-3 text-[13px] text-muted-foreground">
                  No payment webhook evidence recorded.
                </p>
              ) : (
                <div className="mt-3 max-h-56 divide-y overflow-y-auto overscroll-contain lg:max-h-none">
                  {order.payment.webhooks.map((event) => (
                    <div
                      key={`${event.eventType}-${event.createdAt}`}
                      className="py-2.5 text-[13px]"
                    >
                      <p className="font-semibold">
                        {event.eventType ?? "event unknown"} · {event.status ?? "status unknown"}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {projectAdminAmount(
                          event.amount,
                          privateMode ? null : event.currencyCode,
                          privateMode,
                        )}
                        {event.processingError ? ` · ${event.processingError}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </AdminSurface>
          </div>
          <AdminSurface as="aside" className="w-full shrink-0 p-4 xl:sticky xl:top-28 xl:w-[360px]">
            <SectionHeading
              title="Read model"
              detail="Customer masked; no raw provider payload, QR/LPA, or activation secret."
            />
            <dl className="mt-4 space-y-2.5 text-[13px]">
              <div className={rowCls}>
                <dt>Status</dt>
                <dd className="font-semibold">{humanizeAdminStatus(order.status)}</dd>
              </div>
              <div className={rowCls}>
                <dt>Customer</dt>
                <dd className="text-right">
                  <div>{customer.label}</div>
                  {customer.email && (
                    <div className="text-xs text-muted-foreground">{customer.email}</div>
                  )}
                  {customer.whatsapp && (
                    <div className="text-xs text-muted-foreground">WA {customer.whatsapp}</div>
                  )}
                </dd>
              </div>
              <div className={rowCls}>
                <dt>Total</dt>
                <dd>
                  {projectAdminAmount(
                    order.totalAmount,
                    privateMode ? null : order.currencyCode,
                    privateMode,
                  )}
                </dd>
              </div>
              <div className={rowCls}>
                <dt>Dibuat</dt>
                <dd>{formatAdminDateTime(order.createdAt)}</dd>
              </div>
              <div className={rowCls}>
                <dt>Diperbarui</dt>
                <dd>{formatAdminDateTime(order.updatedAt)}</dd>
              </div>
              <div className={rowCls}>
                <dt>Status payment</dt>
                <dd>{humanizeAdminStatus(order.payment.status)}</dd>
              </div>
              {order.payment.reference && (
                <div className={rowCls}>
                  <dt>Payment reference</dt>
                  <dd className="max-w-[55%] truncate">
                    {projectAdminPrivacy(order.payment.reference, privateMode)}
                  </dd>
                </div>
              )}
              <div className={rowCls}>
                <dt>Provisioning</dt>
                <dd>
                  {order.provisioning.status
                    ? humanizeAdminStatus(order.provisioning.status)
                    : "Belum dimulai"}
                </dd>
              </div>
              <div className={rowCls}>
                <dt>Perangkat</dt>
                <dd>{deviceLabel}</dd>
              </div>
            </dl>
            {failed && (
              <button
                type="button"
                onClick={() => void retry()}
                disabled={retrying}
                className="mt-4 min-h-11 w-full rounded-xl bg-brand-red px-4 text-[13px] font-semibold text-white disabled:opacity-50"
              >
                {retrying ? "Mengirim…" : "Retry provisioning"}
              </button>
            )}
            {notice && (
              <p role="status" className="mt-3 rounded-xl bg-secondary p-3 text-xs">
                {notice}
              </p>
            )}
            {order.provisioning.lastError && (
              <div className="mt-4 flex gap-3 rounded-xl bg-[#fffaf0] p-3 text-xs leading-5 text-muted-foreground">
                <ShieldAlert className="size-4 shrink-0 text-[#b87400]" />
                {order.provisioning.lastError}
              </div>
            )}
          </AdminSurface>
        </div>
      </div>
    </AdminShell>
  );
}
