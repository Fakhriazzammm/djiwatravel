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
import {
  readAdminEmail,
  sendAdminEmailBroadcast,
  sendAdminInstallReminder,
} from "@/lib/admin-email.fn";
import { EMAIL_TEMPLATES } from "@/lib/email-templates";
import { OrderDeleteBar, RowDeleteButton, useOrderDelete } from "@/components/admin-order-delete";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminOrders, getAdminOrdersSummary } from "@/lib/admin-read-model.fn";
import {
  ADMIN_ORDER_MODES,
  ADMIN_ORDER_PERIOD_TABS,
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
  ActivityPanel,
  EsimKpis,
  FilterChips,
  PeriodStrip,
  PeriodTabs,
  SectionHeader,
  UsageBar,
} from "@/components/admin-esim-ui";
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
  YESTERDAY: "Kemarin",
  WEEK: "Minggu ini",
  LAST_WEEK: "Minggu lalu",
  MONTH: "Bulan ini",
  LAST_MONTH: "Bulan lalu",
  "3M": "3 bulan",
  "6M": "6 bulan",
  "7D": "7 hari",
  "30D": "30 hari",
};
const ACTIVITY_TAG: Record<string, [string, "neutral" | "good" | "warn" | "danger"]> = {
  PAYMENT_PENDING: ["Menunggu", "warn"],
  ORDER_CREATED: ["Order", "neutral"],
  PAYMENT_CONFIRMED: ["Dibayar", "warn"],
  PROVISIONING: ["Diproses", "warn"],
  PROVISIONING_FAILED: ["Gagal", "danger"],
  READY: ["Siap", "good"],
  INSTALLED: ["Terpasang", "good"],
  EXPIRED: ["Kedaluwarsa", "neutral"],
  CANCELLED: ["Batal", "danger"],
  REFUNDED: ["Refund", "danger"],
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
  const del = useOrderDelete();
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
  const [reminder, setReminder] = useState<{ id: string; text: string } | null>(null);
  const sendReminder = async (id: string) => {
    setReminder({ id, text: "Mengirim…" });
    try {
      await sendAdminInstallReminder({ data: { orderId: id } });
      setReminder({ id, text: "Pengingat dikirim." });
    } catch (error) {
      setReminder({ id, text: error instanceof Error ? error.message : "Gagal mengirim." });
    }
  };
  const [bulk, setBulk] = useState<{
    phase: "idle" | "loading" | "confirm" | "sending" | "done";
    count: number;
    text: string;
  }>({ phase: "idle", count: 0, text: "" });
  const prepareBulk = async () => {
    setBulk({ phase: "loading", count: 0, text: "" });
    try {
      const overview = await readAdminEmail();
      const count = overview.segments.find((x) => x.segment === "not_installed")?.count ?? 0;
      setBulk(
        count > 0
          ? { phase: "confirm", count, text: "" }
          : { phase: "done", count: 0, text: "Tidak ada eSIM yang perlu diingatkan." },
      );
    } catch (error) {
      setBulk({ phase: "done", count: 0, text: error instanceof Error ? error.message : "Gagal." });
    }
  };
  const sendBulk = async () => {
    const template = EMAIL_TEMPLATES.find((item) => item.id === "pasang-esim");
    if (!template) return;
    const expected = bulk.count;
    setBulk({ ...bulk, phase: "sending" });
    try {
      const result = await sendAdminEmailBroadcast({
        data: {
          name: `Pengingat pasang eSIM ${new Date().toISOString().slice(0, 10)}`,
          draft: template.draft,
          segment: "not_installed",
          emails: [],
          expectedCount: expected,
        },
      });
      setBulk({
        phase: "done",
        count: expected,
        text: `Pengingat masuk antrean untuk ${result.recipients} pelanggan.`,
      });
    } catch (error) {
      setBulk({
        phase: "done",
        count: expected,
        text: error instanceof Error ? error.message : "Gagal.",
      });
    }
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
  const stats: Array<{
    label: string;
    value: string;
    detail?: string;
    tone?: "neutral" | "good" | "warn" | "danger";
    status?: (typeof search)["status"];
  }> = summary
    ? [
        { label: "Total", value: String(summary.total) },
        {
          label: "Hari ini",
          value: String(summary.today),
          detail: privateMode ? "Rp ••••" : `Rp ${summary.revenueToday.toLocaleString("id-ID")}`,
        },
        { label: "Menunggu bayar", value: String(summary.pending), status: "PAYMENT_PENDING" },
        {
          label: "Diproses",
          value: String(summary.processing),
          status: "PROVISIONING",
          ...(summary.stalled > 0
            ? { detail: `${summary.stalled} tertahan`, tone: "danger" as const }
            : {}),
        },
        { label: "Gagal", value: String(summary.failed), status: "PROVISIONING_FAILED" },
        { label: "Terkirim", value: String(summary.delivered), status: "READY" },
        {
          label: "Omzet",
          value: privateMode ? "Rp ••••" : `Rp ${summary.revenue.toLocaleString("id-ID")}`,
        },
      ]
    : [];

  const selectClass = "min-h-10 rounded-xl border border-border bg-surface px-2 text-xs";
  return (
    <AdminShell title="Orders" subtitle="Daftar order Travel">
      <div className="space-y-2">
        <PeriodTabs
          tabs={ADMIN_ORDER_PERIOD_TABS}
          value={search.range as (typeof ADMIN_ORDER_PERIOD_TABS)[number][0]}
          onChange={(range) => go({ range, page: 0 })}
        />
        {summary && (
          <div className="grid gap-2 lg:grid-cols-[220px_1fr]">
            <button
              type="button"
              onClick={() =>
                go({
                  status: search.status === "PAYMENT_PENDING" ? "ALL" : "PAYMENT_PENDING",
                  page: 0,
                })
              }
              className="border border-border bg-surface px-4 py-4 text-left hover:bg-secondary"
            >
              <b className="block text-[44px] font-light leading-none tabular-nums">
                {summary.pending}
              </b>
              <span className="mt-3 block font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Menunggu bayar
              </span>
              <span className="block font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                semua waktu
              </span>
            </button>
            <ActivityPanel
              title="Aktivitas langsung · order"
              items={summary.activity.map((a, i) => {
                const [tag, tone] = ACTIVITY_TAG[a.status] ?? [
                  humanizeAdminStatus(a.status),
                  "neutral" as const,
                ];
                return {
                  id: `${a.code}-${i}`,
                  tag,
                  tone,
                  at: a.at,
                  text: `${a.code}${a.preorder ? " · pre-order" : ""} · ${
                    privateMode ? "Rp ••••" : `Rp ${a.amount.toLocaleString("id-ID")}`
                  }`,
                };
              })}
            />
          </div>
        )}
        <SectionHeader title="Ringkasan order" meta="Total semua waktu" />
        {summary && (
          <EsimKpis
            testId="admin-orders-summary"
            items={stats.map((stat) => ({
              label: stat.label,
              value: stat.value,
              ...(stat.detail ? { detail: stat.detail, tone: stat.tone ?? "neutral" } : {}),
              ...(stat.status
                ? {
                    onClick: () =>
                      go({
                        status: search.status === stat.status ? "ALL" : stat.status!,
                        page: 0,
                      }),
                    active: search.status === stat.status,
                  }
                : {}),
            }))}
          />
        )}
        {summary && (
          <PeriodStrip
            active={search.range as never}
            onSelect={(range) => go({ range: range as typeof search.range, page: 0 })}
            items={summary.periods.map((p) => ({
              key: p.key,
              label: RANGE_LABEL[p.key],
              orders: p.orders,
              amount: privateMode ? "Rp ••••" : `Rp ${p.revenue.toLocaleString("id-ID")}`,
            }))}
          />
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
        <AdminSurface className="flex flex-wrap items-center justify-between gap-2 p-3">
          <div className="text-xs">
            <b className="block text-[13px]">Pengingat pasang eSIM</b>
            <span className="text-muted-foreground">
              Kirim email ke semua pelanggan yang eSIM-nya siap tetapi belum dipasang.
            </span>
          </div>
          {bulk.phase === "confirm" || bulk.phase === "sending" ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold">Kirim ke {bulk.count} pelanggan?</span>
              <button
                type="button"
                onClick={() => void sendBulk()}
                disabled={bulk.phase === "sending"}
                className="min-h-9 rounded-lg bg-brand-red px-3 font-semibold text-white disabled:opacity-50"
              >
                {bulk.phase === "sending" ? "Mengirim…" : "Ya, kirim"}
              </button>
              <button
                type="button"
                onClick={() => setBulk({ phase: "idle", count: 0, text: "" })}
                disabled={bulk.phase === "sending"}
                className="min-h-9 rounded-lg border border-border px-3 font-semibold"
              >
                Batal
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs">
              {bulk.text && (
                <span role="status" className="text-muted-foreground">
                  {bulk.text}
                </span>
              )}
              <button
                type="button"
                onClick={() => void prepareBulk()}
                disabled={bulk.phase === "loading"}
                className="min-h-9 rounded-lg border border-border bg-surface px-3 font-semibold disabled:opacity-50"
              >
                {bulk.phase === "loading" ? "Menghitung…" : "Kirim pengingat massal"}
              </button>
            </div>
          )}
        </AdminSurface>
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
          <div className="mt-2">
            <FilterChips
              label="Filter status order"
              value={search.status}
              onChange={(status) => go({ status, page: 0 })}
              options={ADMIN_ORDER_STATUSES.map((value) => ({
                id: value,
                label: value === "ALL" ? "Semua" : humanizeAdminStatus(value),
              }))}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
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
        <SectionHeader
          title="Daftar order"
          meta={`Halaman ${search.page + 1} · ${privateMode ? "••" : orders.length} order`}
        />
        <div className="flex items-start gap-3">
          <AdminSurface className="min-w-0 flex-1 p-3">
            <OrderDeleteBar state={del} />
            <div className="overflow-auto">
              <table className="w-full min-w-[860px] text-xs">
                <thead className="border-b text-left text-muted-foreground">
                  <tr>
                    <th className="w-8 px-2.5 py-2">
                      <input
                        type="checkbox"
                        aria-label="Pilih semua"
                        checked={orders.length > 0 && del.count === orders.length}
                        onChange={() =>
                          del.toggleAll(
                            orders.map((o) => ({
                              kind: "esim" as const,
                              code: o.displayIdentifier,
                            })),
                          )
                        }
                      />
                    </th>
                    {[
                      "Order",
                      "Pembeli",
                      "Paket / total",
                      "Bayar",
                      "Alur eSIM & pemakaian",
                      "Waktu",
                    ].map((x) => (
                      <th key={x} className="px-2.5 py-2 font-medium">
                        {x}
                      </th>
                    ))}
                    <th className="w-8" />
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
                        <td className="px-2.5 py-2" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Pilih ${order.displayIdentifier}`}
                            checked={del.isSelected({
                              kind: "esim",
                              code: order.displayIdentifier,
                            })}
                            onChange={() =>
                              del.toggle({ kind: "esim", code: order.displayIdentifier })
                            }
                          />
                        </td>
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
                          <div className="mt-1">
                            {order.usage.state === "none" ? (
                              <span className="text-[11px] text-muted-foreground">
                                eSIM: {humanizeAdminStatus(order.provisioningStatus)}
                              </span>
                            ) : (
                              <UsageBar
                                percent={order.usage.usedPercent}
                                label={order.usage.detail ?? order.usage.label}
                              />
                            )}
                          </div>
                        </td>
                        <td className="px-2.5 py-2 text-muted-foreground">
                          {formatAdminDateTime(order.createdAt)}
                          <div>Update {formatAdminDateTime(order.updatedAt)}</div>
                        </td>
                        <td className="px-1">
                          <RowDeleteButton
                            disabled={del.busy}
                            onClick={() =>
                              void del.remove([{ kind: "esim", code: order.displayIdentifier }])
                            }
                          />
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
                {current.usage.state === "unused" && current.status === "READY" && (
                  <span className="mt-1.5 block">
                    <button
                      type="button"
                      onClick={() => void sendReminder(current.detailHref.split("/").pop() ?? "")}
                      disabled={reminder?.text === "Mengirim…"}
                      className="min-h-9 rounded-lg border border-border bg-surface px-3 text-xs font-semibold disabled:opacity-50"
                    >
                      Kirim pengingat pasang eSIM
                    </button>
                    {reminder && reminder.id === current.detailHref.split("/").pop() && (
                      <span role="status" className="mt-1 block text-[11px] text-muted-foreground">
                        {reminder.text}
                      </span>
                    )}
                  </span>
                )}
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
