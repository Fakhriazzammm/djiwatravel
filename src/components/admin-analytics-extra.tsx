import { useEffect, useState } from "react";
import { Bars, Block, Columns, DataTable, Empty, Heat } from "@/components/admin-analytics-ui";
import { OutreachDialog, type Channel, type Outreach } from "@/components/admin-outreach-dialog";
import { formatRupiah } from "@/lib/admin-dashboard-metrics";
import { toCsv } from "@/lib/analytics-insights";
import { getMemberActivity } from "@/lib/analytics-engagement.fn";
import type {
  ActionKind,
  Member,
  MemberActivity,
  UsersExtra,
} from "@/lib/analytics-engagement.server";

const btn = "min-h-8 border border-border px-2 text-[11px] font-medium disabled:opacity-50";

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

const CHANNEL = { push: "Push", email: "Email" } as const;
const TONE = {
  Aktif: "bg-emerald-50 text-emerald-700",
  "Mulai sepi": "bg-amber-50 text-amber-700",
  "Tidak aktif": "bg-secondary text-muted-foreground",
} as const;

function StatusPill({ member }: { member: Member }) {
  const s = status(member);
  if (!s) return <span className="text-muted-foreground">–</span>;
  return <span className={`px-1.5 py-0.5 text-[10px] font-bold ${TONE[s]}`}>{s}</span>;
}

const waLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, "").replace(/^0/, "62")}`;

function MemberDetail({ member, onSend }: { member: Member; onSend: (channel: Channel) => void }) {
  const [data, setData] = useState<MemberActivity | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setData(null);
    setFailed(false);
    getMemberActivity({ data: { id: member.id } })
      .then((r) => live && setData(r))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [member.id]);

  return (
    <Block
      title="Detail pengguna"
      hint={`${member.name ?? "Member"} · ${member.email ?? "tanpa email"}`}
      action={
        <div className="flex flex-wrap justify-end gap-1">
          {(["push", "email"] as const).map((channel) => (
            <button
              key={channel}
              type="button"
              className={btn}
              disabled={!member.email}
              onClick={() => onSend(channel)}
            >
              Kirim {CHANNEL[channel]}
            </button>
          ))}
          {member.whatsapp && (
            <a
              className={`${btn} inline-flex items-center`}
              href={waLink(member.whatsapp)}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp
            </a>
          )}
          <a
            className={`${btn} inline-flex items-center`}
            href={`/admin/customers?q=${encodeURIComponent(member.email ?? member.name ?? "")}`}
          >
            Buka di Pelanggan
          </a>
        </div>
      }
    >
      <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
        {[
          ["Kunjungan", member.visits ?? "–"],
          ["Hari aktif", member.activeDays ?? "–"],
          ["Terakhir datang", when(member.lastSeen)],
          ["Pertama tercatat", when(member.firstSeen)],
        ].map(([label, value]) => (
          <div key={label} className="border border-border p-2">
            <p className="text-sm font-bold tabular-nums">{value}</p>
            <p className="text-[10px] text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      {failed ? (
        <p className="text-xs text-brand-red">Detail gagal dimuat.</p>
      ) : !data ? (
        <p className="text-xs text-muted-foreground">Memuat…</p>
      ) : !data.trail.length ? (
        <p className="text-xs text-muted-foreground">
          Belum ada data kunjungan: member ini belum menyetujui cookie. Pesanan: {member.orders} ·{" "}
          {formatRupiah(member.spendIdr)}.
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <p className="mb-1 text-[11px] font-semibold">Halaman terbanyak</p>
            <Bars data={data.pages} />
          </div>
          <div>
            <p className="mb-1 text-[11px] font-semibold">
              Jejak terakhir{data.source ? ` · dari ${data.source}` : ""}
            </p>
            <ul className="text-xs">
              {data.trail.map((t, i) => (
                <li key={i} className="flex gap-3 border-t border-border py-1">
                  <span className="w-24 shrink-0 text-muted-foreground">{t.at}</span>
                  <span className="min-w-0 truncate">{t.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </Block>
  );
}

export function UserSections({ data }: { data: UsersExtra }) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<keyof typeof SORTS>("visits");
  const [picked, setPicked] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(data.members[0]?.id ?? null);
  const [outreach, setOutreach] = useState<Outreach | null>(null);
  const compose = (emails: string[], kind: ActionKind, channel?: Channel) =>
    setOutreach({ emails, channel, ...MESSAGE[kind] });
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

  const member = data.members.find((m) => m.id === selected);
  const allEmails = shown.flatMap((m) => (m.email ? [m.email] : []));

  return (
    <>
      <Block
        title="Aktivitas per pengguna"
        hint="Ketuk baris untuk detail. Centang untuk kirim push atau email massal"
      >
        <div className="mb-2 flex flex-wrap gap-1">
          <input
            aria-label="Cari pengguna"
            placeholder="Cari nama atau email"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="min-h-8 border border-border bg-card px-2 text-[11px]"
          />
          {["", "Aktif", "Mulai sepi", "Tidak aktif"].map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={`${btn} ${filter === f ? "bg-brand-red text-white" : ""}`}
            >
              {f || "Semua"}
            </button>
          ))}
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
          {(["push", "email"] as const).map((channel) => (
            <button
              key={channel}
              type="button"
              className={`${btn} bg-brand-red text-white ${channel === "push" ? "ml-auto" : ""}`}
              disabled={!(picked.length || allEmails.length)}
              onClick={() => compose(picked.length ? picked : allEmails, "quiet", channel)}
            >
              {CHANNEL[channel]} massal ({picked.length || allEmails.length})
            </button>
          ))}
        </div>
        <div className="max-h-96 overflow-auto">
          <table className="w-full whitespace-nowrap text-left text-xs">
            <thead>
              <tr className="text-[10px] uppercase text-muted-foreground">
                <th className="py-1 pr-2">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua"
                    checked={allEmails.length > 0 && allEmails.every((e) => picked.includes(e))}
                    onChange={(e) => setPicked(e.target.checked ? allEmails : [])}
                  />
                </th>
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
                  "",
                ].map((c) => (
                  <th key={c} className="py-1 pr-3">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((m) => (
                <tr
                  key={m.id}
                  onClick={() => setSelected(m.id)}
                  className={`cursor-pointer border-t border-border ${m.id === selected ? "bg-secondary/60" : ""}`}
                >
                  <td className="py-1 pr-2" onClick={(e) => e.stopPropagation()}>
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
                    <button
                      type="button"
                      className="text-left font-semibold"
                      onClick={() => setSelected(m.id)}
                    >
                      {m.name ?? m.email ?? "Member"}
                    </button>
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
                  <td className="py-1 pr-3">
                    <StatusPill member={m} />
                  </td>
                  <td className="py-1" onClick={(e) => e.stopPropagation()}>
                    {m.email && (
                      <div className="flex gap-1">
                        {(["push", "email"] as const).map((channel) => (
                          <button
                            key={channel}
                            type="button"
                            className={btn}
                            aria-label={`${CHANNEL[channel]} ke ${m.email}`}
                            onClick={() => compose([m.email!], "quiet", channel)}
                          >
                            {CHANNEL[channel]}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!shown.length && <Empty />}
      </Block>

      {member && (
        <MemberDetail
          member={member}
          onSend={(channel) => member.email && compose([member.email], "quiet", channel)}
        />
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <Block title="Member aktif harian" hint="Pada rentang ini">
          <Columns data={data.daily} />
        </Block>
        <Block title="Fitur yang dipakai member" hint="Jumlah member yang membuka">
          <Bars data={data.features} />
        </Block>
        <Block title="Tertarik, belum beli" hint="30 hari terakhir">
          <DataTable data={data.interest} />
        </Block>
        <Block title="Jam aktif member (WIB)" hint="Sesi per jam">
          <Heat grid={[data.hours]} labels={[""]} />
        </Block>
      </div>

      <Block title="Kelengketan member" hint="Seberapa sering member kembali">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {data.stickiness.map((k) => (
            <div key={k.label} className="border border-border p-2">
              <p className="text-lg font-bold tabular-nums">{k.value}</p>
              <p className="text-[10px] text-muted-foreground">{k.label}</p>
            </div>
          ))}
        </div>
      </Block>

      <div className="grid gap-3 lg:grid-cols-2">
        <Block title="Perjalanan member" hint="Dari daftar sampai beli lagi">
          <Bars data={data.journey} />
        </Block>
        <Block title="Kecepatan membeli" hint="Dari daftar ke pembayaran pertama">
          <Bars data={data.speed} />
        </Block>
        <Block title="Minat destinasi" hint="Pengunjung per destinasi">
          <Bars data={data.destinations} />
        </Block>
        <Block title="Sebaran nilai pelanggan" hint="Total belanja per pembeli">
          <Bars data={data.spend} />
        </Block>
      </div>

      <Block title="Saran tindakan" hint="Tidak ada yang terkirim otomatis">
        <div className="max-h-[26rem] overflow-y-auto">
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
        </div>
      </Block>

      <div className="grid gap-3 lg:grid-cols-2">
        <Block title="eSIM segera berakhir" hint="5 hari ke depan">
          <DataTable data={data.expiring} />
        </Block>
        <Block title="Kelengkapan profil" hint="Member yang sudah mengisi">
          <Bars data={data.profile} />
        </Block>
      </div>
      {outreach && <OutreachDialog start={outreach} onClose={() => setOutreach(null)} />}
    </>
  );
}
