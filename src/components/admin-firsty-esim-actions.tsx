import { useState } from "react";
import { adminFirstyEsimAction } from "@/lib/admin-firsty-esim.fn";

const LABEL = {
  suspend: "Suspend",
  reactivate: "Aktifkan lagi",
  terminate: "Terminate (permanen)",
  swap: "Ganti eSIM (permanen, berbayar)",
} as const;
type Op = keyof typeof LABEL;

/** Firsty eSIM operations for one order. Permanent ones ask for confirmation first. */
export function AdminFirstyEsimActions({
  orderId,
  packages,
}: {
  orderId: string;
  packages: ReadonlyArray<{ reference: string; status: string }>;
}) {
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (action: Op | "activate_package", packageReference?: string) => {
    const permanent = action === "terminate" || action === "swap";
    if (permanent && !window.confirm(`${LABEL[action as Op]}? Ini tidak bisa dibatalkan.`)) return;
    setBusy(true);
    try {
      const data =
        action === "activate_package"
          ? { action, orderId, packageReference: packageReference! }
          : permanent
            ? { action: action as "terminate" | "swap", orderId, confirm: true as const }
            : { action: action as "suspend" | "reactivate", orderId };
      await adminFirstyEsimAction({ data });
      setMsg("Berhasil. Muat ulang untuk melihat status terbaru.");
    } catch (error) {
      setMsg(error instanceof Error ? error.message : "Gagal");
    } finally {
      setBusy(false);
    }
  };
  const waiting = packages.filter((p) => p.status === "pending_activation");
  return (
    <div
      className="mt-3 flex flex-wrap items-center gap-2 text-[13px]"
      data-testid="firsty-esim-actions"
    >
      {(Object.keys(LABEL) as Op[]).map((op) => (
        <button
          key={op}
          type="button"
          disabled={busy}
          onClick={() => void run(op)}
          className="rounded-lg border px-3 py-1"
        >
          {LABEL[op]}
        </button>
      ))}
      {waiting.map((p) => (
        <button
          key={p.reference}
          type="button"
          disabled={busy}
          onClick={() => void run("activate_package", p.reference)}
          className="rounded-lg border px-3 py-1"
        >
          Aktifkan paket {p.reference.slice(0, 8)}
        </button>
      ))}
      {msg && <span className="text-xs text-muted-foreground">{msg}</span>}
    </div>
  );
}
