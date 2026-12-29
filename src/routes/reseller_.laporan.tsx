import { errorMessage } from "@/lib/error-message";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BackBar, Page } from "@/components/shell";
import { getResellerReport } from "@/lib/reseller.fn";
import { rupiah } from "@/lib/pricing";

export const Route = createFileRoute("/reseller_/laporan")({
  head: () => ({
    meta: [{ title: "Laporan reseller — Djiwa Travel" }, { name: "robots", content: "noindex" }],
  }),
  component: ReportPage,
});

type Report = Awaited<ReturnType<typeof getResellerReport>>;
const PERIODS = [7, 30, 90] as const;

function ReportPage() {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setData(null);
    setError(null);
    getResellerReport({ data: { days } } as never)
      .then(setData)
      .catch((e) => setError(errorMessage(e, "Gagal memuat laporan.")));
  }, [days]);
  const max = Math.max(1, ...(data?.bars ?? [0]));
  const unit = days === 7 ? "hr" : days === 30 ? "mg" : "bln";
  const kpis = data
    ? [
        ["Penjualan", rupiah(data.salesIdr), false],
        ["Untung", rupiah(data.profitIdr), true],
        ["eSIM terjual", String(data.count), false],
        ["Rata-rata untung", rupiah(data.avgProfitIdr), false],
      ]
    : [];
  return (
    <Page>
      <BackBar title="Laporan" fallbackTo="/reseller" />
      <p className="mb-3 text-[12px] text-muted-foreground">Penjualan dan untung toko Anda.</p>
      <div className="mb-3 flex gap-2">
        {PERIODS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDays(d)}
            className={`min-h-9 rounded-full border px-3.5 text-[13px] font-semibold ${days === d ? "border-brand-red bg-red-50 text-brand-red" : "border-border bg-card"}`}
          >
            {d} hari
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-[13px] text-red-700">
          {error}
        </p>
      )}
      {!data && !error && <p className="text-[13px] text-muted-foreground">Memuat…</p>}
      {data && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            {kpis.map(([label, value, good]) => (
              <div key={String(label)} className="rounded-2xl border border-border/60 bg-card p-3">
                <p className="text-[11px] text-muted-foreground">{label}</p>
                <p
                  className={`text-[18px] font-bold tracking-tight ${good ? "text-emerald-700" : ""}`}
                >
                  {value}
                </p>
              </div>
            ))}
          </div>
          <section className="rounded-2xl border border-border/60 bg-card p-3">
            <h2 className="text-[13px] font-semibold">Untung per periode</h2>
            <div className="mt-3 flex h-28 items-end gap-1.5">
              {data.bars.map((v, i) => (
                <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                  <div
                    className="w-full rounded-t-md bg-brand-red"
                    style={{
                      height: `${Math.max(v > 0 ? 6 : 2, Math.round((v / max) * 100))}%`,
                      opacity: v > 0 ? 1 : 0.2,
                    }}
                    title={rupiah(v)}
                  />
                  <span className="text-[10px] text-muted-foreground">
                    {unit}
                    {i + 1}
                  </span>
                </div>
              ))}
            </div>
          </section>
          <section className="rounded-2xl border border-border/60 bg-card">
            <h2 className="px-3 pt-3 text-[13px] font-semibold">Paket terlaris</h2>
            {data.top.length === 0 && (
              <p className="p-3 text-[13px] text-muted-foreground">
                Belum ada penjualan di periode ini.
              </p>
            )}
            <ul className="divide-y divide-border/60">
              {data.top.map((p) => (
                <li key={p.name} className="flex justify-between gap-3 px-3 py-2.5 text-[13px]">
                  <span className="min-w-0 truncate font-semibold">{p.name}</span>
                  <span className="shrink-0 text-muted-foreground">{p.n} terjual</span>
                </li>
              ))}
            </ul>
          </section>
          {data.toNextTier !== null && (
            <section className="rounded-2xl bg-red-50 p-3">
              <p className="text-[13px] font-bold text-red-900">Naik tingkat, untung lebih besar</p>
              <p className="mt-1 text-[12px] text-muted-foreground">
                Tambah {data.toNextTier} eSIM dalam 30 hari untuk naik tingkat. Harga grosir per
                eSIM jadi lebih murah.
              </p>
            </section>
          )}
          <Link
            to="/reseller/mutasi"
            className="block rounded-xl border border-border py-3 text-center text-[13px] font-semibold"
          >
            Lihat mutasi saldo
          </Link>
        </div>
      )}
    </Page>
  );
}
