import { ClipboardList, Eye, EyeOff, Search, X } from "lucide-react";
import {
  Link,
  Outlet,
  createFileRoute,
  useChildMatches,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminOrders, getAdminOrdersSummary } from "@/lib/admin-read-model.fn";
import {
  ADMIN_ORDER_MODES,
  ADMIN_ORDER_RANGES,
  ADMIN_ORDER_STATUSES,
  ADMIN_ORDERS_PAGE_SIZE,
} from "@/lib/admin-orders-query";
import {
  formatAdminDateTime,
  humanizeAdminStatus,
  projectAdminAmount,
  projectAdminCustomer,
  projectAdminPrivacy,
} from "@/lib/admin-display";
import {
  AdminShell,
  AdminSurface,
  PipelineBar,
  ProviderPill,
  StatusPill,
} from "@/components/admin-shell";

const RANGE_LABEL: Record<(typeof ADMIN_ORDER_RANGES)[number], string> = {
  ALL: "Semua waktu",
  TODAY: "Hari ini",
  "7D": "7 hari",
  "30D": "30 hari",
};
const MODE_LABEL: Record<(typeof ADMIN_ORDER_MODES)[number], string> = {
  ALL: "Semua jenis",
  instant: "Instan",
  preorder: "Pre-order",
};

function statusTone(status: string): "neutral" | "good" | "warn" | "danger" {
  if (["READY", "INSTALLED"].includes(status)) return "good";
  if (["PAYMENT_PENDING", "PROVISIONING", "PAYMENT_CONFIRMED", "ORDER_CREATED"].includes(status))
    return "warn";
  if (["PROVISIONING_FAILED", "EXPIRED", "CANCELLED", "REFUNDED"].includes(status)) return "danger";
  return "neutral";
}

export const Route = createFileRoute("/admin/orders")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  validateSearch: z.object({
    q: z.string().default(""),
    status: z.enum(ADMIN_ORDER_STATUSES).default("ALL").catch("ALL"),
    mode: z.enum(ADMIN_ORDER_MODES).default("ALL").catch("ALL"),
    range: z.enum(ADMIN_ORDER_RANGES).default("ALL").catch("ALL"),
    page: z.coerce.number().int().min(0).max(200).default(0).catch(0),
  }),
  loaderDeps: ({ search }) => ({ ...search }),
  loader: async ({ deps }) => {
    const [orders, summary] = await Promise.all([
      getAdminOrders({ data: deps }),
      getAdminOrdersSummary().catch(() => null),
    ]);
    return { orders, summary };
  },
  component: AdminOrders,
});

/** The detail page is a child route; without an Outlet the list would keep rendering over it. */
function AdminOrders() {
  const hasChild = useChildMatches().length > 0;
  return hasChild ? <Outlet /> : <AdminOrdersList />;
}

