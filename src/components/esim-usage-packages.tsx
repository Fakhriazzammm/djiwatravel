import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "motion/react";
import { Plus } from "lucide-react";
import { getFirstyPackages } from "@/lib/firsty-usage-refresh.fn";
import { packageCards, type PackageCard } from "@/lib/esim-package-view";
import { springIos } from "@/lib/motion";

const mb = (v: number | null) =>
  v === null ? "—" : v >= 1024 ? `${(v / 1024).toFixed(1)} GB` : `${Math.round(v)} MB`;

const TONE: Record<PackageCard["tone"], string> = {
  live: "bg-emerald-50 text-emerald-700",
  idle: "bg-amber-50 text-amber-700",
  done: "bg-secondary text-muted-foreground",
};

/**
 * Penggunaan tab for a Firsty eSIM: one card per package (main plan and each top-up) with its own
 * usage bar, status and remaining days. The headline figure already sits in the eSIM card above,
 * so this tab shows what that figure is made of instead of repeating it.
 */
export function EsimUsagePackages({
  orderId,
  low,
  version,
}: {
  orderId: string;
  low: boolean;
  /** Changes when a fresh reading lands, so the list reloads with it. */
  version: number | null;
}) {
  const reduce = useReducedMotion();
  const [cards, setCards] = useState<PackageCard[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    getFirstyPackages({ data: orderId })
      .then((rows) => alive && (setCards(packageCards(rows)), setFailed(false)))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [orderId, version]);

  return (
    <section
      className="mt-4 space-y-2.5"
      data-testid="esim-usage-packages"
      aria-label="Paket di eSIM ini"
    >
      <h2 className="px-1 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">
        Paket di eSIM ini
      </h2>
      {failed && cards === null ? (
        <p className="rounded-2xl bg-surface p-4 text-[13px] text-muted-foreground">
          Rincian paket belum bisa dimuat. Coba lagi sebentar.
        </p>
      ) : cards === null ? (
        <div
          className="h-24 animate-pulse rounded-2xl bg-surface motion-reduce:animate-none"
          aria-hidden="true"
        />
      ) : cards.length === 0 ? (
        <p className="rounded-2xl bg-surface p-4 text-[13px] text-muted-foreground">
          Belum ada paket yang tercatat untuk eSIM ini.
        </p>
      ) : (
        cards.map((c, i) => (
          <motion.article
            key={c.key}
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduce ? { duration: 0 } : { ...springIos, delay: i * 0.05 }}
            className="rounded-2xl bg-surface p-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <b className="text-[15px]">{c.title}</b>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[c.tone]}`}
              >
                {c.stateLabel}
              </span>
            </div>
            {c.usedPercent !== null && (
              <div
                className="mt-2.5 h-2 overflow-hidden rounded-full bg-secondary"
                role="progressbar"
                aria-valuenow={c.usedPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${c.title}: ${c.usedPercent}% terpakai`}
              >
                <motion.div
                  className={`h-full rounded-full ${c.usedPercent >= 80 ? "bg-amber-500" : "bg-emerald-500"}`}
                  initial={reduce ? false : { width: 0 }}
                  animate={{ width: `${c.usedPercent}%` }}
                  transition={reduce ? { duration: 0 } : { ...springIos, duration: 0.8 }}
                />
              </div>
            )}
            <dl className="mt-2.5 grid grid-cols-3 gap-2">
              {[
                ["Terpakai", mb(c.usedMb)],
                ["Total", mb(c.allowanceMb)],
                [
                  "Sisa waktu",
                  c.daysLeft === null
                    ? "Setelah aktif"
                    : c.daysLeft === 0
                      ? "Hari ini"
                      : `${c.daysLeft} hari`,
                ],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] text-muted-foreground">{k}</dt>
                  <dd className="text-[14px] font-semibold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </motion.article>
        ))
      )}
      <Link
        to="/my-esim/$id"
        params={{ id: orderId }}
        search={{ topup: "1" }}
        className={`tap flex min-h-11 items-center justify-center gap-2 rounded-2xl text-[14px] font-semibold ${
          low ? "bg-brand-red text-white" : "bg-secondary text-foreground"
        }`}
      >
        <Plus className="size-4" aria-hidden="true" />
        Tambah kuota
      </Link>
    </section>
  );
}
