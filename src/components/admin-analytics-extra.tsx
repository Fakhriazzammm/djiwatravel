import { useState, type ReactNode } from "react";
import { OutreachDialog, type Outreach } from "@/components/admin-outreach-dialog";
import { formatRupiah } from "@/lib/admin-dashboard-metrics";
import { toCsv } from "@/lib/analytics-insights";
import type {
  ActionKind,
  Bar,
  Member,
  Table,
  TrafficExtra,
  UsersExtra,
} from "@/lib/analytics-engagement.server";

const card = "min-w-0 rounded-2xl border border-border/70 bg-surface p-3";
const btn =
  "min-h-9 rounded-lg border border-border px-3 text-xs font-semibold disabled:opacity-50";

function Panel(p: { title: string; hint: string; wide?: boolean; children: ReactNode }) {
  return (
    <section className={`${card} ${p.wide ? "lg:col-span-2" : ""}`}>
      <h2 className="text-[11px] font-bold uppercase text-muted-foreground">{p.title}</h2>
      <p className="mb-2 text-[11px] text-muted-foreground">{p.hint}</p>
      {p.children}
    </section>
  );
}

const Empty = () => <p className="text-xs text-muted-foreground">Belum ada data.</p>;

function Kpis({ items }: { items: { label: string; value: string }[] }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {items.map((k) => (
        <div key={k.label} className={card}>
          <p className="text-xl font-bold tabular-nums">{k.value}</p>
          <p className="text-[11px] text-muted-foreground">{k.label}</p>
        </div>
      ))}
    </div>
  );
}

