import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { getDestinationPackages } from "@/lib/destination-packages.fn";
import { formatGb } from "@/lib/travel-journey";
import type { ViewPackage } from "@/lib/package-view";
import type { Order } from "@/lib/orders";
import { topupChoices, topupHistory } from "@/lib/esim-topup";

const STATUS_LABEL: Record<string, string> = {
  READY: "Sudah masuk",
  INSTALLED: "Sudah masuk",
  PROVISIONING: "Sedang ditambahkan",
  PAYMENT_CONFIRMED: "Sedang ditambahkan",
  PROVISIONING_FAILED: "Gagal, tim kami cek",
  WAITING_PAYMENT: "Menunggu pembayaran",
};

const idr = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

/**
 * Extra data on an owned Firsty eSIM: same coverage, same eSIM, no reinstall. Each choice opens the
 * normal checkout as a top-up of this order; the server re-checks ownership and that the eSIM is live.
 */
export function EsimTopupPanel({
  origin,
  orders,
  highlight,
}: {
  origin: Order;
  orders: Order[];
  highlight: boolean;
}) {
  const [open, setOpen] = useState(highlight);
  const [choices, setChoices] = useState<ViewPackage[] | null>(null);
  const [failed, setFailed] = useState(false);
  const history = topupHistory(origin.id, orders);
  const code = origin.locationCodes?.[0];

  useEffect(() => {
    if (!open || choices || !code) return;
    let alive = true;
    getDestinationPackages({ data: code.toLowerCase() })
      .then((result) => {
        if (alive) setChoices(topupChoices(origin.locationCodes ?? [], result?.packages ?? []));
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [open, choices, code, origin.locationCodes]);

  return (
    <section
      className={`mt-2.5 rounded-2xl bg-surface p-3.5 ${highlight ? "ring-1 ring-primary/40" : ""}`}
      aria-label="Tambah kuota"
      data-testid="esim-topup-panel"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="tap flex min-h-11 w-full items-center gap-3 text-left"
        data-testid="esim-topup"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
          <Plus className="size-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-[15px]">Tambah kuota</b>
          <span className="block text-[12px] text-muted-foreground">
            {highlight ? "Kuotamu menipis. " : ""}Masuk ke eSIM ini, tanpa pasang ulang.
          </span>
        </span>
      </button>

      {open && (
        <div className="mt-2">
          {failed ? (
            <p className="py-2 text-[13px] text-muted-foreground">
              Paket belum bisa dimuat. Coba lagi sebentar.
            </p>
          ) : choices === null ? (
            <p className="flex items-center gap-2 py-2 text-[13px] text-muted-foreground">
              <Loader2
                className="size-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              Memuat paket…
            </p>
          ) : choices.length === 0 ? (
            <p className="py-2 text-[13px] text-muted-foreground">
              Belum ada paket tambahan untuk cakupan ini.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {choices.map((p) => (
                <li key={p.packageCode}>
                  <Link
                    to="/checkout/$id"
                    params={{ id: p.packageCode }}
                    search={{ topup: origin.id }}
                    className="tap flex min-h-12 items-center gap-3 py-2"
                    data-testid="esim-topup-choice"
                  >
                    <span className="min-w-0 flex-1">
                      <b className="block text-[14px]">
                        {p.unlimited ? "Unlimited" : formatGb(p.volumeBytes)}
                      </b>
                      <span className="block truncate text-[12px] text-muted-foreground">
                        {p.name}
                      </span>
                    </span>
                    <span className="text-[14px] font-semibold tabular-nums">
                      {idr(p.priceIdr)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {history.length > 0 && (
        <div className="mt-2 border-t border-border/60 pt-2" data-testid="esim-topup-history">
          <small className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Riwayat tambah kuota
          </small>
          <ul className="mt-1 space-y-1">
            {history.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2 text-[13px]">
                <span className="min-w-0 truncate">
                  {t.packageName ?? t.packageId} ·{" "}
                  {new Date(t.createdAt).toLocaleDateString("id-ID", {
                    day: "numeric",
                    month: "short",
                  })}
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {STATUS_LABEL[t.status] ?? t.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
