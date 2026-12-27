import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { AlertTriangle, LoaderCircle, Send } from "lucide-react";
import { useState } from "react";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";
import { requireAdmin } from "@/lib/admin-guard";
import { formatAdminDateTime } from "@/lib/admin-display";
import {
  readAdminEmail,
  sendAdminEmailBroadcast,
  sendAdminEmailTest,
  toggleAdminEmailAutomation,
} from "@/lib/admin-email.fn";
import {
  AUTOMATION_INFO,
  SEGMENT_INFO,
  type AutomationKind,
  type BroadcastSegment,
} from "@/lib/email-automation";
import { EMAIL_TEMPLATES } from "@/lib/email-templates";

export const Route = createFileRoute("/admin/email")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: () => readAdminEmail(),
  component: AdminEmail,
});

const STATUS_TONE = { sent: "good", queued: "warn", sending: "warn", failed: "danger" } as const;
const STATUS_LABEL = {
  sent: "Terkirim",
  queued: "Antre",
  sending: "Mengirim",
  failed: "Gagal",
} as const;
const KIND_LABEL: Record<string, string> = {
  receipt: "Struk",
  install_reminder: "Pengingat",
  shopping_status: "Titip Belanja",
  shipping_status: "Kirim Barang",
  low_quota: "Kuota",
  broadcast: "Broadcast",
  test: "Uji",
  order_status: "Pre-order",
};