function Bars({ data }: { data: Bar[] }) {
  if (!data.length) return <Empty />;
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <ul className="space-y-1.5">
      {data.map((d) => (
        <li key={d.label} className="text-xs">
          <div className="flex justify-between gap-2">
            <span className="min-w-0 truncate">{d.label}</span>
            <span className="font-semibold tabular-nums">{d.value}</span>
          </div>
          <div className="h-1 bg-muted">
            <div className="h-full bg-brand-red" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function DataTable({ data }: { data: Table }) {
  if (!data.rows.length) return <Empty />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="text-[10px] uppercase text-muted-foreground">
            {data.columns.map((c) => (
              <th key={c} className="py-1 pr-3">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.rows.map((row, i) => (
            <tr key={i} className="border-t border-border">
              {row.map((v, j) => (
                <td key={j} className="max-w-56 truncate py-1 pr-3 tabular-nums">
                  {v ?? "–"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const MESSAGE: Record<ActionKind, { label: string; title: string; body: string; href: string }> = {
  unpaid: {
    label: "Ingatkan bayar",
    title: "Pesananmu belum dibayar",
    body: "Selesaikan pembayaran supaya eSIM kamu bisa segera disiapkan.",
    href: "/my-orders",
  },
  expiring: {
    label: "Tawarkan top up",
    title: "eSIM kamu segera berakhir",
    body: "Tambah kuota atau masa aktif tanpa pasang ulang.",
    href: "/my-esim",
  },
  interest: {
    label: "Tawarkan paket",
    title: "Masih cari eSIM untuk perjalananmu?",
    body: "Cek paket untuk tujuanmu dan siapkan internet sebelum berangkat.",
    href: "/",
  },
  quiet: {
    label: "Sapa lagi",
    title: "Ada rencana jalan lagi?",
    body: "Cek paket eSIM dan panduan perjalanan terbaru di Djiwa Travel.",
    href: "/",
  },
};

const status = (m: Member) => {
  if (!m.lastSeen) return null;
  const days = (Date.now() - new Date(m.lastSeen).getTime()) / 86_400_000;
  return days <= 7 ? "Aktif" : days <= 30 ? "Mulai sepi" : "Tidak aktif";
};
const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("id-ID", {
        timeZone: "Asia/Jakarta",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "belum ada data";

const SORTS = {
  visits: "Paling sering datang",
  last: "Terakhir datang",
  spend: "Belanja terbesar",
} as const;

export function UsersExtraPanel({ data }: { data: UsersExtra }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<keyof typeof SORTS>("visits");
  const [picked, setPicked] = useState<string[]>([]);
  const [outreach, setOutreach] = useState<Outreach | null>(null);
  const compose = (emails: string[], kind: ActionKind) => setOutreach({ emails, ...MESSAGE[kind] });

  const key = (m: Member) =>
    sort === "visits"
      ? (m.visits ?? -1)
      : sort === "spend"
        ? m.spendIdr
        : m.lastSeen
          ? Date.parse(m.lastSeen)
          : 0;
  const shown = data.members
    .filter(
      (m) =>
        (!filter || status(m) === filter) &&
        `${m.name ?? ""} ${m.email ?? ""}`.toLowerCase().includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => key(b) - key(a));
  const covered = data.members.filter((m) => m.visits !== null).length;

  function exportCsv() {
    const csv = toCsv([
      [
        "Nama",
        "Email",
        "Kunjungan",
        "Hari aktif",
        "Terakhir",
        "Halaman favorit",
        "Perangkat",
        "Pesanan",
        "Belanja",
      ],
      ...shown.map((m) => [
        m.name,
        m.email,
        m.visits,
        m.activeDays,
        m.lastSeen,
        m.topPage,
        m.device,
        m.orders,
        m.spendIdr,
      ]),
    ]);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "aktivitas-pengguna.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mb-3 space-y-3">
      <p className="text-[11px] text-muted-foreground">
        Data kunjungan ada untuk {covered} dari {data.members.length} member (hanya yang masuk akun
        dan setuju cookie). Pesanan dan eSIM mencakup semua.
      </p>
      <Kpis items={data.kpi} />

      <Panel title="Aktivitas per pengguna" hint="Centang lalu kirim push dan email">
        <div className="mb-2 flex flex-wrap gap-2">
          <input
            aria-label="Cari pengguna"
            placeholder="Cari nama atau email"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="min-h-9 rounded-lg border border-border bg-surface px-3 text-xs"
          />
          <select
            aria-label="Status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className={btn}
          >
            <option value="">Semua status</option>
            <option>Aktif</option>
            <option>Mulai sepi</option>
            <option>Tidak aktif</option>
          </select>
          <select
            aria-label="Urutkan"
            value={sort}
            onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}
            className={btn}
          >
            {Object.entries(SORTS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
          <button type="button" className={btn} onClick={exportCsv}>
            CSV
          </button>
          <button
            type="button"
            className={btn}
            disabled={!picked.length}
            onClick={() => compose(picked, "quiet")}
          >
            Kirim pesan ({picked.length})
          </button>
        </div>
        <div className="max-h-96 overflow-auto">
          <table className="w-full whitespace-nowrap text-left text-xs">
            <thead>
              <tr className="text-[10px] uppercase text-muted-foreground">
                <th className="py-1 pr-2" />
                {[
                  "Pengguna",
                  "Kunjungan",
                  "Hari aktif",
                  "Terakhir",
                  "Halaman favorit",
                  "Perangkat",
                  "Pesanan",
                  "Belanja",
                  "Status",
                ].map((c) => (
                  <th key={c} className="py-1 pr-3">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((m) => (
                <tr key={m.id} className="border-t border-border">
                  <td className="py-1 pr-2">
                    {m.email && (
                      <input
                        type="checkbox"
                        aria-label={`Pilih ${m.email}`}
                        checked={picked.includes(m.email)}
                        onChange={(e) =>
                          setPicked(
                            e.target.checked
                              ? [...picked, m.email!]
                              : picked.filter((x) => x !== m.email),
                          )
                        }
                      />
                    )}
                  </td>
                  <td className="py-1 pr-3">
                    <a
                      className="font-semibold hover:underline"
                      href={`/admin/customers?q=${encodeURIComponent(m.email ?? m.name ?? "")}`}
                    >
                      {m.name ?? m.email ?? "Member"}
                    </a>
                    {m.name && (
                      <span className="block text-[10px] text-muted-foreground">{m.email}</span>
                    )}
                  </td>
                  <td className="py-1 pr-3 tabular-nums">{m.visits ?? "–"}</td>
                  <td className="py-1 pr-3 tabular-nums">{m.activeDays ?? "–"}</td>
                  <td className="py-1 pr-3">{when(m.lastSeen)}</td>
                  <td className="max-w-48 truncate py-1 pr-3 font-mono">{m.topPage ?? "–"}</td>
                  <td className="py-1 pr-3">{m.device ?? "–"}</td>
                  <td className="py-1 pr-3 tabular-nums">{m.orders}</td>
                  <td className="py-1 pr-3 tabular-nums">{formatRupiah(m.spendIdr)}</td>
                  <td className="py-1">{status(m) ?? "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!shown.length && <Empty />}
      </Panel>

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Saran tindakan" hint="Tidak ada yang terkirim otomatis" wide>
          {!data.actions.length && <Empty />}
          {(Object.keys(MESSAGE) as ActionKind[]).map((kind) => {
            const group = data.actions.filter((a) => a.kind === kind);
            if (!group.length) return null;
            return (
              <div key={kind} className="mb-2">
                <button
                  type="button"
                  className={btn}
                  onClick={() => compose([...new Set(group.map((g) => g.email))], kind)}
                >
                  {MESSAGE[kind].label} · semua ({group.length})
                </button>
                <ul>
                  {group.slice(0, 8).map((a) => (
                    <li
                      key={`${a.email}-${a.reason}`}
                      className="flex items-center justify-between gap-2 border-t border-border py-1 text-xs"
                    >
                      <span className="min-w-0 truncate">
                        <b>{a.name}</b> · {a.reason}
                      </span>
                      <button
                        type="button"
                        className="min-h-9 shrink-0 px-2 font-semibold text-brand-red"
                        onClick={() => compose([a.email], kind)}
                      >
                        Kirim
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </Panel>
        <Panel title="Member aktif harian" hint="Pada rentang ini">
          <Bars data={data.daily.slice(-14)} />
        </Panel>
        <Panel title="Fitur yang dipakai member" hint="Jumlah member">
          <Bars data={data.features} />
        </Panel>
        <Panel title="Perjalanan member" hint="Sepanjang waktu">
          <Bars data={data.journey} />
        </Panel>
        <Panel title="Kecepatan membeli" hint="Dari daftar ke pembayaran pertama">
          <Bars data={data.speed} />
        </Panel>
        <Panel title="Minat destinasi" hint="Pengunjung per destinasi pada rentang ini">
          <Bars data={data.destinations} />
        </Panel>
        <Panel title="Sebaran total belanja" hint="Per pembeli">
          <Bars data={data.spend} />
        </Panel>
        <Panel title="Tertarik, belum beli" hint="30 hari terakhir">
          <DataTable data={data.interest} />
        </Panel>
        <Panel title="eSIM segera berakhir" hint="5 hari ke depan">
          <DataTable data={data.expiring} />
        </Panel>
        <Panel title="Jam aktif member (WIB)" hint="Sesi per jam">
          <Heat grid={[data.hours]} labels={[""]} />
        </Panel>
        <Panel title="Kelengkapan profil" hint="Member yang sudah mengisi">
          <Bars data={data.profile} />
        </Panel>
      </div>
      {outreach && <OutreachDialog start={outreach} onClose={() => setOutreach(null)} />}
    </div>
  );
}

function Heat({ grid, labels }: { grid: number[][]; labels: string[] }) {
  const max = Math.max(...grid.flat(), 1);
  return (
    <div className="space-y-0.5">
      {grid.map((row, d) => (
        <div key={d} className="flex items-center gap-0.5">
          {labels[d] && (
            <span className="w-7 shrink-0 text-[10px] text-muted-foreground">{labels[d]}</span>
          )}
          {row.map((v, h) => (
            <div
              key={h}
              title={`${labels[d] ?? ""} ${h}.00: ${v}`}
              className="h-4 min-w-0 flex-1 rounded-sm bg-brand-red"
              style={{ opacity: 0.07 + (v / max) * 0.93 }}
            />
          ))}
        </div>
      ))}
      <p className="flex justify-between text-[10px] text-muted-foreground">
        <span>00</span>
        <span>12</span>
        <span>23</span>
      </p>
    </div>
  );
}

export function TrafficExtraPanel({ data }: { data: TrafficExtra }) {
  const T = (title: string, hint: string, table: Table, wide = false) => (
    <Panel title={title} hint={hint} wide={wide}>
      <DataTable data={table} />
    </Panel>
  );
  return (
    <div className="mt-3 space-y-3">
      <Kpis items={data.kpi} />
      <div className="grid gap-3 lg:grid-cols-2">
        {T("Sedang online", "5 menit terakhir", data.online, true)}
        {T("Halaman masuk", "Halaman pertama yang dibuka", data.entry)}
        {T("Halaman keluar", "Halaman terakhir sebelum pergi", data.exit)}
        {T("Alur halaman", "Dari satu halaman ke halaman berikutnya", data.flow)}
        <Panel title="Tombol paling diketuk" hint="Dari catatan klik">
          <Bars data={data.clicks} />
        </Panel>
        {T("Halaman masuk yang menghasilkan order", "Sesi yang membuat pesanan", data.converting)}
        <Panel title="Lama kunjungan" hint="Sebaran durasi sesi">
          <Bars data={data.duration} />
        </Panel>
        {T("Kampanye (UTM)", "Dari kunjungan sampai dibayar", data.campaigns, true)}
        <Panel title="Hari × jam tersibuk (WIB)" hint="Makin pekat makin ramai" wide>
          <Heat grid={data.heat} labels={["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"]} />
        </Panel>
        {T("Pencarian", "Termasuk yang tanpa hasil", data.searches)}
        {T("Lonjakan dan penurunan", "7 hari dibanding 7 hari sebelumnya", data.changes)}
      </div>
    </div>
  );
}
