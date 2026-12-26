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
                      30 hari: {count(item.kind, "sent")} terkirim · {count(item.kind, "queued")}{" "}
                      antre · {count(item.kind, "failed")} gagal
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
          <SectionHeading title="Riwayat broadcast" />
          {data.broadcasts.length === 0 ? (
            <p className="mt-2 text-xs text-muted-foreground">Belum ada broadcast.</p>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {data.broadcasts.map((b) => (
                <li key={b.id} className="py-2 text-xs">
                  <p className="text-sm font-semibold">{b.name}</p>
                  <p className="text-muted-foreground">
                    {b.subject} · {SEGMENT_INFO[b.segment as BroadcastSegment]?.label ?? b.segment}{" "}
                    · {formatAdminDateTime(b.createdAt)} · {b.createdBy}
                  </p>
                  <p>
                    {b.sent}/{b.recipients} terkirim{b.failed ? ` · ${b.failed} gagal` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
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
                <StatusPill tone={STATUS_TONE[m.status as keyof typeof STATUS_TONE] ?? "neutral"}>
                  {STATUS_LABEL[m.status as keyof typeof STATUS_LABEL] ?? m.status}
                </StatusPill>
              </li>
            ))}
            {data.recent.length === 0 && (
              <li className="py-2 text-xs text-muted-foreground">Belum ada email.</li>
            )}
          </ul>
        </AdminSurface>
      </div>
    </AdminShell>
  );
}