function AdminEmail() {
  const data = Route.useLoaderData();
  const router = useRouter();
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", subject: "", body: "" });
  const [segment, setSegment] = useState<BroadcastSegment>("not_installed");
  const [confirming, setConfirming] = useState(false);
  const [tab, setTab] = useState<"kampanye" | "audiens" | "template" | "diblokir" | "otomatis">(
    "kampanye",
  );
  const [q, setQ] = useState("");
  const [segFilter, setSegFilter] = useState("");
  const shown = data.broadcasts.filter(
    (b) =>
      (!segFilter || b.segment === segFilter) &&
      `${b.name} ${b.subject}`.toLowerCase().includes(q.trim().toLowerCase()),
  );

  const count = (kind: string, status?: string) =>
    data.stats
      .filter((s) => s.kind === kind && (!status || s.status === status))
      .reduce((sum, s) => sum + s.n, 0);
  const total = (status: string) =>
    data.stats.filter((s) => s.status === status).reduce((sum, s) => sum + s.n, 0);
  const audience = data.segments.find((s) => s.segment === segment)?.count ?? 0;
  const formValid =
    form.name.trim().length >= 2 && form.subject.trim().length >= 3 && form.body.trim().length >= 5;

  const run = async (id: string, work: () => Promise<string>) => {
    setBusy(id);
    setNotice(null);
    try {
      setNotice({ error: false, text: await work() });
      await router.invalidate();
    } catch (error) {
      setNotice({ error: true, text: error instanceof Error ? error.message : "Gagal." });
    } finally {
      setBusy(null);
    }
  };

  const toggle = (kind: AutomationKind, enabled: boolean) =>
    run(`toggle:${kind}`, async () => {
      await toggleAdminEmailAutomation({ data: { kind, enabled } });
      return `${AUTOMATION_INFO[kind].label} ${enabled ? "diaktifkan" : "dimatikan"}.`;
    });

  const payload = () => ({
    name: form.name.trim(),
    subject: form.subject.trim(),
    body: form.body.trim(),
    segment,
  });

  return (
    <AdminShell
      title="Email"
      subtitle="Otomatisasi struk, pengingat, status pesanan, dan broadcast ke pelanggan."
    >
      <div className="space-y-3">
        {(!data.configured || !data.unsubscribeConfigured) && (
          <div
            role="status"
            className="flex gap-2 rounded-xl border border-[#f1d9a8] bg-[#fffaf0] p-3 text-xs text-[#78520b]"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
            <p>
              {!data.configured
                ? "Pengirim Helipod Email belum dikonfigurasi (HELIPOD_EMAIL_API_KEY dan HELIPOD_EMAIL_FROM). Email hanya mengantre. "
                : ""}
              {!data.unsubscribeConfigured
                ? "TRAVEL_UNSUBSCRIBE_SECRET belum ada: pengingat dan broadcast ditahan sampai diisi."
                : ""}
            </p>
          </div>
        )}
        {notice && (
          <p
            role={notice.error ? "alert" : "status"}
            className={`rounded-xl px-3 py-2 text-xs ${notice.error ? "bg-[#fff0ef] text-destructive" : "bg-[#e8f8ed] text-success"}`}
          >
            {notice.text}
          </p>
        )}

        <AdminStatStrip
          columns={4}
          items={[
            { label: "Pelanggan", value: String(data.memberCount), tone: "neutral" },
            {
              label: "Bisa dikirimi",
              value: String(data.segments.find((x) => x.segment === "members")?.count ?? 0),
              tone: "good",
            },
            {
              label: "Alamat diblokir",
              value: String(data.blocked.length),
              tone: data.blocked.length ? "warn" : "neutral",
            },
            { label: "Terkirim 30 hari", value: String(total("sent")), tone: "neutral" },
          ]}
        />
        <div
          role="tablist"
          className="flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1"
        >
          {(
            [
              ["kampanye", "Kampanye"],
              ["audiens", "Audiens"],
              ["template", "Template"],
              ["diblokir", "Alamat diblokir"],
              ["otomatis", "Otomatisasi"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${tab === id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "kampanye" && (
          <AdminSurface className="p-4">
            <div className="flex items-center justify-between gap-2">
              <SectionHeading
                title="Kampanye"
                detail={`${shown.length} dari ${data.broadcasts.length}`}
              />
              <Link
                to="/admin/email-editor"
                className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground"
              >
                <Send className="size-4" /> Kampanye baru
              </Link>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari nama kampanye atau subjek"
                className="min-h-10 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-xs"
              />
              <select
                value={segFilter}
                onChange={(e) => setSegFilter(e.target.value)}
                className="min-h-10 rounded-xl border border-border bg-background px-2 text-xs"
              >
                <option value="">Semua segmen</option>
                {Object.entries(SEGMENT_INFO).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            {shown.length === 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">Belum ada kampanye.</p>
            ) : (
              <ul className="mt-2 divide-y divide-border">
                {shown.map((b) => {
                  const pct = (n: number) => (b.sent ? `${Math.round((n / b.sent) * 100)}%` : "—");
                  return (
                    <li key={b.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">{b.name}</p>
                        <p className="text-muted-foreground">
                          {b.subject} ·{" "}
                          {SEGMENT_INFO[b.segment as BroadcastSegment]?.label ?? b.segment}
                        </p>
                        <p className="mt-1 tabular-nums">
                          {b.sent}/{b.recipients} terkirim{b.failed ? ` · ${b.failed} gagal` : ""} ·
                          dibuka {pct(b.opened)} · klik {pct(b.clicked)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {formatAdminDateTime(b.createdAt)} · {b.createdBy}
                        </p>
                      </div>
                      {b.draft && (
                        <Link
                          to="/admin/email-editor"
                          search={{ salin: b.id }}
                          className="shrink-0 text-xs font-semibold text-primary"
                        >
                          Salin
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </AdminSurface>
        )}

        {tab === "audiens" && (
          <AdminSurface className="p-4">
            <SectionHeading
              title="Audiens"
              detail="Penerima dihitung saat kampanye dikirim; yang berhenti langganan dikecualikan."
            />
            <ul className="mt-2 divide-y divide-border">
              {data.segments.map((x) => (
                <li key={x.segment} className="flex items-start justify-between gap-3 py-3 text-xs">
                  <div>
                    <p className="text-sm font-semibold">{SEGMENT_INFO[x.segment].label}</p>
                    <p className="text-muted-foreground">{SEGMENT_INFO[x.segment].detail}</p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums">{x.count}</p>
                </li>
              ))}
            </ul>
          </AdminSurface>
        )}

        {tab === "template" && (
          <AdminSurface className="p-4">
            <SectionHeading
              title="Template"
              detail="Pilih template di editor, ubah isi, lalu kirim."
            />
            <ul className="mt-2 divide-y divide-border">
              {EMAIL_TEMPLATES.filter((t) => t.id !== "kosong").map((t) => (
                <li key={t.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                  <div>
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="text-muted-foreground">
                      {t.category} · {t.description}
                    </p>
                  </div>
                  <Link
                    to="/admin/email-editor"
                    search={{ template: t.id }}
                    className="shrink-0 text-xs font-semibold text-primary"
                  >
                    Pakai
                  </Link>
                </li>
              ))}
            </ul>
          </AdminSurface>
        )}

        {tab === "diblokir" && (
          <AdminSurface className="p-4">
            <SectionHeading
              title="Alamat diblokir"
              detail="Berhenti langganan, pantulan, dan laporan spam. Tidak dikirimi broadcast."
            />
            {data.blocked.length === 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">Tidak ada alamat diblokir.</p>
            ) : (
              <ul className="mt-2 divide-y divide-border">
                {data.blocked.map((b) => (
                  <li
                    key={`${b.email}-${b.reason}`}
                    className="flex justify-between gap-2 py-2 text-xs"
                  >
                    <span className="min-w-0 truncate">{b.email}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {b.reason} · {formatAdminDateTime(b.at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </AdminSurface>
        )}

        {tab === "otomatis" && (
          <>
            <AdminSurface className="p-4">
              <SectionHeading
                title="Ringkasan 30 hari"
                detail="Dari antrean email yang sama untuk semua jenis."
              />
              <AdminStatStrip
                className="mt-3"
                columns={4}
                items={[
                  { label: "Terkirim", value: String(total("sent")), tone: "neutral" },
                  {
                    label: "Antre",
                    value: String(total("queued") + total("sending")),
                    tone: "neutral",
                  },
                  {
                    label: "Gagal",
                    value: String(total("failed")),
                    tone: total("failed") ? "danger" : "neutral",
                  },
                  { label: "Berhenti langganan", value: String(data.optOutCount), tone: "neutral" },
                ]}
              />
            </AdminSurface>

            <AdminSurface className="p-4">
              <SectionHeading
                title="Otomatisasi"
                detail="Semua mulai nonaktif. Aktifkan satu per satu; setiap perubahan tercatat di audit log."
              />
              <ul className="mt-3 divide-y divide-border">
                {data.settings.map((item) => {
                  const info = AUTOMATION_INFO[item.kind];
                  return (
                    <li key={item.kind} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold">
                          {info.label}{" "}
                          <span className="text-[11px] font-normal text-muted-foreground">
                            · {info.optional ? "bisa berhenti langganan" : "transaksional"}
                          </span>
                        </p>
                        <p className="text-xs text-muted-foreground">{info.detail}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          30 hari: {count(item.kind, "sent")} terkirim ·{" "}
                          {count(item.kind, "queued")} antre · {count(item.kind, "failed")} gagal
                          {item.updatedAt
                            ? ` · diubah ${formatAdminDateTime(item.updatedAt)} oleh ${item.updatedBy}`
                            : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.enabled}
                        aria-label={info.label}
                        disabled={busy !== null}
                        onClick={() => void toggle(item.kind, !item.enabled)}
                        className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-50 ${item.enabled ? "bg-success" : "bg-secondary"}`}
                      >
                        <span
                          className={`absolute top-0.5 size-6 rounded-full bg-white shadow transition-all ${item.enabled ? "left-[22px]" : "left-0.5"}`}
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </AdminSurface>

            <AdminSurface className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold">Tulis email</p>
                <p className="text-xs text-muted-foreground">
                  Template bergambar, pratinjau langsung, kirim perorangan atau ke banyak orang.
                </p>
              </div>
              <Link
                to="/admin/email-editor"
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground"
              >
                <Send className="size-4" />
                Buka editor
              </Link>
            </AdminSurface>

            <AdminSurface className="p-4">
              <SectionHeading title="Email terbaru" detail="25 terakhir, semua jenis." />
              <ul className="mt-2 divide-y divide-border">
                {data.recent.map((m) => (
                  <li key={m.id} className="flex items-start justify-between gap-2 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{m.subject}</p>
                      <p className="truncate text-muted-foreground">
                        {KIND_LABEL[m.kind] ?? m.kind} · {m.to} ·{" "}
                        {formatAdminDateTime(m.sentAt ?? m.createdAt)}
                      </p>
                      {m.error && <p className="text-destructive">{m.error}</p>}
                    </div>
                    <StatusPill
                      tone={STATUS_TONE[m.status as keyof typeof STATUS_TONE] ?? "neutral"}
                    >
                      {STATUS_LABEL[m.status as keyof typeof STATUS_LABEL] ?? m.status}
                    </StatusPill>
                  </li>
                ))}
                {data.recent.length === 0 && (
                  <li className="py-2 text-xs text-muted-foreground">Belum ada email.</li>
                )}
              </ul>
            </AdminSurface>
          </>
        )}
      </div>
    </AdminShell>
  );
}
