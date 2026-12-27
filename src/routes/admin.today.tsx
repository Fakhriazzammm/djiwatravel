import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { z } from "zod";
import { AdminShell } from "@/components/admin-shell";
import { AdminRangePicker } from "@/components/admin-range-picker";
import { TrafficPanel, type DashboardAlert } from "@/components/admin-traffic-panel";
import {
  Block,
  Cap,
  TrafficLine,
  TrafficRows,
  rupiahShort,
} from "@/components/admin-traffic-parts";
import { getAdminDashboard } from "@/lib/admin-read-model.fn";
import { getAdminAlerts } from "@/lib/analytics-insights.fn";
import { getTrafficDashboard } from "@/lib/traffic-dashboard.fn";
import { RANGE_KEYS, parseDay } from "@/lib/date-range";
import { EsimKpis, MONO_LABEL } from "@/components/admin-esim-ui";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminToday } from "@/lib/admin-today.fn";
import type { AdminTodayData } from "@/lib/admin-today.server";

export const Route = createFileRoute("/admin/today")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  validateSearch: z.object({
    range: z.enum(RANGE_KEYS).catch("24j").default("24j"),
    from: z.string().optional().catch(undefined),
    to: z.string().optional().catch(undefined),
    view: z.enum(["ringkas", "detail"]).catch("ringkas").default("ringkas"),
  }),
  loaderDeps: ({ search }) => ({
    range: search.range,
    from: parseDay(search.from) === null ? undefined : search.from,
    to: parseDay(search.to) === null ? undefined : search.to,
  }),
  loader: async ({ deps }) => {
    const [today, ops, census, insightAlerts] = await Promise.all([
      getAdminToday(),
      getAdminDashboard({ data: { period: "daily" } }),
      getTrafficDashboard({ data: deps }),
      getAdminAlerts(),
    ]);
    return { today, provider: ops.providerBalance, census, insightAlerts };
  },
  component: AdminToday,
});

