import { ArrowUpDown, CreditCard, Eye, EyeOff, RefreshCw, Search, X } from "lucide-react";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminPayments } from "@/lib/admin-read-model.fn";
import { MAX_PAYMENT_PAGE, normalizePaymentQuery, type PaymentSortKey } from "@/lib/admin-metrics";
import {
  ageFrom,
  formatAdminDateTime,
  humanizeAdminStatus,
  projectAdminCustomer,
  projectAdminIdentifier,
  projectAdminPrivacy,
  projectAdminTitle,
} from "@/lib/admin-display";
import { AdminShell, AdminStatStrip, AdminSurface, StatusPill } from "@/components/admin-shell";
import { useTypingPlaceholder } from "@/hooks/use-typing-placeholder";

const paymentSearch = z.object({
  q: z.string().default(""),
  status: z.string().default("ALL"),
  sort: z.enum(["createdAt", "updatedAt", "amount", "status"]).default("updatedAt"),
  dir: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(0).max(MAX_PAYMENT_PAGE).default(0),
});

export const Route = createFileRoute("/admin/payments")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  validateSearch: paymentSearch,
  loaderDeps: ({ search }) => ({ ...search }),
  loader: ({ deps }) =>
    getAdminPayments({
      data: normalizePaymentQuery({
        query: deps.q,
        status: deps.status,
        sort: deps.sort,
        dir: deps.dir,
        page: deps.page,
      }),
    }),
  component: AdminPayments,
});

