import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { requireAdmin } from "@/lib/admin-guard";
import { getAdminNotifications, revokeAdminNotification } from "@/lib/admin-notifications.fn";
import {
  AdminShell,
  AdminStatStrip,
  AdminSurface,
  SectionHeading,
  StatusPill,
} from "@/components/admin-shell";
import { formatAdminDateTime } from "@/lib/admin-display";

export const Route = createFileRoute("/admin/notifications")({
  beforeLoad: () => requireAdmin(),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  loader: () => getAdminNotifications(),
  component: AdminNotifications,
});

const categoryLabel = {
  esim: "eSIM",
  bayar: "Pembayaran",
  trip: "Perjalanan",
  info: "Info",
} as const;

function AdminNotifications() {
  const { stats, types, items, activePushSubscriptions } = Route.useLoaderData();
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "unread" | "read" | "revoked">("all");
  const shown = items.filter(
    (i) =>
      (filter === "all" ||
        (filter === "revoked" ? i.expired : !i.expired && (filter === "read") === i.read)) &&
      `${i.title} ${i.recipient} ${i.recipientEmail ?? ""}`
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const readRate = stats.total ? Math.round((stats.read / stats.total) * 100) : 0;

  const revoke = async () => {
    if (!pendingId || reason.trim().length < 4) return;
    setBusy(true);
    setNotice(null);
    try {
      await revokeAdminNotification({ data: { id: pendingId, reason: reason.trim() } });
      setNotice("Notifikasi ditarik dari inbox pelanggan dan dicatat di audit log.");
      setPendingId(null);
      setReason("");
      await router.invalidate();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Gagal menarik notifikasi.");
    } finally {
      setBusy(false);
    }
  };

  const statusLabel = (item: (typeof items)[number]) =>
    item.expired
      ? "Ditarik"
      : item.deleted
        ? "Dihapus"
        : item.archived
          ? "Diarsipkan"
          : item.read
            ? "Dibaca"
            : "Belum dibaca";
  const statusTone = (item: (typeof items)[number]) =>
    item.expired ? "danger" : item.read ? "good" : "warn";
  const actions = (item: (typeof items)[number]) =>
    item.expired ? (
      <span className="text-xs text-muted-foreground">Sudah ditarik</span>
    ) : pendingId === item.id ? (
      <div className="w-full space-y-1.5 sm:w-56">
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Alasan (min. 4 huruf)"
          aria-label="Alasan menarik notifikasi"
          className="min-h-9 w-full rounded-lg border border-border px-2 text-xs"
        />
        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={busy || reason.trim().length < 4}
            onClick={() => void revoke()}
            className="min-h-9 rounded-lg bg-brand-red px-2.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            Konfirmasi tarik
          </button>
          <button
            type="button"
            onClick={() => {
              setPendingId(null);
              setReason("");
            }}
            className="min-h-9 rounded-lg border border-border px-2.5 text-xs font-semibold"
          >
            Batal
          </button>
        </div>
      </div>
    ) : (
      <button
        type="button"
        onClick={() => {
          setPendingId(item.id);
          setReason("");
        }}
        className="min-h-9 rounded-lg border border-border px-2.5 text-xs font-semibold"
      >
        Tarik
      </button>
    );
  const push = (item: (typeof items)[number]) => (
    <>
      {item.sent} terkirim
      {item.failed > 0 && <span className="text-destructive"> · {item.failed} gagal</span>}
    </>
  );

  return (
    <AdminShell
      title="Notifikasi"
      subtitle="Pantau notifikasi pelanggan: status baca, pengiriman push, dan tarik notifikasi yang keliru."
    >
      <div className="space-y-2">
        <Link
          to="/admin/notifications-compose"
          className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 text-sm font-semibold"
        >
          Tulis notifikasi baru
          <span className="text-xs font-normal text-muted-foreground">
            Template · pratinjau · kirim
          </span>
        </Link>
        <AdminStatStrip
          columns={5}
          items={[
            { label: "Terkirim (30 hari)", value: stats.total },
            { label: "Sudah dibaca", value: `${readRate}%`, tone: "good" },
            {
              label: "Diarsipkan / dihapus pelanggan",
              value: `${stats.archived} / ${stats.deleted}`,
            },
            {
              label: "Ditarik admin",
              value: stats.revoked,
              tone: stats.revoked > 0 ? "warn" : "neutral",
            },
            { label: "Perangkat push aktif", value: activePushSubscriptions },
          ]}
        />
        {notice && (
          <p role="status" className="rounded-xl bg-secondary p-3 text-sm">
            {notice}
          </p>
        )}
        {types.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {types.map((t) => (
              <StatusPill key={t.type}>
                {categoryLabel[t.category]} · {t.type} · {t.count}
              </StatusPill>
            ))}
          </div>
        )}
        <AdminSurface className="p-3">
          <SectionHeading
            title="Notifikasi terbaru"
            detail={`${shown.length} dari ${items.length} terakhir. Menarik notifikasi menghapusnya dari inbox pelanggan.`}
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari judul, nama, atau email"
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-xs"
            />
            {(["all", "unread", "read", "revoked"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`min-h-10 rounded-xl px-3 text-xs font-semibold ${filter === f ? "bg-primary text-primary-foreground" : "border border-border"}`}
              >
                {{ all: "Semua", unread: "Belum dibaca", read: "Dibaca", revoked: "Ditarik" }[f]}
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <div className="mt-3 rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              Tidak ada notifikasi yang cocok.
            </div>
          ) : (
            <ul className="mt-2 divide-y divide-border">
              {shown.map((item) => (
                <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{item.title}</p>
                      <StatusPill tone={statusTone(item)}>{statusLabel(item)}</StatusPill>
                      {item.clicked && <StatusPill tone="good">Diklik</StatusPill>}
                    </div>
                    <p className="mt-0.5 text-xs">
                      <span className="font-medium">{item.recipient}</span>
                      {item.recipientEmail && item.recipientEmail !== item.recipient && (
                        <span className="text-muted-foreground"> · {item.recipientEmail}</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {categoryLabel[item.category]} · {formatAdminDateTime(item.createdAt)} · push:{" "}
                      {push(item)}
                    </p>
                  </div>
                  <div className="shrink-0">{actions(item)}</div>
                </li>
              ))}
            </ul>
          )}
        </AdminSurface>
      </div>
    </AdminShell>
  );
}