function AdminOrdersList() {
  const { orders, summary } = Route.useLoaderData();
  const search = Route.useSearch();
  const router = useRouter();
  const navigate = useNavigate();
  const [draft, setDraft] = useState(search.q);
  const [privateMode, setPrivateMode] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const go = (patch: Partial<typeof search>) =>
    void router.navigate({ to: "/admin/orders", search: { ...search, ...patch } } as never);
  const hasMore = orders.length === ADMIN_ORDERS_PAGE_SIZE;
  const filtered =
    search.q !== "" || search.status !== "ALL" || search.mode !== "ALL" || search.range !== "ALL";
  const reset = () => {
    setDraft("");
    go({ q: "", status: "ALL", mode: "ALL", range: "ALL", page: 0 });
  };
  const openOrder = (detailHref: string) => {
    if (typeof window !== "undefined" && window.innerWidth >= 1280) setSelected(detailHref);
    else void navigate({ to: detailHref as never });
  };
  const current = orders.find((o) => o.detailHref === selected) ?? null;
  const buyer = (order: (typeof orders)[number]) => {
    const customer = projectAdminCustomer(order.customer, privateMode);
    return {
      name: privateMode
        ? "Pembeli ••••"
        : (order.customerName ?? order.customer.email?.split("@")[0] ?? "Pembeli tanpa nama"),
      email: customer.email ?? "Email —",
      whatsapp: customer.whatsapp ?? "WhatsApp —",
    };
  };
  const stats: Array<{ label: string; value: string; status?: (typeof search)["status"] }> = summary
    ? [
        { label: "Total", value: String(summary.total) },
        { label: "Hari ini", value: String(summary.today) },
        { label: "Menunggu bayar", value: String(summary.pending), status: "PAYMENT_PENDING" },
        { label: "Diproses", value: String(summary.processing), status: "PROVISIONING" },
        { label: "Gagal", value: String(summary.failed), status: "PROVISIONING_FAILED" },
        { label: "Terkirim", value: String(summary.delivered), status: "READY" },
        {
          label: "Omzet",
          value: privateMode ? "Rp ••••" : `Rp ${summary.revenue.toLocaleString("id-ID")}`,
        },
        {
          label: "Omzet hari ini",
          value: privateMode ? "Rp ••••" : `Rp ${summary.revenueToday.toLocaleString("id-ID")}`,
        },
      ]
    : [];
  const card = (order: (typeof orders)[number]) => {
    const who = buyer(order);
    return (
      <Link
        key={order.detailHref}
        to={order.detailHref as never}
        className="block rounded-xl bg-secondary p-2.5 text-xs active:bg-secondary/70"
      >
        <div className="flex items-center justify-between gap-2">
          <b className="truncate">{projectAdminPrivacy(order.displayIdentifier, privateMode)}</b>
          <span className="flex shrink-0 items-center gap-1">
            <ProviderPill provider={order.esimProvider} />
            <StatusPill tone={statusTone(order.status)}>
              {humanizeAdminStatus(order.status)}
            </StatusPill>
          </span>
        </div>
        <div className="mt-1 flex items-center gap-1.5">
          <span className="truncate text-[13px] font-semibold">{who.name}</span>
          <span className="shrink-0 rounded-full bg-surface px-1.5 py-0.5 text-[10px] text-muted-foreground">
            {order.isMember ? "Member" : "Tamu"}
          </span>
          {order.isTopup && (
            <span className="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] text-primary">
              Top-up
            </span>
          )}
          {order.fulfillmentMode === "preorder" && (
            <span className="shrink-0 rounded-full bg-[#fff4df] px-1.5 py-0.5 text-[10px] text-[#9a6100]">
              Pre-order
            </span>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
          <span className="break-all">{who.email}</span>
          <span>{who.whatsapp}</span>
        </div>
        <div className="mt-1.5 grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-[11px]">
          <span className="truncate">
            {projectAdminPrivacy(order.itemSummary ?? "Paket —", privateMode)}
          </span>
          <b className="text-right">
            {projectAdminAmount(order.totalAmount, order.currencyCode, privateMode)}
          </b>
          <span className="truncate text-muted-foreground">
            {projectAdminPrivacy(order.paymentProviderLabel ?? "Belum dibayar", privateMode)}
            {order.paidAt ? ` · lunas ${formatAdminDateTime(order.paidAt)}` : ""}
          </span>
          <span className="text-right text-muted-foreground">
            eSIM {humanizeAdminStatus(order.provisioningStatus)}
          </span>
        </div>
        {order.usage.state !== "none" && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            <StatusPill tone={order.usage.tone}>{order.usage.label}</StatusPill>
            {order.usage.detail && (
              <span className="text-muted-foreground">{order.usage.detail}</span>
            )}
          </div>
        )}
        <div className="mt-1 text-[10px] text-muted-foreground">
          Dibuat {formatAdminDateTime(order.createdAt)} · update{" "}
          {formatAdminDateTime(order.updatedAt)}
        </div>
      </Link>
    );
  };
  const selectClass = "min-h-10 rounded-xl border border-border bg-surface px-2 text-xs";
  return (
    <AdminShell title="Orders" subtitle="Daftar order Travel">
      <div className="space-y-2">
        {summary && (
          <div
            className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border/70 bg-border/60 shadow-[0_1px_2px_rgba(16,24,40,0.04)] min-[460px]:grid-cols-4 lg:grid-cols-8"
            data-testid="admin-orders-summary"
          >
            {stats.map((stat) => {
              const active = stat.status !== undefined && search.status === stat.status;
              const body = (
                <>
                  <span className="block truncate text-[11px] text-muted-foreground">
                    {stat.label}
                  </span>
                  <b className="block truncate text-[15px] tabular-nums">{stat.value}</b>
                </>
              );
              const base = "min-w-0 px-3 py-2.5 text-left transition-colors";
              return stat.status ? (
                <button
                  key={stat.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => go({ status: active ? "ALL" : stat.status!, page: 0 })}
                  className={`${base} ${active ? "bg-brand-red-soft text-brand-red" : "bg-surface hover:bg-secondary"}`}
                >
                  {body}
                </button>
              ) : (
                <div key={stat.label} className={`${base} bg-surface`}>
                  {body}
                </div>
              );
            })}
          </div>
        )}
        {summary && (summary.stalled > 0 || summary.failed > 0 || summary.expiredUnpaid > 0) && (
          <AdminSurface className="p-3">
            <p className="mb-2 text-[13px] font-bold">Perlu tindakan</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {summary.stalled > 0 && (
                <Link
                  to="/admin/provisioning"
                  className="rounded-xl border border-destructive/30 bg-destructive/5 p-2.5 text-xs"
                >
                  <b className="block text-destructive">
                    {summary.stalled} order tertahan lebih dari 15 menit
                  </b>
                  <span className="text-muted-foreground">Dibayar tapi eSIM belum siap</span>
                  <span className="mt-1.5 block font-semibold text-destructive">
                    Buka provisioning →
                  </span>
                </Link>
              )}
              {summary.failed > 0 && (
                <button
                  type="button"
                  onClick={() => go({ status: "PROVISIONING_FAILED", page: 0 })}
                  className="rounded-xl border border-destructive/30 bg-destructive/5 p-2.5 text-left text-xs"
                >
                  <b className="block text-destructive">{summary.failed} order gagal diproses</b>
                  <span className="text-muted-foreground">Perlu retry atau refund</span>
                  <span className="mt-1.5 block font-semibold text-destructive">
                    Filter order gagal →
                  </span>
                </button>
              )}
              {summary.expiredUnpaid > 0 && (
                <button
                  type="button"
                  onClick={() => go({ status: "EXPIRED", page: 0 })}
                  className="rounded-xl border border-[#f1dfb0] bg-[#fffaf0] p-2.5 text-left text-xs"
                >
                  <b className="block text-[#8a5200]">
                    {summary.expiredUnpaid} order kedaluwarsa belum lunas
                  </b>
                  <span className="text-muted-foreground">
                    {privateMode
                      ? "Rp ••••"
                      : `Rp ${summary.expiredUnpaidAmount.toLocaleString("id-ID")}`}{" "}
                    potensi, tidak ada tindakan wajib
                  </span>
                  <span className="mt-1.5 block font-semibold text-[#8a5200]">Lihat order →</span>
                </button>
              )}
            </div>
          </AdminSurface>
        )}
        <AdminSurface className="p-2.5">
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              go({ q: draft.trim(), page: 0 });
            }}
          >
            <label className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
              <input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Kode order, nama, email, WhatsApp, referensi"
                aria-label="Cari order"
                className="min-h-10 w-full rounded-xl border border-border bg-secondary pl-9 pr-3 text-xs"
              />
            </label>
            <button
              type="submit"
              className="min-h-10 rounded-xl bg-brand-red px-4 text-xs font-semibold text-white"
            >
              Cari
            </button>
          </form>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <select
              aria-label="Filter status order"
              value={search.status}
              onChange={(event) =>
                go({ status: event.target.value as typeof search.status, page: 0 })
              }
              className={selectClass}
            >
              {ADMIN_ORDER_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {value === "ALL" ? "Semua status" : humanizeAdminStatus(value)}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter jenis order"
              value={search.mode}
              onChange={(event) => go({ mode: event.target.value as typeof search.mode, page: 0 })}
              className={selectClass}
            >
              {ADMIN_ORDER_MODES.map((value) => (
                <option key={value} value={value}>
                  {MODE_LABEL[value]}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter waktu order"
              value={search.range}
              onChange={(event) =>
                go({ range: event.target.value as typeof search.range, page: 0 })
              }
              className={selectClass}
            >
              {ADMIN_ORDER_RANGES.map((value) => (
                <option key={value} value={value}>
                  {RANGE_LABEL[value]}
                </option>
              ))}
            </select>
            {filtered && (
              <button
                type="button"
                onClick={reset}
                className="flex min-h-10 items-center gap-1 rounded-xl border border-border px-2.5 text-xs"
              >
                <X className="size-3.5" aria-hidden="true" /> Reset
              </button>
            )}
            <button
              type="button"
              onClick={() => setPrivateMode((v) => !v)}
              aria-label="Mode privasi"
              aria-pressed={privateMode}
              className="ml-auto min-h-10 min-w-10 rounded-xl border bg-surface p-2"
            >
              {privateMode ? (
                <EyeOff className="mx-auto size-4" />
              ) : (
                <Eye className="mx-auto size-4" />
              )}
            </button>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Halaman {search.page + 1} · {privateMode ? "••" : orders.length} order ditampilkan
            {search.q ? ` untuk “${search.q}”` : ""}
          </p>
        </AdminSurface>
        {orders.length === 0 && (
          <AdminSurface className="p-4">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <ClipboardList className="size-5" />
              {filtered
                ? "Tidak ada order yang cocok dengan pencarian atau filter."
                : "Belum ada order dari database Travel."}
            </div>
          </AdminSurface>
        )}
        <div className="flex items-start gap-3">
          <AdminSurface className="hidden min-w-0 flex-1 p-3 lg:block">
            <div className="overflow-auto">
              <table className="w-full min-w-[860px] text-xs">
                <thead className="border-b text-left text-muted-foreground">
                  <tr>
                    {["Order", "Pembeli", "Paket / total", "Pembayaran", "Status", "Waktu"].map(
                      (x) => (
                        <th key={x} className="px-2.5 py-2 font-medium">
                          {x}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {orders.map((order) => {
                    const who = buyer(order);
                    return (
                      <tr
                        key={order.detailHref}
                        tabIndex={0}
                        role="link"
                        onClick={() => openOrder(order.detailHref)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            openOrder(order.detailHref);
                          }
                        }}
                        className="cursor-pointer outline-none hover:bg-secondary focus-visible:bg-secondary"
                      >
                        <td className="px-2.5 py-2">
                          <Link
                            className="font-semibold text-brand-red"
                            to={order.detailHref as never}
                          >
                            {projectAdminPrivacy(order.displayIdentifier, privateMode)}
                          </Link>
                          <div className="text-muted-foreground">
                            {order.fulfillmentMode === "preorder" ? "Pre-order" : "Instan"}
                            {order.isTopup ? " · Top-up" : ""}
                          </div>
                        </td>
                        <td className="px-2.5 py-2">
                          <div className="font-semibold">
                            {who.name}{" "}
                            <span className="font-normal text-muted-foreground">
                              · {order.isMember ? "Member" : "Tamu"}
                            </span>
                          </div>
                          <div className="text-muted-foreground">
                            {who.email} · {who.whatsapp}
                          </div>
                        </td>
                        <td className="px-2.5 py-2">
                          <div className="max-w-[230px] truncate">
                            {projectAdminPrivacy(
                              order.itemSummary ?? "Item belum tersedia",
                              privateMode,
                            )}
                          </div>
                          <b>
                            {projectAdminAmount(order.totalAmount, order.currencyCode, privateMode)}
                          </b>
                        </td>
                        <td className="px-2.5 py-2">
                          {projectAdminPrivacy(
                            order.paymentProviderLabel ?? "Belum dibayar",
                            privateMode,
                          )}
                          <div className="text-muted-foreground">
                            {order.paidAt
                              ? `Lunas ${formatAdminDateTime(order.paidAt)}`
                              : "Belum lunas"}
                          </div>
                        </td>
                        <td className="px-2.5 py-2">
                          <StatusPill tone={statusTone(order.status)}>
                            {humanizeAdminStatus(order.status)}
                          </StatusPill>{" "}
                          <ProviderPill provider={order.esimProvider} />
                          <div className="mt-1.5">
                            <PipelineBar status={order.status} />
                          </div>
                          <div className="mt-0.5 text-muted-foreground">
                            eSIM: {humanizeAdminStatus(order.provisioningStatus)}
                          </div>
                          {order.usage.state !== "none" && (
                            <div className="mt-1">
                              <StatusPill tone={order.usage.tone}>{order.usage.label}</StatusPill>
                              {order.usage.detail && (
                                <div className="text-muted-foreground">{order.usage.detail}</div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-2 text-muted-foreground">
                          {formatAdminDateTime(order.createdAt)}
                          <div>Update {formatAdminDateTime(order.updatedAt)}</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </AdminSurface>
          {current && (
            <AdminSurface
              className="sticky top-28 hidden w-[340px] shrink-0 p-4 xl:block"
              as="aside"
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="break-all text-sm font-bold">
                    {projectAdminPrivacy(current.displayIdentifier, privateMode)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {current.fulfillmentMode === "preorder" ? "Pre-order" : "Instan"} ·{" "}
                    {formatAdminDateTime(current.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Tutup detail"
                  onClick={() => setSelected(null)}
                  className="rounded-lg bg-secondary p-1.5"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="mt-3 space-y-1.5 rounded-xl bg-secondary p-3 text-[13px]">
                <b className="block">
                  {projectAdminPrivacy(current.itemSummary ?? "Paket —", privateMode)}
                </b>
                <span className="block">
                  Total {projectAdminAmount(current.totalAmount, current.currencyCode, privateMode)}{" "}
                  ·{" "}
                  {projectAdminPrivacy(
                    current.paymentProviderLabel ?? "Belum dibayar",
                    privateMode,
                  )}
                </span>
                <span className="flex flex-wrap items-center gap-1.5">
                  <StatusPill tone={statusTone(current.status)}>
                    {humanizeAdminStatus(current.status)}
                  </StatusPill>
                  <ProviderPill provider={current.esimProvider} />
                </span>
                <span className="block text-xs text-muted-foreground">
                  eSIM: {humanizeAdminStatus(current.provisioningStatus)}
                </span>
                {current.usage.state !== "none" && (
                  <span className="block text-xs">
                    <StatusPill tone={current.usage.tone}>{current.usage.label}</StatusPill>{" "}
                    {current.usage.detail}
                  </span>
                )}
              </div>
              <div className="mt-3 text-[13px]">
                <p className="font-semibold">
                  {buyer(current).name}{" "}
                  <span className="font-normal text-muted-foreground">
                    · {current.isMember ? "Member" : "Tamu"}
                  </span>
                </p>
                <p className="break-all text-xs text-muted-foreground">{buyer(current).email}</p>
                <p className="text-xs text-muted-foreground">{buyer(current).whatsapp}</p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  to={current.detailHref as never}
                  className="inline-flex h-9 items-center rounded-[10px] bg-foreground px-4 text-xs font-semibold text-background"
                >
                  Detail & aksi lengkap
                </Link>
                {current.status === "PROVISIONING_FAILED" && (
                  <Link
                    to="/admin/provisioning"
                    className="inline-flex h-9 items-center rounded-[10px] bg-brand-red px-4 text-xs font-semibold text-white"
                  >
                    Coba ulang
                  </Link>
                )}
                <Link
                  to="/admin/refunds"
                  className="inline-flex h-9 items-center rounded-[10px] border border-border px-4 text-xs font-semibold"
                >
                  Refund
                </Link>
              </div>
            </AdminSurface>
          )}
        </div>
        <div className="lg:hidden">
          <AdminSurface className="p-3">
            <div className="space-y-1.5">{orders.map(card)}</div>
          </AdminSurface>
        </div>
        <div className="flex items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
          <button
            type="button"
            disabled={search.page === 0}
            aria-label="Halaman sebelumnya"
            onClick={() => go({ page: search.page - 1 })}
            className="min-h-9 rounded-lg border px-2.5 disabled:opacity-40"
          >
            ‹
          </button>
          <button
            type="button"
            disabled={!hasMore}
            aria-label="Halaman berikutnya"
            onClick={() => go({ page: search.page + 1 })}
            className="min-h-9 rounded-lg border px-2.5 disabled:opacity-40"
          >
            ›
          </button>
        </div>
      </div>
    </AdminShell>
  );
}