const LOW_BALANCE_USD = 5;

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
  const { today: data, provider, census, insightAlerts } = Route.useLoaderData();
  const { range, from, to, view } = Route.useSearch();
  const router = useRouter();
  const navigate = useNavigate({ from: "/admin/today" });
  const { kpis } = data;
  const delta =
    kpis.revenueYesterday > 0
      ? Math.round(((kpis.revenueToday - kpis.revenueYesterday) / kpis.revenueYesterday) * 100)
      : null;
  const sales = census?.sales;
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
      detail: kpis.tasks ? "Lihat antrean" : "Semua beres",
      danger: kpis.tasks > 0,
    },
    {
      label: "Online sekarang",
      value: String(census?.live.online ?? 0),
      detail: "pembaca 5 menit terakhir",
    },
    {
      label: `Pengunjung · ${census?.window.label ?? ""}`,
      value: String(sales?.visitors ?? 0),
      detail: `${sales?.orders ?? 0} order · ${sales?.conversionPct ?? 0}% bayar`,
    },
    {
      label: "Integrasi",
      value: `${data.health.filter((h) => h.ok).length}/${data.health.length}`,
      detail: "kredensial & webhook",
    },
  ];
  const alerts: DashboardAlert[] = [];
  if (provider.state !== "ok")
    alerts.push({
      key: "provider",
      text: `Saldo ${provider.providerLabel} tidak terbaca`,
      href: "/admin/settings",
      danger: true,
    });
  else if (provider.usd !== null && provider.usd < LOW_BALANCE_USD)
    alerts.push({
      key: "low",
      text: `Saldo ${provider.providerLabel} rendah`,
      href: "/admin/finance",
      danger: false,
    });
  const critical = insightAlerts.filter((a) => a.severity === "critical").length;
  if (insightAlerts.length > 0)
    alerts.push({
      key: "insights",
      text: `${insightAlerts.length} peringatan analitik${critical ? ` (${critical} kritis)` : ""}`,
      href: "/admin/analytics",
      danger: critical > 0,
    });
  const providerLabel =
    provider.state === "ok" && provider.usd !== null
      ? `${provider.providerLabel} US$${provider.usd.toFixed(2)}`
      : "tidak terbaca";
  const rangeValue = { range, from, to };

  const tab = (v: "ringkas" | "detail", label: string) => (
    <button
      type="button"
      onClick={() => void navigate({ search: (prev) => ({ ...prev, view: v }) })}
      aria-pressed={view === v}
      className={`h-7 px-3 font-mono text-[10.5px] font-semibold uppercase tracking-wider ${view === v ? "bg-foreground text-background" : "text-muted-foreground hover:bg-secondary"}`}
    >
      {label}
    </button>
  );

  return (
    <AdminShell
      title="Hari ini — semua layanan"
      subtitle="Antrean tindakan, kesehatan layanan, dan lalu lintas dalam satu layar."
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="inline-flex border border-border bg-surface">
          {tab("ringkas", "Ringkas")}
          {tab("detail", "Detail lalu lintas")}
        </div>
        {view === "ringkas" && (
          <AdminRangePicker to="/admin/today" search={{ view }} value={rangeValue} />
        )}
        <p className="ml-auto flex items-center gap-1.5 font-mono text-[10.5px] text-muted-foreground">
          saldo {providerLabel}
          {alerts.map((a) => (
            <Link
              key={a.key}
              to={a.href as never}
              className={`px-1.5 py-0.5 ${a.danger ? "bg-[#fff0ef] text-destructive" : "bg-[#fff4df] text-[#9a6100]"}`}
            >
              {a.text}
            </Link>
          ))}
        </p>
        <button
          type="button"
          aria-label="Muat ulang"
          onClick={() => void router.invalidate()}
          className="inline-flex size-7 items-center justify-center border border-border bg-surface text-muted-foreground hover:bg-secondary"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
        </button>
      </div>

      {view === "detail" ? (
        <TrafficPanel
          data={census}
          range={rangeValue}
          alerts={alerts}
          providerLabel={providerLabel}
          basePath="/admin/today"
          baseSearch={{ view }}
        />
      ) : (
        <>
          <EsimKpis
            items={stats.map((s) => ({
              label: s.label,
              value: s.value,
              detail: s.detail,
              ...(s.danger ? { tone: "danger" as const } : {}),
            }))}
          />

          <div className="mt-2 grid grid-cols-2 gap-px border border-border bg-border md:grid-cols-3 xl:grid-cols-5">
            {data.services.map((v) => (
              <Link
                key={v.key}
                to={v.href as never}
                hash={v.hash ?? ""}
                className="flex items-center gap-2 bg-surface px-2.5 py-1.5 hover:bg-secondary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red"
              >
                <span
                  aria-hidden="true"
                  className={`size-2 shrink-0 rounded-full ${DOT[v.tone]}`}
                />
                <span className="min-w-0 flex-1">
                  <b className={`block truncate ${MONO_LABEL}`}>{v.name}</b>
                  <span className="block truncate text-[12px] tabular-nums">
                    <b className="font-medium">{v.value}</b>{" "}
                    <span className="text-muted-foreground">· {v.detail}</span>
                  </span>
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-2 grid gap-2 lg:grid-cols-3 lg:[&>*]:max-h-[calc(100vh-330px)] lg:[&>*]:min-h-[220px] lg:[&>*]:overflow-auto">
            <Block>
              <div className="sticky top-0 flex items-center bg-surface px-3 py-2">
                <h2 className={`flex-1 ${MONO_LABEL}`}>Perlu tindakan sekarang</h2>
                <span className="text-[10.5px] text-muted-foreground">paling mendesak dulu</span>
              </div>
              {data.tasks.length === 0 ? (
                <p className="border-t border-border/60 px-3 py-6 text-center text-xs text-muted-foreground">
                  Tidak ada yang perlu ditangani. Semua layanan normal.
                </p>
              ) : (
                data.tasks.map((t) => (
                  <div
                    key={`${t.tag}-${t.title}`}
                    className="flex items-center gap-2 border-t border-border/60 px-3 py-1.5"
                  >
                    <span
                      className={`w-14 shrink-0 px-1 py-0.5 text-center font-mono text-[9.5px] font-semibold uppercase ${TASK_TONE[t.tone]}`}
                    >
                      {t.tag}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-semibold">{t.title}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{t.meta}</p>
                    </div>
                    <Link
                      to={t.href as never}
                      hash={t.hash ?? ""}
                      className="inline-flex h-6 shrink-0 items-center bg-foreground px-2 text-[11px] font-semibold text-background"
                    >
                      {t.action}
                    </Link>
                  </div>
                ))
              )}
            </Block>

            <Block className="p-3">
              <Cap>Pendapatan · {census?.window.label}</Cap>
              {census && (
                <TrafficLine
                  points={census.series.revenue}
                  color="#d92b2b"
                  format={rupiahShort}
                  height={110}
                />
              )}
              <Cap className="mt-2">Per produk</Cap>
              <TrafficRows rows={sales?.byProduct ?? []} money empty="Belum ada penjualan." />
              <Cap className="mt-2">Per asal pengunjung</Cap>
              <TrafficRows rows={sales?.bySource ?? []} money empty="Belum ada penjualan." />
            </Block>

            <Block className="p-3">
              <Cap>Yang sedang dibuka</Cap>
              <TrafficRows
                rows={census?.live.paths ?? []}
                empty="Tidak ada pembaca dalam 5 menit terakhir."
              />
              <Cap className="mt-2">Halaman paling banyak dibaca</Cap>
              <TrafficRows rows={census?.pages.slice(0, 5) ?? []} empty="Belum ada data." />
              <div className="mt-2 flex items-center">
                <Cap className="flex-1">Kesehatan integrasi</Cap>
                <Link to="/admin/settings" className="text-[11px] font-semibold text-brand-red">
                  Detail
                </Link>
              </div>
              <ul className="mt-1 grid grid-cols-2 gap-x-3">
                {data.health.map((h) => (
                  <li key={h.name} className="flex items-center gap-1.5 py-0.5 text-[11px]">
                    <span
                      aria-hidden="true"
                      className={`size-1.5 shrink-0 rounded-full ${h.ok ? "bg-success" : "bg-destructive"}`}
                    />
                    <span className="min-w-0 flex-1 truncate">{h.name}</span>
                    {!h.ok && <span className="text-destructive">cek</span>}
                  </li>
                ))}
              </ul>
            </Block>
          </div>
        </>
      )}
    </AdminShell>
  );
}
