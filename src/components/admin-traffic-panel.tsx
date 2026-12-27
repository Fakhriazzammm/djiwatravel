import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { CountUp, GrowBar, Reveal } from "@/components/admin-motion";
import {
  Block,
  Cap,
  Heading,
  MONO,
  TrafficLine,
  TrafficRows,
  TrafficSplit,
  rupiahShort,
} from "@/components/admin-traffic-parts";
import type { TrafficDashboard } from "@/lib/traffic-dashboard";
import { TrafficGrowthSections } from "@/components/admin-traffic-growth";
import { AdminRangePicker, type RangeValue } from "@/components/admin-range-picker";
import { channelPercent } from "@/lib/traffic-view";
import { formatRupiah, percentChange } from "@/lib/admin-dashboard-metrics";
import { BOT_KIND_LABEL, clickThroughPer100, type BotKind } from "@/lib/traffic-census";

const id = (v: number) => v.toLocaleString("id-ID");

export type DashboardAlert = { key: string; text: string; href: string; danger: boolean };

export function TrafficPanel({
  data,
  range,
}: {
  data: TrafficDashboard | null;
  range: RangeValue;
}) {
  if (!data) {
    return (
      <Block className="p-4 text-sm text-muted-foreground">
        Data lalu lintas belum tersedia. Pastikan migrasi 057 sudah diterapkan.
      </Block>
    );
  }
  const label = data.window.label;
  const s = data.sales;
  const funnelMax = Math.max(...s.funnel.map((f) => f.value), 1);
  const ctr = clickThroughPer100(data.kinds.aiClicks, data.kinds.aiAnswers);

  const totalRow = (title: string, t: TrafficDashboard["total24h"]) => (
    <Block className="p-3">
      <p className="text-lg font-medium leading-none tabular-nums">
        <CountUp value={t.people + t.aiAnswers + t.aiCrawl + t.searchEngine} />{" "}
        <span className={MONO}>{title}</span>
      </p>
      <TrafficSplit
        parts={[
          { label: "Orang", value: t.people, color: "#3b6a99" },
          { label: "Jawaban AI", value: t.aiAnswers, color: "#2f9e6a" },
          { label: "Pencarian & pelatihan AI", value: t.aiCrawl, color: "#8fcfae" },
          { label: "Mesin pencari", value: t.searchEngine, color: "#b9bcc4" },
        ]}
      />
    </Block>
  );

  return (
    <div key={`${range.range}${range.from ?? ""}${range.to ?? ""}`} className="space-y-2">
      <Heading tone="sales">Penjualan · {label}</Heading>
      <div className="grid gap-2 lg:grid-cols-3">
        <Block className="p-3">
          <Cap>Corong: pembaca sampai bayar</Cap>
          <div className="mt-2 space-y-1.5">
            {s.funnel.map((f, i) => (
              <div key={f.label} className="text-[11px]">
                <div className="flex justify-between">
                  <span>{f.label}</span>
                  <b className="font-mono tabular-nums">
                    <CountUp value={f.value} />
                    {i > 0 && s.funnel[0]!.value > 0
                      ? ` · ${Math.round((f.value / s.funnel[0]!.value) * 100)}%`
                      : ""}
                  </b>
                </div>
                <div className="mt-0.5 h-1.5 bg-muted">
                  <GrowBar
                    percent={Math.max(2, (f.value / funnelMax) * 100)}
                    delay={i * 120}
                    className="h-1.5 bg-brand-red"
                  />
                </div>
              </div>
            ))}
          </div>
          <Cap className="mt-2">Per halaman checkout</Cap>
          <TrafficRows rows={s.byPage} money empty="Belum ada penjualan." />
        </Block>
        <Block className="overflow-x-auto p-3 lg:col-span-2">
          <Cap>Pesanan terbaru</Cap>
          {s.recent.length === 0 ? (
            <p className="py-2 text-[11px] text-muted-foreground">Belum ada pesanan dibayar.</p>
          ) : (
            <table className="mt-1 w-full font-mono text-[11px]">
              <tbody>
                {s.recent.map((r, i) => (
                  <tr key={i} className="border-t border-border first:border-0 hover:bg-muted/40">
                    <td className="whitespace-nowrap py-1 pr-3 text-muted-foreground">
                      {new Date(r.at).toLocaleString("id-ID", {
                        timeZone: "Asia/Jakarta",
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="pr-3">{r.label}</td>
                    <td className="pr-3 text-muted-foreground">{r.source}</td>
                    <td className="text-right tabular-nums">{formatRupiah(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Block>
      </div>

      <TrafficGrowthSections data={data} />

      <Heading>Trafik · {label}</Heading>
      <div className="grid gap-2 md:grid-cols-2">
        {totalRow("halaman dibaca · 24 jam", data.total24h)}
        {totalRow("halaman dibaca · sejak data pertama", data.totalAll)}
      </div>
      <div className="grid gap-2 md:grid-cols-3">
        <Block className="p-3">
          <Cap>Orang · tampilan halaman</Cap>
          <TrafficLine points={data.series.people} color="#3b6a99" height={90} />
        </Block>
        <Block className="p-3">
          <Cap>Jawaban AI</Cap>
          <TrafficLine points={data.series.aiAnswers} color="#2f9e6a" height={90} />
        </Block>
        <Block className="p-3">
          <Cap>Orang klik dari jawaban AI</Cap>
          <TrafficLine points={data.series.aiClicks} color="#2f9e6a" height={90} />
          <p className="mt-1 text-[11px] text-muted-foreground">
            {ctr === null
              ? "Belum ada jawaban AI untuk dibandingkan."
              : `${id(data.kinds.aiClicks)} tiba dari asisten AI, ±${ctr} per 100 jawaban.`}
          </p>
        </Block>
      </div>
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
        <Block className="p-3">
          <Cap>Halaman paling banyak dibaca</Cap>
          <TrafficRows rows={data.pages} empty="Belum ada data." />
        </Block>
        <Block className="p-3">
          <Cap>Asal kedatangan</Cap>
          <TrafficRows rows={data.referrers} empty="Belum ada data." />
        </Block>
        <Block className="p-3">
          <Cap>Kanal</Cap>
          <TrafficRows
            rows={data.channels}
            empty="Belum ada data."
            percent={channelPercent(data.channels)}
          />
        </Block>
        <Block className="p-3">
          <Cap>Perangkat</Cap>
          <TrafficRows rows={data.devices} empty="Belum ada data." />
        </Block>
      </div>

      <Heading tone="ai">AI · {label}</Heading>
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
        <Block className="p-3">
          <Cap>Asisten yang menjawab dengan halaman ini</Cap>
          <TrafficRows rows={data.assistants} empty="Belum ada jawaban AI." />
        </Block>
        <Block className="p-3">
          <Cap>Halaman yang paling sering dibuka asisten</Cap>
          <TrafficRows rows={data.aiPages} empty="Belum ada data." />
        </Block>
        <Block className="p-3">
          <Cap>Perayap</Cap>
          <TrafficRows
            rows={data.crawlers.map((c) =>
              c.tag ? { ...c, tag: BOT_KIND_LABEL[c.tag as BotKind] ?? c.tag } : c,
            )}
            empty="Belum ada perayap tercatat."
          />
        </Block>
        <Block className="p-3">
          <Cap>Menurut jenis</Cap>
          <dl className="mt-1 space-y-1 text-[11px]">
            {[
              [data.kinds.aiAnswers, "Jawaban AI"],
              [data.kinds.aiClicks, "Orang tiba dari jawaban AI"],
              [data.kinds.aiCrawl, "Perayapan pencarian AI"],
              [data.kinds.aiTrain, "Perayapan pelatihan AI"],
              [data.kinds.searchEngine, "Perayapan mesin pencari"],
            ].map(([v, l]) => (
              <div key={String(l)} className="flex items-baseline gap-2 hover:bg-muted/40">
                <dt className="w-12 text-right text-sm font-medium tabular-nums">
                  <CountUp value={Number(v)} />
                </dt>
                <dd className="text-muted-foreground">{l}</dd>
              </div>
            ))}
          </dl>
        </Block>
      </div>

      <Block className="p-3 text-[11px] text-muted-foreground">
        <b className="text-foreground">Tidak dihitung · {label}:</b> {id(data.notCounted)}{" "}
        permintaan otomatis tanpa identitas dikenal (curl, scraper, tanpa identitas).
      </Block>

      <details className="mt-3 border border-border bg-card p-3 text-[11px] leading-relaxed text-muted-foreground">
        <summary className={`${MONO} cursor-pointer`}>Cara angka ini dihitung</summary>
        <p className="mt-2">
          Orang: tampilan halaman dari browser yang menjalankan skrip situs; pengunjung = satu sesi
          browser, tanpa IP. Jawaban AI: halaman dibuka fetcher asisten (ChatGPT-User, Claude-User,
          Perplexity-User) saat menjawab seseorang. Perayap dan mesin pencari dihitung terpisah;
          nama bot adalah klaim identitas, belum dibuktikan lewat alamat jaringan.
        </p>
        <p className="mt-2">
          Penjualan: hanya pesanan yang sudah dibayar (eSIM, preorder, Titip Belanja), sama dengan
          Keuangan. Asal diambil dari sesi browser saat pesanan dibuat; tanpa itu tampil "Tidak
          terlacak". Semua waktu WIB.
        </p>
      </details>
    </div>
  );
}
