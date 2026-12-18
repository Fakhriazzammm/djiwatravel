import { Eye, EyeOff, FileClock, RefreshCw, UserCog } from "lucide-react";
import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminPayments } from "@/lib/admin-read-model.fn";
import { getAdminActions } from "@/lib/admin-audit.fn";
import { normalizePaymentQuery } from "@/lib/admin-metrics";
import {
  ageFrom,
  formatAdminDateTime,
  humanizeAdminStatus,
  projectAdminAmount,
  projectAdminIdentifier,
} from "@/lib/admin-display";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";

const auditSearch = z.object({
  tab: z.enum(["actions", "payments"]).default("actions"),
  page: z.coerce.number().int().min(0).max(200).default(0),
});

export const Route = createFileRoute("/admin/audit-log")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  validateSearch: auditSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => ({
    tab: deps.tab,
    actions: deps.tab === "actions" ? await getAdminActions({ data: { page: deps.page } }) : null,
    events:
      deps.tab === "payments"
        ? await getAdminPayments({
            data: normalizePaymentQuery({
              sort: "updatedAt",
              dir: "desc",
              page: deps.page,
              pageSize: 30,
            }),
          })
        : null,
  }),
  component: Page,
});

const ACTION_LABELS: Record<string, string> = {
  "refund.approve": "Refund disetujui",
  "refund.reject": "Refund ditolak",
  "support.reply": "Balasan support",
  "support.status": "Status support diubah",
  "provisioning.retry": "Retry provisioning",
  "finance.expense": "Pengeluaran dicatat",
};

/**
 * Two read-only trails: what admins did (admin_audit_logs) and what payment providers reported.
 * Both use masked projections, so no raw payload, customer contact, or secret reaches the browser.
 */
