import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { getResellerDashboardStats } from "@/lib/reseller.fn";
import { rupiah } from "@/lib/pricing";

type Stats = Awaited<ReturnType<typeof getResellerDashboardStats>>;
type Point = Stats["series"][number];
type Metric = "views" | "orders" | "profit";

const METRICS: [Metric, string][] = [
  ["views", "Kunjungan"],
  ["orders", "Pesanan"],
  ["profit", "Untung"],
];

const sum = (a: Point[], k: keyof Omit<Point, "day">) => a.reduce((n, p) => n + p[k], 0);
const fmt = (m: Metric, v: number) => (m === "profit" ? rupiah(v) : v.toLocaleString("id-ID"));

function Delta({ now, before }: { now: number; before: number }) {
  if (!before && !now) return <span className="text-[10px] text-muted-foreground">—</span>;
  if (!before) return <span className="text-[10px] font-semibold text-emerald-700">baru</span>;
  const pct = Math.round(((now - before) / before) * 100);
  return (
    <span className={`text-[10px] font-semibold ${pct >= 0 ? "text-emerald-700" : "text-red-700"}`}>
      {pct >= 0 ? "▲" : "▼"} {Math.abs(pct)}%
    </span>
  );
}

function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const pts = values
    .map((v, i) => `${(i / Math.max(1, values.length - 1)) * 100},${22 - (v / max) * 20}`)
    .join(" ");
  return (
    <svg viewBox="0 0 100 24" className="h-6 w-full" preserveAspectRatio="none" aria-hidden="true">
      <polyline
        points={pts}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function Chart({ data, metric }: { data: Point[]; metric: Metric }) {
  const vals = data.map((p) =>
    metric === "views" ? p.views : metric === "orders" ? p.orders : p.profit,
  );
  const max = Math.max(1, ...vals);
  const [hover, setHover] = useState<number | null>(null);
  const i = hover ?? vals.length - 1;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-[12px]">
        <span className="font-semibold">{fmt(metric, vals[i] ?? 0)}</span>
        <span className="text-muted-foreground">
          {new Date(`${data[i]?.day}T00:00:00`).toLocaleDateString("id-ID", {
            day: "numeric",
            month: "short",
          })}
        </span>
      </div>
      <div className="flex h-28 items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
        {vals.map((v, idx) => (
          <button
            key={data[idx]!.day}
            type="button"
            aria-label={`${data[idx]!.day}: ${fmt(metric, v)}`}
            onClick={() => setHover(idx)}
            onMouseEnter={() => setHover(idx)}
            className="flex h-full min-w-0 flex-1 items-end"
          >
            <span
              className={`block w-full rounded-t ${idx === i ? "bg-brand-red" : "bg-brand-red/35"}`}
              style={{ height: `${Math.max(v > 0 ? 6 : 2, Math.round((v / max) * 100))}%` }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}

export function ResellerStats({ markupPercent }: { markupPercent: number }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [range, setRange] = useState<7 | 28>(7);
  const [metric, setMetric] = useState<Metric>("profit");
  useEffect(() => {
    getResellerDashboardStats()
      .then(setStats)
      .catch(() => undefined);
  }, []);
  const view = useMemo(() => {
    if (!stats) return null;
    const cur = stats.series.slice(-range);
    const prev = stats.series.slice(-range * 2, -range);
    return { cur, prev };
  }, [stats, range]);
  if (!stats || !view)
    return <div className="h-40 animate-pulse rounded-2xl bg-card" aria-label="Memuat statistik" />;
  const { cur, prev } = view;
  const views = sum(cur, "views");
  const checkouts = sum(cur, "checkouts");
  const storeOrders = sum(cur, "storeOrders");
  const kpis: {
    label: string;
    value: string;
    now: number;
    before: number;
    spark: number[];
    tone?: string;
  }[] = [
    {
      label: "Kunjungan toko",
      value: views.toLocaleString("id-ID"),
      now: views,
      before: sum(prev, "views"),
      spark: cur.map((p) => p.views),
    },
    {
      label: "Pesanan dibayar",
      value: String(sum(cur, "orders")),
      now: sum(cur, "orders"),
      before: sum(prev, "orders"),
      spark: cur.map((p) => p.orders),
    },
    {
      label: "Penjualan",
      value: rupiah(sum(cur, "sales")),
      now: sum(cur, "sales"),
      before: sum(prev, "sales"),
      spark: cur.map((p) => p.sales),
    },
    {
      label: "Untung",
      value: rupiah(sum(cur, "profit")),
      now: sum(cur, "profit"),
      before: sum(prev, "profit"),
      spark: cur.map((p) => p.profit),
      tone: "text-emerald-700",
    },
  ];
  const conv = views ? ((storeOrders / views) * 100).toFixed(1).replace(".", ",") : "0";
  const funnel: [string, number][] = [
    ["Kunjungan", views],
    ["Mulai checkout", checkouts],
    ["Dibayar", storeOrders],
  ];
  const checklist: [boolean, string, string, string][] = [
    [
      stats.setup.pricesSet,
      "Atur harga jual",
      "/reseller/harga",
      "Harga sendiri atau markup massal",
    ],
    [stats.setup.hasPromo, "Buat kode promo", "/reseller/bagikan", "Dorong pembeli pertama"],
    [stats.setup.hasDomain, "Pasang domain toko", "/reseller/domain", "Merek lebih profesional"],
  ];
  const todo = checklist.filter(([done]) => !done);
  return (
    <div className="space-y-3">
      {stats.pendingStore > 0 && (
        <Link
          to="/reseller/notifikasi"
          className="block rounded-xl bg-amber-50 p-3 text-[12px] text-amber-900"
        >
          {stats.pendingStore} pesanan toko menunggu pembayaran pelanggan.{" "}
          <span className="font-semibold underline">Lihat notifikasi</span>
        </Link>
      )}
      <div className="flex items-center justify-between px-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
          Ringkasan
        </p>
        <div className="flex gap-1 rounded-full bg-secondary p-0.5 text-[11px] font-semibold">
          {([7, 28] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`min-h-7 rounded-full px-3 ${range === r ? "bg-card shadow-sm" : "text-muted-foreground"}`}
            >
              {r} hari
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-2xl bg-card p-3">
            <p className="text-[11px] font-medium text-muted-foreground">{k.label}</p>
            <p className={`text-[17px] font-bold tracking-tight ${k.tone ?? ""}`}>{k.value}</p>
            <div className="flex items-center justify-between gap-2">
              <Delta now={k.now} before={k.before} />
              <span className="w-14 text-brand-red/70">
                <Spark values={k.spark} />
              </span>
            </div>
          </div>
        ))}
      </div>

      <section className="space-y-2 rounded-2xl bg-card p-3">
        <div className="flex gap-1.5">
          {METRICS.map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setMetric(k)}
              className={`min-h-8 rounded-full border px-3 text-[12px] font-semibold ${metric === k ? "border-brand-red bg-red-50 text-brand-red" : "border-border"}`}
            >
              {l}
            </button>
          ))}
        </div>
        <Chart data={cur} metric={metric} />
      </section>

      <section className="space-y-2 rounded-2xl bg-card p-3">
        <div className="flex items-baseline justify-between">
          <p className="text-[13px] font-semibold">Corong penjualan toko</p>
          <p className="text-[11px] text-muted-foreground">Konversi {conv}%</p>
        </div>
        {funnel.map(([label, n], i) => (
          <div key={label}>
            <div className="mb-0.5 flex justify-between text-[12px]">
              <span>{label}</span>
              <span className="font-semibold">{n.toLocaleString("id-ID")}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-secondary">
              <div
                className={`h-full rounded-full ${i === 2 ? "bg-emerald-600" : "bg-brand-red/60"}`}
                style={{
                  width: `${funnel[0]![1] ? Math.max(n ? 3 : 0, Math.round((n / funnel[0]![1]) * 100)) : 0}%`,
                }}
              />
            </div>
          </div>
        ))}
        {views < 20 && (
          <p className="text-[11px] text-muted-foreground">
            Data kunjungan masih sedikit. Bagikan tautan toko supaya angkanya terisi.
          </p>
        )}
      </section>

      <section className="rounded-2xl bg-card">
        <p className="px-3 pt-3 text-[13px] font-semibold">Paket terlaris (28 hari)</p>
        {stats.top.length === 0 ? (
          <p className="p-3 text-[12px] text-muted-foreground">Belum ada penjualan.</p>
        ) : (
          <ul className="divide-y divide-border/50">
            {stats.top.map((p, i) => (
              <li key={p.name} className="flex items-center gap-3 px-3 py-2.5 text-[13px]">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-bold">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                <span className="shrink-0 text-right">
                  <span className="block font-semibold text-emerald-700">
                    +{rupiah(p.profitIdr)}
                  </span>
                  <span className="block text-[10px] text-muted-foreground">{p.n} terjual</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {todo.length > 0 && (
        <section className="space-y-1 rounded-2xl bg-card p-3">
          <p className="text-[13px] font-semibold">
            Lengkapi toko Anda ({checklist.length - todo.length}/{checklist.length})
          </p>
          {todo.map(([, title, to, hint]) => (
            <Link
              key={title}
              to={to}
              className="flex min-h-11 items-center justify-between border-b border-border/50 text-[13px] last:border-b-0"
            >
              <span>
                <span className="block font-medium">{title}</span>
                <span className="block text-[11px] text-muted-foreground">{hint}</span>
              </span>
              <span className="text-muted-foreground" aria-hidden="true">
                ›
              </span>
            </Link>
          ))}
        </section>
      )}
      <p className="px-1 text-[10px] text-muted-foreground">
        Markup default toko {markupPercent}%. Kunjungan dihitung tiap halaman toko dibuka.
      </p>
    </div>
  );
}