const statuses = ["ALL", "PAID", "PAYMENT_PENDING", "FAILED", "EXPIRED", "PROVISIONING_FAILED"];
function AdminPayments() {
  const result = Route.useLoaderData();
  const router = useRouter();
  const search = Route.useSearch();
  const [privateMode, setPrivateMode] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const searchPlaceholder = useTypingPlaceholder({
    fallback: "Cari payment / order",
    examples: ["PAY-2026", "email customer", "order code"],
    paused: Boolean(search.q),
  });
  const updateSearch = (patch: Record<string, string | number>) =>
    void router.navigate({ to: "/admin/payments", search: { ...search, ...patch } } as never);
  const setSort = (key: PaymentSortKey) =>
    updateSearch({
      sort: key,
      dir: search.sort === key && search.dir === "desc" ? "asc" : "desc",
      page: 0,
    });
  const refresh = async () => {
    setRefreshing(true);
    try {
      await router.invalidate();
    } finally {
      setRefreshing(false);
    }
  };
  const displayAmount = (payment: (typeof result.rows)[number]) =>
    payment.amount === null || !payment.currencyCode
      ? "—"
      : privateMode
        ? `${payment.currencyCode} ••••`
        : `${payment.currencyCode} ${payment.amount.toLocaleString("id-ID")}`;

  const [selected, setSelected] = useState<string | null>(null);
  type PaymentRow = (typeof result.rows)[number];
  const current = result.rows.find((payment) => payment.detailHref === selected) ?? null;
  const failedOnPage = result.rows.filter((payment) => payment.lastError).length;
  const reason = (payment: PaymentRow) =>
    payment.lastError ?? payment.eventType ?? "Reason unknown";
  const method = (payment: PaymentRow) =>
    `${projectAdminPrivacy(payment.paymentProviderLabel ?? "Metode belum tercatat", privateMode)}${
      payment.paymentReference
        ? ` · ${projectAdminPrivacy(payment.paymentReference, privateMode)}`
        : ""
    }`;
  const iconButton =
    "min-h-10 min-w-10 rounded-xl border border-border bg-surface p-2 hover:bg-secondary";
  const sortButton = (key: PaymentSortKey, label: string) => (
    <button type="button" onClick={() => setSort(key)} className="inline-flex items-center gap-1">
      {label} <ArrowUpDown className="size-3" />
    </button>
  );
  return (
    <AdminShell
      title="Pembayaran"
      subtitle="Semua pembayaran: sudah dibayar, menunggu, gagal, dan kedaluwarsa."
    >
      <div className="space-y-2">
        <AdminStatStrip
          columns={3}
          items={[
            { label: "Total pembayaran", value: result.total },
            {
              label: "Ditampilkan",
              value: result.rows.length,
              detail: `Halaman ${result.page + 1}`,
            },
            {
              label: "Bermasalah",
              value: failedOnPage,
              tone: failedOnPage > 0 ? "danger" : "neutral",
              detail: "di halaman ini",
            },
          ]}
        />
        <AdminSurface className="p-2.5">
          <div className="flex gap-2" aria-live="polite">
            <label className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground" />
              <input
                value={search.q}
                onChange={(event) => updateSearch({ q: event.target.value, page: 0 })}
                placeholder={searchPlaceholder}
                aria-label="Cari payment atau order"
                className="min-h-10 w-full rounded-xl border border-border bg-secondary pl-9 pr-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <select
              aria-label="Filter status pembayaran"
              value={search.status}
              onChange={(event) => updateSearch({ status: event.target.value, page: 0 })}
              className="min-h-10 max-w-[132px] rounded-xl border border-border bg-surface px-2 text-xs"
            >
              {statuses.map((value) => (
                <option key={value} value={value}>
                  {value === "ALL" ? "Semua" : humanizeAdminStatus(value)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setPrivateMode((value) => !value)}
              aria-label="Mode privasi"
              aria-pressed={privateMode}
              className={iconButton}
            >
              {privateMode ? (
                <EyeOff className="mx-auto size-4" />
              ) : (
                <Eye className="mx-auto size-4" />
              )}
            </button>
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              aria-label="Refresh payments"
              className={iconButton}
            >
              <RefreshCw className={`mx-auto size-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>
        </AdminSurface>
        {result.rows.length === 0 ? (
          <AdminSurface className="p-4">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <CreditCard className="size-5" />
              Belum ada pembayaran yang cocok.
            </div>
          </AdminSurface>
        ) : (
          <>
            <div className="flex items-start gap-3">
              <AdminSurface className="hidden min-w-0 flex-1 p-3 lg:block">
                <div className="mb-2 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Pembayaran terbaru</span>
                  <span>
                    {result.rows.length} dari {result.total}
                  </span>
                </div>
                <div className="overflow-auto">
                  <table className="w-full min-w-[980px] text-left text-xs">
                    <thead className="border-b text-muted-foreground">
                      <tr>
                        <th className="px-2.5 py-2 font-medium">
                          {sortButton("status", "Status / reason")}
                        </th>
                        <th className="px-2.5 py-2 font-medium">Customer</th>
                        <th className="px-2.5 py-2 font-medium">Order</th>
                        <th className="px-2.5 py-2 font-medium">Paket</th>
                        <th className="px-2.5 py-2 font-medium">
                          {sortButton("amount", "Amount")}
                        </th>
                        <th className="px-2.5 py-2 font-medium">
                          {sortButton("createdAt", "Created")}
                        </th>
                        <th className="px-2.5 py-2 font-medium">
                          {sortButton("updatedAt", "Updated")}
                        </th>
                        <th className="px-2.5 py-2 font-medium">Age</th>
                        <th className="px-2.5 py-2 font-medium">Metode / referensi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {result.rows.map((payment) => (
                        <tr
                          key={payment.detailHref}
                          tabIndex={0}
                          onClick={() => setSelected(payment.detailHref)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setSelected(payment.detailHref);
                            }
                          }}
                          className={`cursor-pointer outline-none hover:bg-secondary focus-visible:bg-secondary ${
                            current?.detailHref === payment.detailHref ? "bg-secondary" : ""
                          }`}
                        >
                          <td className="px-2.5 py-2">
                            <StatusPill tone={payment.lastError ? "danger" : "warn"}>
                              {humanizeAdminStatus(payment.status)}
                            </StatusPill>
                            <span className="mt-1 block max-w-40 truncate text-[11px] text-destructive">
                              {reason(payment)}
                            </span>
                          </td>
                          <td className="px-2.5 py-2">
                            {projectAdminCustomer(payment.customer, privateMode).label}
                          </td>
                          <td className="px-2.5 py-2">
                            <Link
                              to={payment.detailHref as never}
                              onClick={(event) => event.stopPropagation()}
                              className="font-semibold text-brand-red"
                            >
                              {projectAdminIdentifier(payment.displayIdentifier, privateMode)}
                            </Link>
                          </td>
                          <td
                            className="max-w-44 truncate px-2.5 py-2"
                            title={projectAdminTitle(payment.itemSummary, privateMode)}
                          >
                            {projectAdminPrivacy(
                              payment.itemSummary ?? "Paket belum tersedia",
                              privateMode,
                            )}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2 font-semibold">
                            {displayAmount(payment)}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2 text-muted-foreground">
                            {formatAdminDateTime(payment.orderCreatedAt ?? payment.createdAt)}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2 text-muted-foreground">
                            {formatAdminDateTime(payment.updatedAt)}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2 text-muted-foreground">
                            {ageFrom(payment.updatedAt)}
                          </td>
                          <td className="max-w-40 truncate px-2.5 py-2">{method(payment)}</td>
                        </tr>
                      ))}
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
                        {projectAdminIdentifier(current.displayIdentifier, privateMode)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Update {formatAdminDateTime(current.updatedAt)} ·{" "}
                        {ageFrom(current.updatedAt)}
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
                      {projectAdminPrivacy(
                        current.itemSummary ?? "Paket belum tersedia",
                        privateMode,
                      )}
                    </b>
                    <span className="block">
                      {displayAmount(current)} · {method(current)}
                    </span>
                    <StatusPill tone={current.lastError ? "danger" : "warn"}>
                      {humanizeAdminStatus(current.status)}
                    </StatusPill>
                    <span className="block break-words text-xs text-destructive">
                      {reason(current)}
                    </span>
                  </div>
                  <div className="mt-3 text-[13px]">
                    <p className="font-semibold">
                      {projectAdminCustomer(current.customer, privateMode).label}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Order dibuat{" "}
                      {formatAdminDateTime(current.orderCreatedAt ?? current.createdAt)}
                    </p>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      to={current.detailHref as never}
                      className="inline-flex h-9 items-center rounded-[10px] bg-foreground px-4 text-xs font-semibold text-background"
                    >
                      Detail & aksi lengkap
                    </Link>
                  </div>
                </AdminSurface>
              )}
            </div>
            <div className="lg:hidden">
              <AdminSurface className="p-3">
                <div className="space-y-1.5">
                  {result.rows.map((payment) => (
                    <Link
                      key={payment.detailHref}
                      to={payment.detailHref as never}
                      className="block w-full rounded-xl bg-secondary p-2.5 text-left text-xs active:bg-secondary/70"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold">
                          {projectAdminIdentifier(payment.displayIdentifier, privateMode)}
                        </span>
                        <StatusPill tone={payment.lastError ? "danger" : "warn"}>
                          {humanizeAdminStatus(payment.status)}
                        </StatusPill>
                      </div>
                      <div className="mt-1 grid grid-cols-2 gap-x-3 text-[11px] text-muted-foreground">
                        <span className="truncate">
                          {projectAdminCustomer(payment.customer, privateMode).label}
                        </span>
                        <span className="truncate text-right">{displayAmount(payment)}</span>
                        <span className="truncate">
                          {projectAdminPrivacy(payment.itemSummary ?? "Paket —", privateMode)}
                        </span>
                        <span className="truncate text-right">{ageFrom(payment.updatedAt)}</span>
                      </div>
                      <p className="mt-1 truncate text-[10px] text-destructive">
                        {reason(payment)}
                      </p>
                    </Link>
                  ))}
                </div>
              </AdminSurface>
            </div>
          </>
        )}
        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <span>
            Halaman {result.page + 1} · {result.total} total
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={result.page === 0}
              onClick={() => updateSearch({ page: result.page - 1 })}
              className="min-h-9 rounded-lg border px-2.5 disabled:opacity-40"
            >
              ‹
            </button>
            <button
              type="button"
              disabled={!result.hasMore}
              onClick={() => updateSearch({ page: result.page + 1 })}
              className="min-h-9 rounded-lg border px-2.5 disabled:opacity-40"
            >
              ›
            </button>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