function Page() {
  const { tab, actions, events } = Route.useLoaderData();
  const search = Route.useSearch();
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = (patch: Partial<z.infer<typeof auditSearch>>) =>
    void router.navigate({ to: "/admin/audit-log", search: { ...search, ...patch } } as never);
  const refresh = async () => {
    setBusy(true);
    try {
      await router.invalidate();
    } finally {
      setBusy(false);
    }
  };
  const page = actions?.page ?? events?.page ?? 0;
  const hasMore = actions?.hasMore ?? events?.hasMore ?? false;
  const total = actions?.total ?? events?.total ?? 0;

  const rowCount = actions?.rows.length ?? events?.rows.length ?? 0;
  const flagged = events?.rows.filter((event) => event.lastError).length ?? 0;
  const stats =
    tab === "actions"
      ? [
          { label: "Total aksi", value: String(total), detail: "tercatat" },
          { label: "Halaman", value: String(page + 1), detail: `${rowCount} baris` },
        ]
      : [
          { label: "Total event", value: String(total), detail: "dari provider" },
          { label: "Halaman", value: String(page + 1), detail: `${rowCount} baris` },
          {
            label: "Perlu tindak lanjut",
            value: String(flagged),
            detail: "di halaman ini",
            tone: flagged > 0 ? ("warn" as const) : ("good" as const),
          },
        ];

  return (
    <AdminShell title="Audit log" subtitle="Aksi admin dan peristiwa pembayaran">
      <div className="space-y-3">
        <AdminSurface>
          <AdminStatStrip items={stats} columns={3} />
        </AdminSurface>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex gap-1 rounded-xl border border-border/70 bg-surface p-1"
            role="group"
            aria-label="Jenis log"
          >
            {(
              [
                ["actions", "Aksi admin"],
                ["payments", "Event pembayaran"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={tab === key}
                onClick={() => go({ tab: key, page: 0 })}
                className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${tab === key ? "bg-brand-red-soft text-brand-red" : "text-muted-foreground hover:bg-secondary"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            {tab === "payments" && (
              <button
                type="button"
                onClick={() => setHidden((value) => !value)}
                aria-pressed={hidden}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-muted-foreground hover:bg-secondary"
              >
                {hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                {hidden ? "Tampilkan" : "Sembunyikan"}
              </button>
            )}
            <button
              type="button"
              onClick={() => void refresh()}
              disabled={busy}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-muted-foreground hover:bg-secondary disabled:opacity-50"
            >
              <RefreshCw className={`size-3.5 ${busy ? "animate-spin" : ""}`} />
              Segarkan
            </button>
          </div>
        </div>

        <AdminSurface className="p-4">
          <SectionHeading
            title={tab === "actions" ? "Aksi admin" : "Peristiwa pembayaran"}
            detail={
              tab === "actions"
                ? "Siapa mengubah apa: refund, support, provisioning, keuangan, dan pengaturan."
                : "Status pembayaran, error pemrosesan, dan referensi ter-mask."
            }
          />

          {actions &&
            (actions.rows.length === 0 ? (
              <Empty
                title="Belum ada aksi admin tercatat"
                detail="Aksi baru akan muncul di sini."
              />
            ) : (
              <>
                <div className="mt-3 hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-[13px]">
                    <thead className="text-[11px] text-muted-foreground">
                      <tr className="border-b border-border/60">
                        <th className="py-2 pr-3 font-medium">Aksi</th>
                        <th className="py-2 pr-3 font-medium">Admin</th>
                        <th className="py-2 pr-3 font-medium">Alasan</th>
                        <th className="py-2 pr-3 font-medium">Waktu</th>
                        <th className="py-2 text-right font-medium">Tautan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {actions.rows.map((row) => (
                        <tr key={row.id}>
                          <td className="py-2.5 pr-3 font-semibold">
                            {ACTION_LABELS[row.action] ?? row.action}
                          </td>
                          <td className="py-2.5 pr-3">{row.actor}</td>
                          <td className="max-w-[22rem] truncate py-2.5 pr-3 text-muted-foreground">
                            {row.reason}
                          </td>
                          <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-muted-foreground">
                            {formatAdminDateTime(row.createdAt)}
                          </td>
                          <td className="py-2.5 text-right">
                            {row.entityType === "order" && row.entityId ? (
                              <Link
                                to={`/admin/orders/${row.entityId}` as never}
                                className="text-xs font-semibold text-brand-red"
                              >
                                Buka order
                              </Link>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-3 divide-y divide-border/60 md:hidden">
                  {actions.rows.map((row) => (
                    <div key={row.id} className="flex items-center gap-3 py-2.5">
                      <span className="rounded-xl bg-secondary p-2">
                        <UserCog className="size-4 text-brand-red" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold">
                          {ACTION_LABELS[row.action] ?? row.action}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {row.actor} · {row.reason}
                        </p>
                      </div>
                      <div className="shrink-0 text-right text-[11px] text-muted-foreground">
                        <p>{formatAdminDateTime(row.createdAt)}</p>
                        {row.entityType === "order" && row.entityId ? (
                          <Link
                            to={`/admin/orders/${row.entityId}` as never}
                            className="font-semibold text-brand-red"
                          >
                            Buka order
                          </Link>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ))}

          {events &&
            (events.rows.length === 0 ? (
              <Empty
                title="Belum ada peristiwa tercatat"
                detail="Log terisi otomatis saat webhook pembayaran atau provider diterima."
              />
            ) : (
              <>
                <div className="mt-3 hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-[13px]">
                    <thead className="text-[11px] text-muted-foreground">
                      <tr className="border-b border-border/60">
                        <th className="py-2 pr-3 font-medium">Referensi</th>
                        <th className="py-2 pr-3 font-medium">Status</th>
                        <th className="py-2 pr-3 font-medium">Event</th>
                        <th className="py-2 pr-3 font-medium">Waktu</th>
                        <th className="py-2 pr-3 text-right font-medium">Jumlah</th>
                        <th className="py-2 text-right font-medium">Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {events.rows.map((event) => (
                        <tr key={event.detailHref} className="hover:bg-secondary/40">
                          <td className="py-2.5 pr-3 font-semibold">
                            <Link to={event.detailHref as never} className="hover:underline">
                              {projectAdminIdentifier(event.displayIdentifier, hidden)}
                            </Link>
                          </td>
                          <td className="py-2.5 pr-3">{humanizeAdminStatus(event.status)}</td>
                          <td className="py-2.5 pr-3 text-xs text-muted-foreground">
                            {event.eventType ?? "—"}
                          </td>
                          <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-muted-foreground">
                            {formatAdminDateTime(event.createdAt)} · {ageFrom(event.createdAt)} lalu
                          </td>
                          <td className="whitespace-nowrap py-2.5 pr-3 text-right font-semibold tabular-nums">
                            {projectAdminAmount(event.amount, event.currencyCode, hidden)}
                          </td>
                          <td className="py-2.5 text-right">
                            <StatusPill tone={event.lastError ? "warn" : "good"}>
                              {event.lastError ? "Perlu tindak lanjut" : "Tercatat"}
                            </StatusPill>
                            {event.lastError && (
                              <p className="mt-0.5 max-w-[16rem] truncate text-[11px] text-[#b87400]">
                                Error: {event.lastError}
                              </p>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-3 divide-y divide-border/60 md:hidden">
                  {events.rows.map((event) => (
                    <Link
                      key={event.detailHref}
                      to={event.detailHref as never}
                      className="flex min-h-16 items-center gap-3 py-2.5"
                    >
                      <span className="rounded-xl bg-secondary p-2">
                        <FileClock className="size-4 text-brand-red" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold">
                          {projectAdminIdentifier(event.displayIdentifier, hidden)} ·{" "}
                          {humanizeAdminStatus(event.status)}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {formatAdminDateTime(event.createdAt)} · {ageFrom(event.createdAt)} lalu
                          {event.eventType ? ` · ${event.eventType}` : ""}
                        </p>
                        {event.lastError && (
                          <p className="truncate text-xs text-[#b87400]">
                            Error: {event.lastError}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[13px] font-semibold tabular-nums">
                          {projectAdminAmount(event.amount, event.currencyCode, hidden)}
                        </p>
                        <StatusPill tone={event.lastError ? "warn" : "good"}>
                          {event.lastError ? "Perlu tindak lanjut" : "Tercatat"}
                        </StatusPill>
                      </div>
                    </Link>
                  ))}
                </div>
              </>
            ))}

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
            <span>
              Halaman {page + 1} · {total} total
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={page === 0}
                aria-label="Halaman sebelumnya"
                onClick={() => go({ page: page - 1 })}
                className="min-h-9 rounded-xl border border-border px-3 disabled:opacity-40"
              >
                ‹
              </button>
              <button
                type="button"
                disabled={!hasMore}
                aria-label="Halaman berikutnya"
                onClick={() => go({ page: page + 1 })}
                className="min-h-9 rounded-xl border border-border px-3 disabled:opacity-40"
              >
                ›
              </button>
            </div>
          </div>
        </AdminSurface>
      </div>
    </AdminShell>
  );
}

function Empty({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="mt-3 flex items-start gap-3 rounded-xl bg-secondary/50 p-3">
      <FileClock className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}
