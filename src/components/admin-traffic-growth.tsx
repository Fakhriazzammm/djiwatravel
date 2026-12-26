import { Download } from "lucide-react";
import { useState } from "react";
import {
  Block,
  Cap,
  Heading,
  MONO,
  TrafficRows,
  rupiahShort,
} from "@/components/admin-traffic-parts";
import type { TrafficDashboard } from "@/lib/traffic-dashboard";
import { destinations } from "@/lib/catalog";
import { buildTrackedLink, toCsv } from "@/lib/traffic-growth";

const id = (v: number) => v.toLocaleString("id-ID");
const th = `${MONO} px-2 py-1 text-left font-semibold`;
const td = "px-2 py-1.5";

const regionNames =
  typeof Intl !== "undefined" && "DisplayNames" in Intl
    ? new Intl.DisplayNames(["id"], { type: "region" })
    : null;
const countryName = (code: string) => {
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
};

function downloadCsv(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/** One CSV per page section the admin may want in a spreadsheet; everything is already loaded. */
function exportAll(data: TrafficDashboard) {
  const g = data.growth;
  const day = new Date().toISOString().slice(0, 10);
  const sections: [string, string][] = [
    [
      "penjualan-per-asal",
      toCsv(
        ["asal", "pendapatan", "pesanan"],
        data.sales.bySource.map((r) => [r.label, r.value, r.orders]),
      ),
    ],
    [
      "halaman",
      toCsv(
        ["halaman", "tampilan"],
        data.pages.map((r) => [r.label, r.value]),
      ),
    ],
  ];
  if (g) {
    sections.push(
      [
        "kanal",
        toCsv(
          ["kanal", "pengunjung", "pesanan", "pendapatan", "konversi_persen"],
          g.channels.map((r) => [
            r.channel,
            r.visitors,
            r.orders,
            r.revenue,
            r.conversionPct ?? "",
          ]),
        ),
      ],
      [
        "kampanye",
        toCsv(
          ["kampanye", "sumber", "medium", "pengunjung", "pesanan", "pendapatan"],
          g.campaigns.map((r) => [r.campaign, r.source, r.medium, r.visitors, r.orders, r.revenue]),
        ),
      ],
      [
        "jalur",
        toCsv(
          ["jalur", "sesi"],
          g.journeys.map((r) => [r.label, r.value]),
        ),
      ],
      [
        "pencarian",
        toCsv(
          ["kata", "jumlah", "hasil"],
          [
            ...g.searches.found.map((r) => [r.label, r.value, "ada"]),
            ...g.searches.empty.map((r) => [r.label, r.value, "kosong"]),
          ],
        ),
      ],
      [
        "wilayah",
        toCsv(
          ["negara", "pengunjung"],
          g.countries.map((r) => [countryName(r.label), r.value]),
        ),
      ],
      [
        "klik",
        toCsv(
          ["halaman", "elemen", "klik"],
          g.clickMap.map((r) => [r.path, r.target, r.value]),
        ),
      ],
    );
  }
  for (const [name, csv] of sections) downloadCsv(`lalu-lintas-${name}-${day}.csv`, csv);
}

const CHANNELS: Array<{ label: string; source: string; medium: string }> = [
  { label: "Instagram", source: "instagram", medium: "social" },
  { label: "TikTok", source: "tiktok", medium: "social" },
  { label: "Facebook", source: "facebook", medium: "social" },
  { label: "WhatsApp", source: "whatsapp", medium: "chat" },
  { label: "Email", source: "email", medium: "email" },
];
const PAGES: Array<{ label: string; path: string }> = [
  { label: "Beranda", path: "/" },
  { label: "Katalog eSIM", path: "/explore" },
  ...[...destinations]
    .sort((a, b) => a.nameId.localeCompare(b.nameId, "id"))
    .map((d) => ({
      label: `Destinasi: ${d.nameId}`,
      path: `/destination/${d.code.toLowerCase()}`,
    })),
];

/** One tap copies a ready tracked link; the campaign name is the channel plus the current month. */
function TrackedLinkBuilder() {
  const [pagePath, setPagePath] = useState("/");
  const [copied, setCopied] = useState<string | null>(null);
  const month = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }).slice(0, 7);
  const linkFor = (c: (typeof CHANNELS)[number]) =>
    typeof window === "undefined"
      ? null
      : buildTrackedLink({
          origin: window.location.origin,
          path: pagePath,
          source: c.source,
          medium: c.medium,
          campaign: `${c.source}-${month}`,
        });
  return (
    <div>
      <Cap>Tautan pelacak (UTM): ketuk kanal untuk menyalin</Cap>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <select
          value={pagePath}
          onChange={(e) => setPagePath(e.target.value)}
          aria-label="Halaman tujuan"
          className="h-8 border border-border bg-background px-2 text-xs"
        >
          {PAGES.map((p) => (
            <option key={p.path} value={p.path}>
              {p.label}
            </option>
          ))}
        </select>
        {CHANNELS.map((c) => (
          <button
            key={c.source}
            type="button"
            onClick={async () => {
              const link = linkFor(c);
              if (!link) return;
              await navigator.clipboard.writeText(link);
              setCopied(c.source);
            }}
            className="h-8 border border-border px-3 text-xs hover:bg-muted/40"
          >
            {copied === c.source ? "Tersalin" : c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Annotations({ items }: { items: NonNullable<TrafficDashboard["growth"]>["annotations"] }) {
  return (
    <div>
      <Cap>Peristiwa otomatis (voucher, email massal, notifikasi massal)</Cap>
      {items.length === 0 ? (
        <p className="py-2 text-[11px] text-muted-foreground">
          Belum ada peristiwa 90 hari terakhir.
        </p>
      ) : (
        <ul className="mt-1 font-mono text-[11px]">
          {items.map((a) => (
            <li key={a.id} className="border-t border-border py-1 first:border-0">
              <span className="text-muted-foreground">{a.day}</span> · {a.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Growth sections of the Traffic page; every table here also feeds the CSV export. */
export function TrafficGrowthSections({ data }: { data: TrafficDashboard }) {
  const g = data.growth;
  const label = data.window.label;
  if (!g) {
    return (
      <>
        <Heading>Pertumbuhan · {label}</Heading>
        <Block className="p-3 text-[11px] text-muted-foreground">
          Bagian ini butuh migrasi 105 (kampanye, wilayah, pencarian, catatan). Terapkan migrasi,
          lalu muat ulang.
        </Block>
      </>
    );
  }
  const returningTotal = g.returning.fresh + g.returning.back;
  return (
    <>
      <div className="mt-7 flex items-center justify-between gap-2">
        <Heading>Kanal & kampanye · {label}</Heading>
        <button
          type="button"
          onClick={() => exportAll(data)}
          className="mb-2 inline-flex h-7 items-center gap-1.5 border border-border px-2 text-[11px]"
        >
          <Download className="size-3" aria-hidden="true" /> Ekspor CSV
        </button>
      </div>
      <Block className="overflow-x-auto p-3">
        <Cap>Pendapatan per kanal</Cap>
        <table className="mt-1 w-full font-mono text-[11px]">
          <thead>
            <tr>
              <th className={th}>Kanal</th>
              <th className={`${th} text-right`}>Pengunjung</th>
              <th className={`${th} text-right`}>Pesanan</th>
              <th className={`${th} text-right`}>Pendapatan</th>
              <th className={`${th} text-right`}>Konversi</th>
            </tr>
          </thead>
          <tbody>
            {g.channels.map((r) => (
              <tr key={r.channel} className="border-t border-border hover:bg-muted/40">
                <td className={td}>{r.channel}</td>
                <td className={`${td} text-right`}>{id(r.visitors)}</td>
                <td className={`${td} text-right`}>{id(r.orders)}</td>
                <td className={`${td} text-right`}>{rupiahShort(r.revenue)}</td>
                <td className={`${td} text-right`}>
                  {r.conversionPct === null ? "–" : `${String(r.conversionPct).replace(".", ",")}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-[10px] text-muted-foreground">
          Pengunjung dihitung dari kunjungan pertama sesi; pesanan dari asal saat pesanan dibuat.
        </p>
      </Block>

      <Block className="mt-3 overflow-x-auto p-3">
        <Cap>Kampanye (tautan UTM)</Cap>
        {g.campaigns.length === 0 ? (
          <p className="py-2 text-[11px] text-muted-foreground">
            Belum ada kunjungan berkampanye. Buat tautan di bawah dan pakai di posting sosial.
          </p>
        ) : (
          <table className="mt-1 w-full font-mono text-[11px]">
            <thead>
              <tr>
                <th className={th}>Kampanye</th>
                <th className={th}>Sumber / medium</th>
                <th className={`${th} text-right`}>Pengunjung</th>
                <th className={`${th} text-right`}>Pesanan</th>
                <th className={`${th} text-right`}>Pendapatan</th>
              </tr>
            </thead>
            <tbody>
              {g.campaigns.map((r) => (
                <tr
                  key={`${r.campaign}${r.source}${r.medium}`}
                  className="border-t border-border hover:bg-muted/40"
                >
                  <td className={td}>{r.campaign}</td>
                  <td className={`${td} text-muted-foreground`}>
                    {r.source || "–"} / {r.medium || "–"}
                  </td>
                  <td className={`${td} text-right`}>{id(r.visitors)}</td>
                  <td className={`${td} text-right`}>{id(r.orders)}</td>
                  <td className={`${td} text-right`}>{rupiahShort(r.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="mt-3 border-t border-border pt-3">
          <TrackedLinkBuilder />
        </div>
      </Block>

      <Block className="mt-3 p-3">
        <Annotations items={g.annotations} />
      </Block>

      <Heading>Perilaku pengunjung · {label}</Heading>
      <div className="grid gap-3 md:grid-cols-2">
        <Block className="p-3">
          <Cap>Jalur pengunjung (4 langkah pertama per sesi)</Cap>
          <TrafficRows rows={g.journeys} empty="Belum cukup sesi dengan 2 halaman atau lebih." />
        </Block>
        <Block className="p-3">
          <Cap>Peta klik: elemen paling sering diklik</Cap>
          <TrafficRows
            rows={g.clickMap.map((c) => ({ label: `${c.path} · ${c.target}`, value: c.value }))}
            empty="Belum ada klik tercatat."
          />
        </Block>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-3">
        <Block className="p-3">
          <Cap>Pencarian di situs</Cap>
          <TrafficRows rows={g.searches.found} empty="Belum ada pencarian." />
          <Cap className="mt-3">Tidak menemukan hasil</Cap>
          <TrafficRows rows={g.searches.empty} empty="Semua pencarian menemukan hasil." />
        </Block>
        <Block className="p-3">
          <Cap>Wilayah pengunjung</Cap>
          <TrafficRows
            rows={g.countries.map((c) => ({ ...c, label: countryName(c.label) }))}
            empty="Belum ada data wilayah (butuh header negara dari CDN)."
          />
        </Block>
        <Block className="p-3">
          <Cap>Baru dan kembali</Cap>
          {returningTotal === 0 ? (
            <p className="py-2 text-[11px] text-muted-foreground">
              Hanya dari pengunjung yang menyetujui cookie; belum ada data.
            </p>
          ) : (
            <dl className="mt-2 space-y-1 font-mono text-[11px]">
              <div className="flex justify-between">
                <dt>Pengunjung baru</dt>
                <dd>{id(g.returning.fresh)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Pengunjung kembali</dt>
                <dd>{id(g.returning.back)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Pesanan dari yang pernah datang ≥1 hari lalu</dt>
                <dd>{id(g.returning.ordersFromReturning)}</dd>
              </div>
            </dl>
          )}
        </Block>
      </div>

      <Heading tone="ai">Dampak jawaban AI · {label}</Heading>
      <Block className="overflow-x-auto p-3">
        <Cap>Halaman yang diambil asisten AI dan yang diklik orang</Cap>
        {g.aiImpact.rows.length === 0 ? (
          <p className="py-2 text-[11px] text-muted-foreground">Belum ada data.</p>
        ) : (
          <table className="mt-1 w-full font-mono text-[11px]">
            <thead>
              <tr>
                <th className={th}>Halaman</th>
                <th className={`${th} text-right`}>Diambil asisten</th>
                <th className={`${th} text-right`}>Klik orang</th>
              </tr>
            </thead>
            <tbody>
              {g.aiImpact.rows.map((r) => (
                <tr key={r.path} className="border-t border-border hover:bg-muted/40">
                  <td className={td}>{r.path}</td>
                  <td className={`${td} text-right`}>{id(r.fetches)}</td>
                  <td className={`${td} text-right`}>{id(r.clicks)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-1 text-[11px] text-muted-foreground">
          Pesanan dari jawaban AI: <b className="text-foreground">{id(g.aiImpact.orders)}</b>
          {g.aiImpact.orders > 0 && <> · {rupiahShort(g.aiImpact.revenue)}</>}
        </p>
      </Block>
    </>
  );
}
