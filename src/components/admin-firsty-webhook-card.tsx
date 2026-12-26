import { useEffect, useState } from "react";
import { AdminSurface, StatusPill } from "@/components/admin-shell";
import { readFirstyWebhookStatus, syncFirstyWebhook } from "@/lib/admin-firsty-webhooks.fn";
import type { FirstyWebhookStatus } from "@/lib/firsty-webhook-config";

/** Is Firsty delivering every event the app reads? One click adds the missing ones. */
export function AdminFirstyWebhookCard() {
  const [status, setStatus] = useState<FirstyWebhookStatus | "error" | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    readFirstyWebhookStatus().then(setStatus, () => setStatus("error"));
  }, []);
  const sync = async () => {
    setBusy(true);
    try {
      setStatus(await syncFirstyWebhook());
    } catch {
      setStatus("error");
    } finally {
      setBusy(false);
    }
  };
  if (status === null) return null;
  const tone = status === "error" ? "danger" : status.state === "ok" ? "good" : "warn";
  const label =
    status === "error"
      ? "Gagal membaca"
      : status.state === "ok"
        ? "Webhook lengkap"
        : status.state === "missing"
          ? "Endpoint belum terdaftar"
          : !status.active
            ? "Endpoint nonaktif"
            : `${status.missing.length} event belum dilanggan`;
  return (
    <div className="rounded-xl border border-border/70 bg-secondary/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <span className="font-semibold">Webhook Firsty</span>
        <StatusPill tone={tone}>{label}</StatusPill>
        {status !== "error" && status.state === "gap" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void sync()}
            className="min-h-9 rounded-lg border border-border bg-surface px-3 text-xs font-semibold"
          >
            {busy ? "Memproses…" : "Lengkapi langganan"}
          </button>
        )}
      </div>
      {status !== "error" && status.state === "missing" && (
        <p className="mt-2 text-xs text-muted-foreground">
          Daftarkan endpoint di partner area Firsty (rahasia penandatangan hanya tampil sekali,
          simpan di FIRSTY_WEBHOOK_SECRET), lalu muat ulang halaman ini.
        </p>
      )}
    </div>
  );
}
