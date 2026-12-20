import { useState } from "react";
import { Loader2, QrCode } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { revealAdminEsimQr } from "@/lib/admin-esim-share.fn";

type Revealed = NonNullable<Awaited<ReturnType<typeof revealAdminEsimQr>>>;

/** Admin-only QR viewer for support; each reveal is written to the audit log server-side. */
export function AdminEsimQrPanel({ orderId }: { orderId: string }) {
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<Revealed | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reveal = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await revealAdminEsimQr({ data: { orderId } });
      if (result) setData(result);
      else setError("Profil eSIM belum tersedia untuk order ini.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "QR tidak bisa ditampilkan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      className="mt-4 rounded-2xl border border-border bg-surface p-5"
      data-testid="admin-esim-qr-panel"
    >
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <QrCode className="size-4 text-brand-red" aria-hidden="true" /> QR eSIM
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Rahasia pelanggan. Hanya untuk bantuan support; setiap tampilan dicatat di audit log.
      </p>
      {data ? (
        <div className="mt-4 space-y-3 text-sm">
          <div className="flex justify-center rounded-xl bg-white p-4">
            <QRCodeSVG
              value={data.lpa.trim()}
              size={232}
              level="M"
              marginSize={4}
              bgColor="#ffffff"
              fgColor="#000000"
            />
          </div>
          <dl className="space-y-1 break-all text-xs">
            <div>
              <dt className="text-muted-foreground">ICCID</dt>
              <dd className="font-mono">{data.iccid}</dd>
            </div>
            {data.smdpAddress && (
              <div>
                <dt className="text-muted-foreground">Alamat SM-DP+</dt>
                <dd className="font-mono">{data.smdpAddress}</dd>
              </div>
            )}
            {data.activationCode && (
              <div>
                <dt className="text-muted-foreground">Kode aktivasi</dt>
                <dd className="font-mono">{data.activationCode}</dd>
              </div>
            )}
          </dl>
          <button
            type="button"
            onClick={() => setData(null)}
            className="min-h-11 w-full rounded-xl border border-border px-4 text-sm font-semibold"
          >
            Sembunyikan
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void reveal()}
          disabled={busy}
          className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          Lihat QR
        </button>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-brand-red-soft p-3 text-xs text-brand-red">
          {error}
        </p>
      )}
    </section>
  );
}
