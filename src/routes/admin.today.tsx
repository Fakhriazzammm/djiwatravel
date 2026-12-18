import { createFileRoute, Link } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { useRouter } from "@tanstack/react-router";
import { AdminShell, AdminSurface } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminToday } from "@/lib/admin-today.fn";
import type { AdminTodayData } from "@/lib/admin-today.server";

export const Route = createFileRoute("/admin/today")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: () => getAdminToday(),
  component: AdminToday,
});

const idr = (value: number) =>
  value >= 1_000_000
    ? `Rp ${(value / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt`
    : `Rp ${value.toLocaleString("id-ID")}`;

const TASK_TONE = {
  danger: "bg-[#fff0ef] text-destructive",
  warn: "bg-[#fff4df] text-[#9a6100]",
  neutral: "bg-secondary text-muted-foreground",
} as const;
const DOT = { good: "bg-success", warn: "bg-[#e5a000]", danger: "bg-destructive" } as const;

function AdminToday() {
  const data: AdminTodayData = Route.useLoaderData();
  const router = useRouter();
  const { kpis } = data;
  const delta =
    kpis.revenueYesterday > 0
      ? Math.round(((kpis.revenueToday - kpis.revenueYesterday) / kpis.revenueYesterday) * 100)
      : null;
  const max = Math.max(1, ...data.revenue.map((r) => r.total));
  const stats = [
    {
      label: "Omzet hari ini",
      value: idr(kpis.revenueToday),
      detail:
        delta === null ? "Belum ada pembanding" : `${delta >= 0 ? "+" : ""}${delta}% vs kemarin`,
    },
    {
      label: "Order dibayar",
      value: String(kpis.ordersToday),
      detail: `${kpis.pending} eSIM menunggu bayar`,
    },
    {
      label: "Perlu tindakan",
      value: String(kpis.tasks),
      detail: kpis.tasks ? "Lihat antrean di bawah" : "Semua beres",
      danger: kpis.tasks > 0,
    },
    {
      label: "Integrasi",
      value: `${data.health.filter((h) => h.ok).length}/${data.health.length}`,
      detail: "kredensial & webhook siap",
    },
  ];
  return (
    <AdminShell
      title="Hari ini — semua layanan"
      subtitle="Antrean tindakan dan kesehatan seluruh layanan."
    >
      <div className="mb-3 flex justify-end gap-2">
        <Link
          to="/admin/traffic"
          className="inline-flex min-h-9 items-center rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-muted-foreground hover:bg-secondary"
        >
          Lalu lintas
        </Link>
        <button
          type="button"
          onClick={() => void router.invalidate()}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-muted-foreground hover:bg-secondary"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" /> Muat ulang
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <AdminSurface key={s.label} className="p-4">
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p
              className={`mt-1 text-2xl font-bold tracking-tight tabular-nums ${s.danger ? "text-destructive" : ""}`}
            >
              {s.value}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{s.detail}</p>
          </AdminSurface>
        ))}
      </div>

      <h2 className="mb-2 mt-5 text-xs font-bold uppercase tracking-wide text-muted-foreground">
        Semua layanan sekilas
      </h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {data.services.map((v) => (
          <Link
            key={v.key}
            to={v.href as never}
            hash={v.hash ?? ""}
            className="block rounded-2xl border border-border/70 bg-surface p-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)] hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red"
          >
            <div className="flex items-center gap-2">
              <b className="flex-1 text-[13px]">{v.name}</b>
              <span aria-hidden="true" className={`size-2 rounded-full ${DOT[v.tone]}`} />
            </div>
            <p className="mt-1.5 text-lg font-bold">{v.value}</p>
            <p className="text-xs text-muted-foreground">{v.detail}</p>
          </Link>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-start gap-4">
        <AdminSurface className="min-w-0 flex-[2_1_460px] py-1.5">
          <div className="flex items-center px-4 py-3">
            <h2 className="flex-1 text-sm font-bold">Perlu tindakan sekarang</h2>
            <span className="text-xs text-muted-foreground">urut paling mendesak</span>
          </div>
          {data.tasks.length === 0 ? (
            <p className="border-t border-border/60 px-4 py-8 text-center text-sm text-muted-foreground">
              Tidak ada yang perlu ditangani. Semua layanan berjalan normal.
            </p>
          ) : (
            data.tasks.map((t) => (
              <div
                key={`${t.tag}-${t.title}`}
                className="flex items-center gap-3 border-t border-border/60 px-4 py-3"
              >
                <span
                  className={`min-w-16 rounded-full px-2.5 py-1 text-center text-[11px] font-bold ${TASK_TONE[t.tone]}`}
                >
                  {t.tag}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold">{t.title}</p>
                  <p className="text-xs text-muted-foreground">{t.meta}</p>
                </div>
                <Link
                  to={t.href as never}
                  hash={t.hash ?? ""}
                  className="inline-flex h-8 items-center rounded-[10px] bg-foreground px-3.5 text-xs font-semibold text-background"
                >
                  {t.action}
                </Link>
              </div>
            ))
          )}
        </AdminSurface>
        <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-4">
          <AdminSurface className="p-4">
            <h2 className="text-sm font-bold">Omzet 7 hari</h2>
            <div className="mt-3 flex h-24 items-end gap-2">
              {data.revenue.map((r, i) => (
                <div
                  key={r.day}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                  title={`${r.day}: ${idr(r.total)}`}
                >
                  <div
                    className={`w-full rounded-t-md ${i === data.revenue.length - 1 ? "bg-brand-red" : "bg-brand-red/30"}`}
                    style={{ height: `${Math.max(4, (r.total / max) * 100)}%` }}
                  />
                  <span className="text-[10px] text-muted-foreground">{r.day.slice(8)}</span>
                </div>
              ))}
            </div>
          </AdminSurface>
          <AdminSurface className="p-4">
            <div className="flex items-center">
              <h2 className="flex-1 text-sm font-bold">Kesehatan integrasi</h2>
              <Link to="/admin/settings" className="text-xs font-semibold text-brand-red">
                Detail
              </Link>
            </div>
            <ul className="mt-2">
              {data.health.map((h) => (
                <li
                  key={h.name}
                  className="flex items-center gap-2.5 border-t border-border/60 py-2 text-[13px] first:border-t-0"
                >
                  <span
                    aria-hidden="true"
                    className={`size-2 rounded-full ${h.ok ? "bg-success" : "bg-destructive"}`}
                  />
                  <span className="flex-1">{h.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {h.ok ? "Siap" : "Perlu dicek"}
                  </span>
                </li>
              ))}
            </ul>
          </AdminSurface>
        </div>
      </div>
    </AdminShell>
  );
}
